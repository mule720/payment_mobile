/**
 * NFC orchestrator for AfriSwipe SoftPOS.
 *
 * Wraps react-native-nfc-manager to:
 *   1. Poll for ISO 14443-A/B (contactless EMV) cards
 *   2. Exchange APDU commands using the full EMV flow
 *   3. Return structured EMVCardData to the caller
 *
 * Install: npx expo install react-native-nfc-manager
 * Android manifest: <uses-permission android:name="android.permission.NFC" />
 *                   <uses-feature android:name="android.hardware.nfc" android:required="true" />
 * Expo Go: NFC is NOT available in Expo Go — you need a development build.
 *          Run: npx expo run:android
 */

import NfcManager, { NfcTech, Ndef } from 'react-native-nfc-manager';
import {
  parseTLV, extractCardData, swOK, stripSW,
  buildSelectPPSE, buildSelectAID, buildGPO, buildReadRecord, buildGenerateAC,
  generateUN, fromHex, toHex, KNOWN_AIDS,
  type EMVCardData,
} from './emv';

export type NFCStatus =
  | 'idle'
  | 'waiting'       // phone NFC active, waiting for card
  | 'reading'       // card detected, exchanging APDUs
  | 'processing'    // got ARQC, sending to backend
  | 'success'
  | 'declined'
  | 'error';

export interface NFCResult {
  success: boolean;
  cardData?: EMVCardData;
  error?: string;
}

// ─── Initialisation ───────────────────────────────────────────────────────────

let _initialized = false;

export async function initNFC(): Promise<boolean> {
  if (_initialized) return true;
  try {
    await NfcManager.start();
    _initialized = true;
    return true;
  } catch (e) {
    console.warn('[NFC] start() failed:', e);
    return false;
  }
}

export async function isNFCSupported(): Promise<boolean> {
  return NfcManager.isSupported();
}

export async function isNFCEnabled(): Promise<boolean> {
  return NfcManager.isEnabled();
}

// ─── Cancel any in-flight NFC session ────────────────────────────────────────

export async function cancelNFC(): Promise<void> {
  try {
    await NfcManager.cancelTechnologyRequest();
  } catch (_) {}
}

// ─── Full EMV card read flow ──────────────────────────────────────────────────

/**
 * Activate NFC reader, wait for a contactless card, run the EMV flow,
 * and return the extracted card data (PAN, ARQC, etc.).
 *
 * onStatus is called at each state transition so the UI can show progress.
 */
export async function readEMVCard(
  amount: number,
  onStatus?: (s: NFCStatus) => void,
): Promise<NFCResult> {
  const emit = (s: NFCStatus) => onStatus?.(s);

  try {
    const supported = await isNFCSupported();
    if (!supported) return { success: false, error: 'NFC not supported on this device' };

    const enabled = await isNFCEnabled();
    if (!enabled) return { success: false, error: 'NFC is disabled — enable it in Settings' };

    await initNFC();

    emit('waiting');

    // Request IsoDep (ISO 14443-4 — what EMV contactless uses)
    await NfcManager.requestTechnology([NfcTech.IsoDep], {
      alertMessage: 'Hold customer card near phone',
    });

    emit('reading');

    const tag = await NfcManager.getTag();
    if (!tag) throw new Error('No tag detected');

    // ── Step 1: SELECT PPSE ─────────────────────────────────────────────────
    let response = await transceive(buildSelectPPSE());
    if (!swOK(response)) throw new Error(`SELECT PPSE failed: SW=${toSW(response)}`);

    const ppseTLV = parseTLV(stripSW(response));

    // ── Step 2: Find an AID from PPSE response ─────────────────────────────
    // PPSE returns a FCI with BF0C (FCI Issuer Discretionary Data)
    // containing one or more Application Template (61) entries with 4F (AID)
    const aidEntry = findAID(ppseTLV);
    if (!aidEntry) throw new Error('No supported payment application on card');

    // ── Step 3: SELECT AID ─────────────────────────────────────────────────
    response = await transceive(buildSelectAID(aidEntry));
    if (!swOK(response)) throw new Error(`SELECT AID failed: SW=${toSW(response)}`);

    const aidTLV = parseTLV(stripSW(response));

    // ── Step 4: GET PROCESSING OPTIONS ────────────────────────────────────
    response = await transceive(buildGPO(amount));
    if (!swOK(response)) throw new Error(`GPO failed: SW=${toSW(response)}`);

    const gpoTLV = parseTLV(stripSW(response));

    // ── Step 5: READ RECORDS (AFL) ────────────────────────────────────────
    // AFL (Application File Locator, tag 94) tells us which records to read
    const afl = gpoTLV.get('94');
    const recordTLV = new Map(gpoTLV); // start with GPO data

    if (afl) {
      const aflData = afl.value;
      // AFL is triplets: SFI (5 bits), first record, last record
      for (let i = 0; i + 3 <= aflData.length; i += 4) {
        const sfi = (aflData[i] >> 3) & 0x1F;
        const firstRec = aflData[i + 1];
        const lastRec  = aflData[i + 2];
        for (let rec = firstRec; rec <= lastRec; rec++) {
          try {
            const recResp = await transceive(buildReadRecord(sfi, rec));
            if (swOK(recResp)) {
              const recTLV = parseTLV(stripSW(recResp));
              recTLV.forEach((v, k) => recordTLV.set(k, v));
            }
          } catch (_) { /* skip unreadable records */ }
        }
      }
    }

    // Merge all TLV data
    aidTLV.forEach((v, k) => recordTLV.set(k, v));
    ppseTLV.forEach((v, k) => recordTLV.set(k, v));

    // ── Step 6: GENERATE AC (get ARQC) ───────────────────────────────────
    const un = generateUN();
    response = await transceive(buildGenerateAC(amount, un));
    if (!swOK(response)) throw new Error(`GENERATE AC failed: SW=${toSW(response)}`);

    const genACTLV = parseTLV(stripSW(response));
    genACTLV.forEach((v, k) => recordTLV.set(k, v));

    // ── Step 7: Extract card data ─────────────────────────────────────────
    const cardData = extractCardData(recordTLV, un);

    if (!cardData.arqc && !cardData.pan) {
      throw new Error('Could not read card data — tap again or try another card');
    }

    emit('processing');
    return { success: true, cardData };

  } catch (err: any) {
    const msg = err?.message || 'Card read failed';
    emit('error');
    return { success: false, error: msg };
  } finally {
    await cancelNFC();
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function transceive(cmd: Uint8Array): Promise<Uint8Array> {
  const result = await NfcManager.isoDepHandler.transceive(Array.from(cmd));
  return new Uint8Array(result);
}

function toSW(response: Uint8Array): string {
  if (response.length < 2) return 'EMPTY';
  return toHex([response[response.length - 2], response[response.length - 1]]);
}

/**
 * Find a usable AID from the PPSE response.
 * Returns the raw AID bytes for the first AID we recognise.
 */
function findAID(ppseTLV: Map<string, any>): Uint8Array | null {
  // Tag 4F = AID bytes in the Application Template (61) entries
  const aidEntry = ppseTLV.get('4F');
  if (aidEntry) {
    const aidHex = toHex(aidEntry.value).toUpperCase();
    // Prefer known AIDs
    const known = Object.keys(KNOWN_AIDS).find(a => aidHex.startsWith(a));
    if (known) return fromHex(known);
    return aidEntry.value; // use whatever the card offers
  }
  return null;
}

// ─── Re-export for convenience ────────────────────────────────────────────────
export type { EMVCardData };
