/**
 * ErrorBanner.tsx
 * Shows a friendly message when something goes wrong (for example, a save fails),
 * instead of the app crashing or failing silently. Tap it to close it.
 */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';

export default function ErrorBanner({ message, onClose }: { message: string | null; onClose: () => void }) {
  if (!message) return null;
  return (
    <TouchableOpacity style={styles.banner} onPress={onClose} accessibilityRole="alert" accessibilityLabel={`${message}. Tap to close.`}>
      <Text style={styles.text}>{message}</Text>
      <Text style={styles.close}>Tap to close</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#fdecec', borderRadius: 10, padding: 12, marginHorizontal: 20, marginTop: 8 },
  text: { color: '#8a1c1c', fontWeight: '600' },
  close: { color: '#8a1c1c', fontSize: 12, marginTop: 2 },
});
