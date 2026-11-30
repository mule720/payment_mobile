import AsyncStorage from '@react-native-async-storage/async-storage';
import { GRAPHQL_ENDPOINT, TOKEN_KEY } from '../config';

// ─── Token helpers ────────────────────────────────────────────────────────────

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setToken(token: string): Promise<void> {
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

export async function removeToken(): Promise<void> {
  await AsyncStorage.removeItem(TOKEN_KEY);
}

// ─── GraphQL core ─────────────────────────────────────────────────────────────

async function postGql(query: string, variables: Record<string, any> | undefined, useToken: boolean) {
  const token = useToken ? await getToken() : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `JWT ${token}`;

  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });

  const text = await res.text();
  const json = text ? JSON.parse(text) : null;

  if (!res.ok) throw new Error(json?.message || res.statusText || 'Request failed');
  return json;
}

const JWT_ERROR_MESSAGES = ['Signature has expired', 'Error decoding signature', 'Invalid token'];

/** Exported alias so new screens can call arbitrary GraphQL without duplicating postGql. */
export async function apiClient<T = any>(query: string, variables?: Record<string, any>): Promise<T> {
  return gql<T>(query, variables);
}

async function gql<T = any>(query: string, variables?: Record<string, any>): Promise<T> {
  let json = await postGql(query, variables, true);

  if (json?.errors?.length) {
    const msg = json.errors.map((e: any) => e.message).join('; ');
    // A stale/expired token from a previous session breaks every request,
    // including ones (like login) that don't need it — drop it and retry once.
    if ((await getToken()) && JWT_ERROR_MESSAGES.some(m => msg.includes(m))) {
      await removeToken();
      json = await postGql(query, variables, false);
      if (json?.errors?.length) throw new Error(json.errors.map((e: any) => e.message).join('; '));
      return json.data as T;
    }
    throw new Error(msg);
  }

  return json.data as T;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

// loginWithPin/registerUser don't return accountType/isStaff/isSuperuser —
// those only come from `me`. Used by AuthContext to populate role flags
// for the Merchant/Admin tabs.
export async function getMe(): Promise<any> {
  const data = await gql<{ me: any }>(`
    {
      me {
        id phoneNumber firstName lastName isVerified kycTier
        accountType isStaff isSuperuser
      }
    }
  `);
  return data.me;
}

// Real backend call — this is where the duplicate-phone check actually
// lives (requestPhoneOtp refuses if the number is already registered). The
// result was previously discarded entirely (.catch(() => {}), caller never
// looked at success/message), so a duplicate number always sailed through
// to the OTP screen and beyond, only failing much later at the final
// registerUser step. Now returns the real result so the caller can refuse
// immediately.
export async function requestOtp(phoneNumber: string): Promise<{ success: boolean; message: string }> {
  const data = await gql<{ requestPhoneOtp: { success: boolean; message: string } }>(`
    mutation RequestOTP($phoneNumber: String!) {
      requestPhoneOtp(phoneNumber: $phoneNumber) { success message }
    }
  `, { phoneNumber });
  return data.requestPhoneOtp;
}

export async function loginWithPIN(
  phoneNumber: string, pin: string,
): Promise<{ success: boolean; message: string; token?: string; user?: any }> {
  const data = await gql<{ loginWithPin: any }>(`
    mutation LoginWithPIN($phoneNumber: String!, $pin: String!) {
      loginWithPin(phoneNumber: $phoneNumber, pin: $pin) {
        success message token
        user { id phoneNumber firstName lastName isVerified kycTier }
      }
    }
  `, { phoneNumber, pin });

  const result = data.loginWithPin;
  if (result?.token) await setToken(result.token);
  return result;
}

// The backend's registerUser mutation requires a password (8+ chars) as a
// separate credential from the PIN, but this app's whole flow is PIN-only —
// the user logs in via loginWithPin and never sets or sees a password at
// all. Auto-generate a random one to satisfy the backend's requirement;
// it's never stored, shown, or needed again since password-based login is
// never used by this app.
function generateThrowawayPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 20; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export interface MerchantInfo {
  businessName: string;
  shortCode: string;
  businessPhone: string;
  businessEmail: string;
  businessAddress: string;
}

export async function register(
  phoneNumber: string,
  _password: string,
  pin: string,
  firstName?: string,
  lastName?: string,
  email?: string,
  businessName?: string,
  merchantInfo?: MerchantInfo,
): Promise<any> {
  // The backend's registerUser requires shortCode/businessPhone/businessEmail/
  // businessAddress for accountType='merchant' — only businessName was ever
  // sent here before, so every merchant registration failed at this exact
  // call with "Required merchant fields missing: short_code, business_phone,
  // business_email, business_address."
  const data = await gql<{ registerUser: any }>(`
    mutation RegisterUser(
      $phoneNumber: String! $password: String! $pin: String!
      $firstName: String $lastName: String $email: String
      $accountType: String $businessName: String
      $shortCode: String $businessPhone: String
      $businessEmail: String $businessAddress: String
    ) {
      registerUser(
        phoneNumber: $phoneNumber password: $password pin: $pin
        firstName: $firstName lastName: $lastName
        email: $email accountType: $accountType businessName: $businessName
        shortCode: $shortCode businessPhone: $businessPhone
        businessEmail: $businessEmail businessAddress: $businessAddress
      ) {
        success message token
        user { id phoneNumber firstName lastName }
      }
    }
  `, {
    phoneNumber,
    password: generateThrowawayPassword(),
    pin,
    firstName: firstName || '',
    lastName: lastName || '',
    email: email || null,
    accountType: businessName ? 'merchant' : 'individual',
    businessName: businessName || null,
    shortCode: merchantInfo?.shortCode || null,
    businessPhone: merchantInfo?.businessPhone || null,
    businessEmail: merchantInfo?.businessEmail || null,
    businessAddress: merchantInfo?.businessAddress || null,
  });

  const result = data.registerUser;
  if (result?.token) await setToken(result.token);
  return result;
}

// ─── Wallet ───────────────────────────────────────────────────────────────────

export interface WalletBalances {
  /** Everything that is yours: the balance plus what is on hold. */
  total: number;
  /** What can be withdrawn or spent now. */
  available: number;
  /** Paid online sales waiting for pickup to be confirmed. */
  onHold: number;
  heldSales: { orderReference: string; amount: number; statusLabel: string }[];
  currency: string;
  kycTier: string;
}

export async function getWalletBalance(_phoneNumber: string): Promise<WalletBalances> {
  const data = await gql<{ myWallet: any }>(`
    query MyWallet {
      myWallet {
        id walletNumber availableBalance totalBalance heldBalance isActive
        currency { code }
        user { kycTier }
        heldSales { orderReference amount statusLabel }
      }
    }
  `);
  const w = data.myWallet;
  const amount = (value: unknown) => parseFloat(String(value ?? '0')) || 0;
  return {
    total: amount(w?.totalBalance),
    available: amount(w?.availableBalance),
    onHold: amount(w?.heldBalance),
    heldSales: (w?.heldSales ?? []).map((s: any) => ({ ...s, amount: amount(s.amount) })),
    currency: w?.currency?.code || 'ZMW',
    kycTier: String(w?.user?.kycTier ?? 'basic'),
  };
}

export async function getTransactions(_phoneNumber: string): Promise<any[]> {
  const data = await gql<{ myTransactions: any[] }>(`
    query MyTransactions {
      myTransactions(limit: 50) {
        id transactionReference transactionType status amount fee
        createdAt description
        counterparty { firstName lastName phoneNumber }
      }
    }
  `);

  return (data.myTransactions || []).map((tx: any) => ({
    id: tx.id,
    type: mapTxType(tx.transactionType),
    counterparty: tx.counterparty
      ? `${tx.counterparty.firstName || ''} ${tx.counterparty.lastName || ''}`.trim() || tx.counterparty.phoneNumber
      : tx.description || 'Unknown',
    amount: parseFloat(tx.amount || '0'),
    fee: parseFloat(tx.fee || '0'),
    currency: 'ZMW',
    status: tx.status?.toLowerCase() || 'pending',
    timestamp: tx.createdAt,
    memo: tx.description,
  }));
}

function mapTxType(type: string): string {
  const map: Record<string, string> = {
    wallet_transfer: 'send',
    receive: 'receive',
    topup: 'topup',
    fund: 'topup',
    withdrawal: 'withdraw',
    withdraw: 'withdraw',
    merchant_payment: 'merchant',
    bill_payment: 'bill',
  };
  return map[type?.toLowerCase()] || 'send';
}

// ─── Payments ─────────────────────────────────────────────────────────────────

// sendToWallet (transactions/schema.py) is an unfinished stub — it creates a
// "completed" Transaction record without ever checking the sender's balance
// or crediting the recipient's wallet. sendMoney (p2p/schema.py) is the real
// implementation: PIN-verified, atomically debits sender / credits recipient.
export async function initiatePayment(payload: {
  amount: number; recipient: string; pin: string; memo?: string; method?: string;
}): Promise<any> {
  const data = await gql<{ sendMoney: any }>(`
    mutation SendMoney($recipientPhone: String!, $amount: Decimal!, $pin: String!, $note: String) {
      sendMoney(recipientPhone: $recipientPhone, amount: $amount, pin: $pin, note: $note) {
        success message
      }
    }
  `, {
    recipientPhone: payload.recipient,
    amount: payload.amount.toString(),
    pin: payload.pin,
    note: payload.memo || '',
  });
  return data.sendMoney;
}

// Top-up does NOT credit the wallet directly — it pushes a real Lenco mobile
// money prompt to the user's phone. Balance only updates once the user
// approves it and Lenco's webhook confirms the payment (see payment_backend
// lenco/webhook_handler.py:_credit_wallet_from_topup).
export async function topUpWallet(payload: {
  amount: number; channel: string; phone: string;
}): Promise<any> {
  const data = await gql<{ fundWallet: any }>(`
    mutation FundWallet($amount: Decimal!, $operator: String!, $phone: String) {
      fundWallet(amount: $amount, operator: $operator, phone: $phone) {
        ok error reference lencoStatus
      }
    }
  `, {
    amount: payload.amount.toString(),
    operator: payload.channel,
    phone: payload.phone,
  });
  return data.fundWallet;
}

// Withdrawal requires a PIN (the backend verifies it before pushing any real
// payout) and a linked mobile money account ID. We transparently link the
// destination phone/operator first (idempotent-ish — duplicates are harmless,
// the backend just uses whichever account matches) so the UI only needs to
// collect phone + PIN, matching what WithdrawScreen actually asks for.
export async function withdraw(payload: {
  amount: number; channel: string; destination: string; pin: string;
}): Promise<any> {
  const linkData = await gql<{ linkMobileMoney: any }>(`
    mutation LinkMobileMoney($phoneNumber: String!, $provider: String!) {
      linkMobileMoney(phoneNumber: $phoneNumber, provider: $provider, accountName: "") {
        ok error
        mobileAccount { id }
      }
    }
  `, {
    phoneNumber: payload.destination,
    provider: payload.channel,
  }).catch(() => null);

  const accountId = linkData?.linkMobileMoney?.mobileAccount?.id;
  if (!accountId) {
    throw new Error(linkData?.linkMobileMoney?.error || 'Could not link withdrawal destination');
  }

  const data = await gql<{ withdrawFromWallet: any }>(`
    mutation WithdrawFromWallet($amount: Decimal!, $destinationId: UUID!, $destinationType: String!, $pin: String!) {
      withdrawFromWallet(amount: $amount, destinationId: $destinationId, destinationType: $destinationType, pin: $pin) {
        ok error
      }
    }
  `, {
    amount: payload.amount.toString(),
    destinationId: accountId,
    destinationType: 'mobile_money',
    pin: payload.pin,
  });
  return data.withdrawFromWallet;
}

// ─── Bank withdrawal ────────────────────────────────────────────────────────

export interface Bank {
  id: string;
  name: string;
  country: string;
}

export async function getBanks(country: string = 'zm'): Promise<Bank[]> {
  const data = await gql<{ banks: Bank[] }>(`
    query Banks($country: String) {
      banks(country: $country) { id name country }
    }
  `, { country });
  return data.banks || [];
}

export interface ResolvedBankAccount {
  accountName: string;
  accountNumber: string;
  bankId: string;
  bankName: string;
}

export async function resolveBankAccount(accountNumber: string, bankId: string, country: string = 'zm'): Promise<ResolvedBankAccount> {
  const data = await gql<{ resolveBankAccount: ResolvedBankAccount }>(`
    query ResolveBankAccount($accountNumber: String!, $bankId: String!, $country: String) {
      resolveBankAccount(accountNumber: $accountNumber, bankId: $bankId, country: $country) {
        accountName accountNumber bankId bankName
      }
    }
  `, { accountNumber, bankId, country });
  return data.resolveBankAccount;
}

export async function withdrawToBank(payload: {
  amount: number; accountNumber: string; bankId: string; pin: string;
}): Promise<any> {
  const linkData = await gql<{ linkWithdrawalBankAccount: any }>(`
    mutation LinkWithdrawalBankAccount($bankId: String!, $accountNumber: String!) {
      linkWithdrawalBankAccount(bankId: $bankId, accountNumber: $accountNumber) {
        ok error
        bankAccount { id }
      }
    }
  `, {
    bankId: payload.bankId,
    accountNumber: payload.accountNumber,
  });

  const accountId = linkData.linkWithdrawalBankAccount?.bankAccount?.id;
  if (!accountId) {
    throw new Error(linkData.linkWithdrawalBankAccount?.error || 'Could not link bank account');
  }

  const data = await gql<{ withdrawFromWallet: any }>(`
    mutation WithdrawFromWallet($amount: Decimal!, $destinationId: UUID!, $destinationType: String!, $pin: String!) {
      withdrawFromWallet(amount: $amount, destinationId: $destinationId, destinationType: $destinationType, pin: $pin) {
        ok error
      }
    }
  `, {
    amount: payload.amount.toString(),
    destinationId: accountId,
    destinationType: 'bank',
    pin: payload.pin,
  });
  return data.withdrawFromWallet;
}

export async function payBill(payload: {
  billType: string; accountNumber: string; amount: number;
}): Promise<any> {
  // Bills go through wallet transfer — the backend handles bill payment routing
  const data = await gql<{ sendToWallet: any }>(`
    mutation PayBill($recipientPhone: String!, $amount: Decimal!, $description: String) {
      sendToWallet(recipientPhone: $recipientPhone, amount: $amount, description: $description) {
        success message
        transaction { id transactionReference status }
      }
    }
  `, {
    recipientPhone: payload.accountNumber,
    amount: payload.amount.toString(),
    description: `Bill payment: ${payload.billType}`,
  });
  return data.sendToWallet;
}

export async function getPaymentMethods(): Promise<any[]> {
  return [
    { id: 'wallet', name: 'AfriSwip Wallet', type: 'wallet' },
    { id: 'mtn', name: 'MTN Mobile Money', type: 'mobile_money' },
    { id: 'airtel', name: 'Airtel Money', type: 'mobile_money' },
    { id: 'zamtel', name: 'Zamtel Kwacha', type: 'mobile_money' },
    { id: 'bank', name: 'Bank Transfer', type: 'bank' },
  ];
}

// ─── Merchant (accountType === 'merchant' only) ────────────────────────────────

export async function getMyMerchants(): Promise<any[]> {
  const data = await gql<{ myMerchants: any[] }>(`
    {
      myMerchants {
        id businessName tradingName shortCode category status isVerified displayName
      }
    }
  `);
  return data.myMerchants || [];
}

export async function getMyCommissions(limit = 20): Promise<any[]> {
  const data = await gql<{ myCommissions: any[] }>(`
    query MyCommissions($limit: Int) {
      myCommissions(limit: $limit) {
        id grossAmount platformFee netAmount currency status description createdAt paidAt
      }
    }
  `, { limit });
  return data.myCommissions || [];
}

export async function getCommissionSummary(): Promise<any> {
  // commissionSummary is a JSONString field — it arrives as a JSON-text
  // string (the backend now serializes it exactly once), so this needs
  // exactly one JSON.parse.
  const data = await gql<{ commissionSummary: string }>(`{ commissionSummary }`);
  try {
    return JSON.parse(data.commissionSummary || '{}');
  } catch {
    return {};
  }
}

// ─── SoftPOS / Card Tap ───────────────────────────────────────────────────────

export async function getMyPosTerminals(): Promise<any[]> {
  const data = await gql<{ myTerminals: any[] }>(`
    query MyTerminals {
      myTerminals {
        id terminalId serialNumber label hardwareModel
        status location lastSeenAt activatedAt createdAt
      }
    }
  `);
  return data.myTerminals || [];
}

export interface CardTapPayload {
  terminalId: string;
  amount: number;
  currency?: string;
  note?: string;
  emvData: {
    pan: string;
    panLast4: string;
    panFirst6: string;
    expiry: string;
    cardScheme: string;
    aid: string;
    arqc: string;
    atc: string;
    tvr: string;
    un: string;
    issuerData: string;
    cardholderName?: string;
  };
}

export async function submitCardTap(payload: CardTapPayload): Promise<{
  ok: boolean;
  reference?: string;
  error?: string;
  status?: string;
}> {
  const data = await gql<{ submitCardTap: any }>(`
    mutation SubmitCardTap(
      $terminalId: String!
      $amount: Decimal!
      $currency: String
      $note: String
      $pan: String!
      $panLast4: String!
      $panFirst6: String!
      $expiry: String!
      $cardScheme: String!
      $aid: String!
      $arqc: String!
      $atc: String!
      $tvr: String!
      $un: String!
      $issuerData: String
      $cardholderName: String
    ) {
      submitCardTap(
        terminalId: $terminalId
        amount: $amount
        currency: $currency
        note: $note
        pan: $pan
        panLast4: $panLast4
        panFirst6: $panFirst6
        expiry: $expiry
        cardScheme: $cardScheme
        aid: $aid
        arqc: $arqc
        atc: $atc
        tvr: $tvr
        un: $un
        issuerData: $issuerData
        cardholderName: $cardholderName
      ) {
        ok error reference status
      }
    }
  `, {
    terminalId:     payload.terminalId,
    amount:         payload.amount.toString(),
    currency:       payload.currency || 'ZMW',
    note:           payload.note || null,
    pan:            payload.emvData.pan,
    panLast4:       payload.emvData.panLast4,
    panFirst6:      payload.emvData.panFirst6,
    expiry:         payload.emvData.expiry,
    cardScheme:     payload.emvData.cardScheme,
    aid:            payload.emvData.aid,
    arqc:           payload.emvData.arqc,
    atc:            payload.emvData.atc,
    tvr:            payload.emvData.tvr,
    un:             payload.emvData.un,
    issuerData:     payload.emvData.issuerData || null,
    cardholderName: payload.emvData.cardholderName || null,
  });
  return data.submitCardTap;
}

export async function getMyPosTransactions(limit = 50): Promise<any[]> {
  const data = await gql<{ myPosTransactions: any[] }>(`
    query MyPosTransactions($limit: Int) {
      myPosTransactions(limit: $limit) {
        id lencoReference amount currency
        cardScheme cardLast4 status
        settledAt walletCredited createdAt
      }
    }
  `, { limit });
  return data.myPosTransactions || [];
}

// ─── Admin (isStaff/isSuperuser only) ──────────────────────────────────────────

export async function getServicesStatus(): Promise<any> {
  // Same as commissionSummary — exactly one JSON.parse.
  const data = await gql<{ servicesStatus: string }>(`{ servicesStatus }`);
  try {
    return JSON.parse(data.servicesStatus || '{}');
  } catch {
    return {};
  }
}

export async function getFraudSummary(): Promise<any> {
  const data = await gql<{ fraudSummary: any }>(`
    { fraudSummary { openAlerts criticalAlerts flaggedToday blockedIps activeRules } }
  `);
  return data.fraudSummary;
}

export async function getAdminUsers(limit = 20): Promise<any[]> {
  const data = await gql<{ users: any[] }>(`
    query AdminUsers($limit: Int) {
      users(limit: $limit) {
        id phoneNumber fullName accountType kycTier isVerified isFrozen createdAt
      }
    }
  `, { limit });
  return data.users || [];
}

// ─── How messages reach you ───────────────────────────────────────────────────

export interface MessageSettings {
  available: boolean;
  message: string;
  phone: string;
  email: string;
  /** '' means automatic */
  default: string;
  choices: { eventType: string; group: string; label: string; channel: string; whatsappReady: boolean }[];
}

const MESSAGE_SETTINGS_FIELDS = 'available message phone email default choices { eventType group label channel whatsappReady }';

export async function getMessageSettings(): Promise<MessageSettings> {
  const data = await gql<{ notificationSettings: MessageSettings }>(
    `query NotificationSettings { notificationSettings { ${MESSAGE_SETTINGS_FIELDS} } }`);
  return data.notificationSettings;
}

export async function setMessageChoice(eventType: string, channel: string): Promise<{ ok: boolean; message: string; settings: MessageSettings }> {
  const data = await gql<{ setNotificationChoice: { ok: boolean; message: string; settings: MessageSettings } }>(
    `mutation SetNotificationChoice($eventType: String, $channel: String!) {
      setNotificationChoice(eventType: $eventType, channel: $channel) { ok message settings { ${MESSAGE_SETTINGS_FIELDS} } }
    }`, { eventType, channel });
  return data.setNotificationChoice;
}
