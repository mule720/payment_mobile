import React from 'react';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';

export default function TransactionsScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Recent transactions</Text>
        <Text style={styles.placeholder}>Transactions will appear here once connected to the backend.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fb' },
  content: { flex: 1, padding: 24 },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 12 },
  placeholder: { color: '#6b7280' },
});
