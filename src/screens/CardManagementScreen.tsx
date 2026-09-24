/**
 * CardManagementScreen — list, add, and manage payment cards.
 *
 * NEW (Batch 11).
 *
 * Shows:
 *   - Issued AfriSwipe virtual/physical cards
 *   - Linked external cards (for charging)
 *   - Request new card CTA
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Modal, RefreshControl,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAppTheme } from '../theme/ThemeContext';
import { apiClient } from '../services/api';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Card {
  id: string;
  cardType: string;    // 'virtual' | 'physical'
  last4: string;
  network: string;     // 'VISA' | 'MASTERCARD'
  status: string;      // 'active' | 'frozen' | 'cancelled'
  expiresAt: string;
  isIssued: boolean;   // true = AfriSwipe issued, false = linked external
  cardholderName: string;
}

// ── API ───────────────────────────────────────────────────────────────────────

async function fetchCards(): Promise<Card[]> {
  const q = `query {
    myCards {
      id cardType last4 network status expiresAt cardholderName
    }
    myLinkedCards {
      id cardType last4 network status expiresAt cardholderName
    }
  }`;
  try {
    const res = await apiClient(q);
    const issued = (res?.myCards ?? []).map((c: any) => ({ ...c, isIssued: true }));
    const linked = (res?.myLinkedCards ?? []).map((c: any) => ({ ...c, isIssued: false }));
    return [...issued, ...linked];
  } catch {
    return [];
  }
}

async function requestCard(cardType: string, cardholderName: string): Promise<void> {
  const m = `mutation($cardType: String!, $cardholderName: String!) {
    requestCard(cardType: $cardType, cardholderName: $cardholderName) { id status }
  }`;
  const res = await apiClient(m, { cardType, cardholderName });
  if (!res?.requestCard?.id) throw new Error('Card request failed');
}

async function freezeCard(id: string): Promise<void> {
  const m = `mutation($id: ID!) { freezeCard(id: $id) { ok } }`;
  await apiClient(m, { id });
}

async function unfreezeCard(id: string): Promise<void> {
  const m = `mutation($id: ID!) { unfreezeCard(id: $id) { ok } }`;
  await apiClient(m, { id });
}

// ── Card tile ─────────────────────────────────────────────────────────────────

const NETWORK_COLOR: Record<string, string> = {
  VISA: '#1A1F9E', MASTERCARD: '#EB001B',
};

function CardTile({ card, onAction }: { card: Card; onAction: (c: Card, a: 'freeze' | 'unfreeze') => void }) {
  const { C } = useAppTheme();
  const active = card.status === 'active';
  const s = StyleSheet.create({
    tile: {
      backgroundColor: active ? C.card : C.card2,
      borderRadius: 16, borderWidth: 1, borderColor: active ? C.border : C.border,
      padding: 18, marginBottom: 14,
    },
    row:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
    chip:   { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: active ? C.accentDim : '#33333366' },
    chipTxt:{ fontSize: 10, fontWeight: '700', color: active ? C.accent : C.textMuted, textTransform: 'uppercase' },
    network:{ fontSize: 14, fontWeight: '900', color: NETWORK_COLOR[card.network] ?? C.textSecondary },
    pan:    { fontSize: 20, fontWeight: '700', color: active ? C.white : C.textMuted, letterSpacing: 3, marginBottom: 4 },
    name:   { fontSize: 12, color: C.textSecondary },
    footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
    expiry: { fontSize: 12, color: C.textMuted },
    actionBtn: {
      paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10,
      backgroundColor: active ? '#FF445522' : C.accentDim,
      borderWidth: 1, borderColor: active ? '#FF4455' : C.accent,
    },
    actionTxt: { fontSize: 12, fontWeight: '700', color: active ? '#FF4455' : C.accent },
    issuedTag: { fontSize: 10, color: C.textMuted },
  });

  return (
    <View style={s.tile}>
      <View style={s.row}>
        <View>
          <View style={s.chip}>
            <Text style={s.chipTxt}>
              {card.isIssued ? (card.cardType === 'virtual' ? 'Virtual' : 'Physical') : 'Linked'} · {card.status}
            </Text>
          </View>
        </View>
        <Text style={s.network}>{card.network}</Text>
      </View>
      <Text style={s.pan}>•••• •••• •••• {card.last4}</Text>
      <Text style={s.name}>{card.cardholderName}</Text>
      <View style={s.footer}>
        <Text style={s.expiry}>Exp {card.expiresAt}</Text>
        {card.status !== 'cancelled' && (
          <TouchableOpacity
            style={s.actionBtn}
            onPress={() => onAction(card, active ? 'freeze' : 'unfreeze')}
          >
            <Text style={s.actionTxt}>{active ? '❄  Freeze' : '▶  Unfreeze'}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// ── Request card modal ────────────────────────────────────────────────────────

function RequestCardModal({ visible, onClose, onSuccess }: {
  visible: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const { C } = useAppTheme();
  const [cardType, setCardType] = useState<'virtual' | 'physical'>('virtual');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!name.trim()) { Alert.alert('Required', 'Enter cardholder name.'); return; }
    setLoading(true);
    try {
      await requestCard(cardType, name.trim());
      Alert.alert('Requested', 'Your card request has been submitted. You will receive it within 3–5 business days for physical cards.');
      onSuccess();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Card request failed.');
    } finally {
      setLoading(false);
    }
  };

  const s = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
    sheet:   { backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
    title:   { fontSize: 18, fontWeight: '800', color: C.white, marginBottom: 16 },
    typeRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
    typeBtn: { flex: 1, padding: 14, borderRadius: 12, borderWidth: 1.5, borderColor: C.border, alignItems: 'center' },
    typeActive:{ borderColor: C.accent, backgroundColor: C.accentDim },
    typeText:{ fontSize: 13, fontWeight: '700', color: C.textSecondary },
    typeTextAct:{ color: C.accent },
    input:   {
      borderWidth: 1, borderColor: C.border, borderRadius: 10,
      backgroundColor: C.card, padding: 14, color: C.white, fontSize: 14, marginBottom: 16,
    },
    btn: { backgroundColor: C.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
    btnText:{ color: '#1A1F36', fontWeight: '800', fontSize: 15 },
    cancel: { alignItems: 'center', paddingTop: 12 },
    cancelTxt: { color: C.textMuted, fontSize: 13 },
  });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <Text style={s.title}>Request New Card</Text>
          <View style={s.typeRow}>
            {(['virtual', 'physical'] as const).map(t => (
              <TouchableOpacity
                key={t}
                style={[s.typeBtn, cardType === t && s.typeActive]}
                onPress={() => setCardType(t)}
              >
                <Text style={[s.typeText, cardType === t && s.typeTextAct]}>
                  {t === 'virtual' ? '💻 Virtual' : '💳 Physical'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={s.input}
            placeholder="Cardholder name"
            placeholderTextColor={C.textMuted}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
          />
          <TouchableOpacity style={s.btn} onPress={submit} disabled={loading}>
            {loading
              ? <ActivityIndicator color="#1A1F36" />
              : <Text style={s.btnText}>Request Card</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={s.cancel} onPress={onClose}>
            <Text style={s.cancelTxt}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

export default function CardManagementScreen() {
  const nav = useNavigation<any>();
  const { C } = useAppTheme();
  const s = makeStyles(C);

  const [cards,    setCards]    = useState<Card[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [refreshing,setRefreshing] = useState(false);
  const [showModal,setShowModal]= useState(false);

  const load = useCallback(async () => {
    try { setCards(await fetchCards()); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handleAction = async (card: Card, action: 'freeze' | 'unfreeze') => {
    try {
      if (action === 'freeze') await freezeCard(card.id);
      else await unfreezeCard(card.id);
      setCards(prev => prev.map(c => c.id === card.id
        ? { ...c, status: action === 'freeze' ? 'frozen' : 'active' }
        : c));
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Action failed.');
    }
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => nav.goBack()}>
          <Text style={s.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={s.title}>Cards</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => setShowModal(true)}>
          <Text style={s.addTxt}>+ New</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={{ flex: 1 }} color={C.accent} />
      ) : (
        <FlatList
          data={cards}
          keyExtractor={c => c.id}
          renderItem={({ item }) => <CardTile card={item} onAction={handleAction} />}
          contentContainerStyle={{ padding: 20, paddingBottom: 48, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} />}
          ListEmptyComponent={() => (
            <View style={s.center}>
              <Text style={s.emptyIcon}>💳</Text>
              <Text style={s.emptyTitle}>No cards yet</Text>
              <Text style={s.emptySub}>Request a virtual or physical AfriSwipe card.</Text>
              <TouchableOpacity style={s.reqBtn} onPress={() => setShowModal(true)}>
                <Text style={s.reqTxt}>Request a Card</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}

      <RequestCardModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        onSuccess={() => { setShowModal(false); load(); }}
      />
    </SafeAreaView>
  );
}

function makeStyles(C: any) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    header:    {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12,
    },
    back:  { color: C.accent, fontSize: 14, fontWeight: '600' },
    title: { fontSize: 18, fontWeight: '800', color: C.white },
    addBtn:{ paddingHorizontal: 14, paddingVertical: 7, backgroundColor: C.accentDim, borderRadius: 20 },
    addTxt:{ color: C.accent, fontWeight: '700', fontSize: 13 },
    center:    { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
    emptyIcon: { fontSize: 48, marginBottom: 12 },
    emptyTitle:{ fontSize: 17, fontWeight: '700', color: C.white, marginBottom: 6 },
    emptySub:  { fontSize: 13, color: C.textSecondary, textAlign: 'center', marginBottom: 20 },
    reqBtn:    { paddingHorizontal: 24, paddingVertical: 12, backgroundColor: C.accent, borderRadius: 20 },
    reqTxt:    { color: '#1A1F36', fontWeight: '700' },
  });
}
