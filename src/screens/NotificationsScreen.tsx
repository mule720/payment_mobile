/**
 * NotificationsScreen — in-app notification inbox.
 *
 * NEW (Batch 11): Loads from getNotifications() GraphQL query.
 * Shows unread badge, mark-as-read on tap, empty state.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, FlatList, RefreshControl,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAppTheme } from '../theme/ThemeContext';
import { apiClient } from '../services/api';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  notificationType: string;
}

const TYPE_ICON: Record<string, string> = {
  transaction: '💳',
  security:    '🔒',
  kyc:         '📋',
  system:      '⚙️',
  promotion:   '🎁',
};

function fmtDate(iso: string) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1)   return 'Just now';
  if (diffMins < 60)  return `${diffMins}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24)   return `${diffHrs}h ago`;
  return d.toLocaleDateString('en-ZM', { day: 'numeric', month: 'short' });
}

// ── GraphQL helpers ───────────────────────────────────────────────────────────

async function fetchNotifications(): Promise<Notification[]> {
  const q = `query { myNotifications { id title message isRead createdAt notificationType } }`;
  const res = await apiClient(q);
  return res?.myNotifications ?? [];
}

async function markRead(id: string): Promise<void> {
  const m = `mutation($id: ID!) { markNotificationRead(id: $id) { ok } }`;
  await apiClient(m, { id });
}

async function markAllRead(): Promise<void> {
  const m = `mutation { markAllNotificationsRead { ok } }`;
  await apiClient(m);
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function NotificationsScreen() {
  const nav = useNavigation<any>();
  const { C } = useAppTheme();
  const s = makeStyles(C);

  const [notifs,    setNotifs]    = useState<Notification[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [refreshing,setRefreshing]= useState(false);
  const [error,     setError]     = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await fetchNotifications();
      setNotifs(data);
    } catch (e: any) {
      setError(e.message || 'Could not load notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handleTap = async (n: Notification) => {
    if (!n.isRead) {
      setNotifs(prev => prev.map(x => x.id === n.id ? { ...x, isRead: true } : x));
      try { await markRead(n.id); } catch (_) {}
    }
  };

  const handleMarkAll = async () => {
    setNotifs(prev => prev.map(x => ({ ...x, isRead: true })));
    try { await markAllRead(); } catch (_) {}
  };

  const unreadCount = notifs.filter(n => !n.isRead).length;

  const renderItem = ({ item }: { item: Notification }) => (
    <TouchableOpacity
      style={[s.item, !item.isRead && s.itemUnread]}
      onPress={() => handleTap(item)}
    >
      <View style={[s.iconBubble, !item.isRead && s.iconBubbleUnread]}>
        <Text style={s.iconText}>{TYPE_ICON[item.notificationType] ?? '🔔'}</Text>
      </View>
      <View style={s.body}>
        <Text style={s.itemTitle} numberOfLines={1}>{item.title}</Text>
        <Text style={s.itemMsg} numberOfLines={2}>{item.message}</Text>
        <Text style={s.itemDate}>{fmtDate(item.createdAt)}</Text>
      </View>
      {!item.isRead && <View style={s.dot} />}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => nav.goBack()}>
          <Text style={s.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={s.title}>
          Notifications{unreadCount > 0 ? `  (${unreadCount})` : ''}
        </Text>
        {unreadCount > 0 && (
          <TouchableOpacity onPress={handleMarkAll}>
            <Text style={s.markAll}>Mark all read</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <ActivityIndicator style={{ flex: 1 }} color={C.accent} />
      ) : error ? (
        <View style={s.center}>
          <Text style={s.errorText}>{error}</Text>
          <TouchableOpacity style={s.retryBtn} onPress={load}>
            <Text style={s.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={notifs}
          keyExtractor={n => n.id}
          renderItem={renderItem}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} />}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          contentContainerStyle={notifs.length === 0 ? { flex: 1 } : { paddingBottom: 32 }}
          ListEmptyComponent={() => (
            <View style={s.center}>
              <Text style={s.emptyIcon}>🔔</Text>
              <Text style={s.emptyTitle}>No notifications</Text>
              <Text style={s.emptySub}>You'll see transaction alerts, security updates, and more here.</Text>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────

function makeStyles(C: any) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    header:    {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12,
    },
    back:     { color: C.accent, fontSize: 14, fontWeight: '600' },
    title:    { fontSize: 17, fontWeight: '800', color: C.white },
    markAll:  { fontSize: 12, color: C.accent, fontWeight: '600' },

    item: {
      flexDirection: 'row', alignItems: 'flex-start',
      paddingHorizontal: 20, paddingVertical: 14, gap: 12,
    },
    itemUnread: { backgroundColor: C.accentDim },
    iconBubble: {
      width: 40, height: 40, borderRadius: 20,
      backgroundColor: C.card, alignItems: 'center', justifyContent: 'center',
    },
    iconBubbleUnread: { backgroundColor: C.card2 },
    iconText:  { fontSize: 20 },
    body:      { flex: 1, gap: 3 },
    itemTitle: { fontSize: 13, fontWeight: '700', color: C.white },
    itemMsg:   { fontSize: 12, color: C.textSecondary, lineHeight: 17 },
    itemDate:  { fontSize: 11, color: C.textMuted },
    dot:       { width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent, marginTop: 6 },
    sep:       { height: 1, backgroundColor: C.border },

    center:    { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
    emptyIcon: { fontSize: 48, marginBottom: 12 },
    emptyTitle:{ fontSize: 17, fontWeight: '700', color: C.white, marginBottom: 6 },
    emptySub:  { fontSize: 13, color: C.textSecondary, textAlign: 'center' },
    errorText: { fontSize: 14, color: C.red, textAlign: 'center', marginBottom: 12 },
    retryBtn:  { paddingHorizontal: 24, paddingVertical: 10, backgroundColor: C.accent, borderRadius: 20 },
    retryText: { color: '#1A1F36', fontWeight: '700' },
  });
}
