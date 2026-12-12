import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppLockSettings } from '../native/AppLockBridge';

interface SettingsScreenProps {
  settings: AppLockSettings;
  onToggleMaster: (enabled: boolean) => Promise<void>;
  onToggleProtectSettings: (enabled: boolean) => Promise<void>;
  onChangeMasterPin: (pin: string) => Promise<void>;
  onLockAppNow: () => void;
}

export function SettingsScreen({
  settings,
  onToggleMaster,
  onToggleProtectSettings,
  onChangeMasterPin,
  onLockAppNow,
}: SettingsScreenProps) {
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const handleUpdatePin = async () => {
    if (newPin.length < 4 || newPin.length > 6) {
      Alert.alert('Invalid PIN', 'Master PIN must be 4 to 6 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      Alert.alert('Mismatch', 'PINs do not match.');
      return;
    }
    await onChangeMasterPin(newPin);
    setNewPin('');
    setConfirmPin('');
    Alert.alert('Updated', 'Master PIN has been updated.');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.privacyCard}>
        <Text style={styles.privacyTitle}>On-Device Privacy</Text>
        <Text style={styles.privacyBody}>
          Zero network permissions in release builds.{'\n'}
          No usage history, timestamps, or analytics stored.{'\n'}
          PINs are salted and SHA-256 hashed locally.
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={styles.label}>Enable AppLock</Text>
            <Text style={styles.hint}>
              Master switch for all app lock overlays
            </Text>
          </View>
          <Switch
            value={settings.masterEnabled}
            onValueChange={onToggleMaster}
            trackColor={{ false: '#27272A', true: '#FFFFFF' }}
            thumbColor={settings.masterEnabled ? '#000000' : '#A1A1AA'}
          />
        </View>

        <View style={[styles.row, styles.rowLast]}>
          <View style={styles.rowText}>
            <Text style={styles.label}>Protect Settings & Installer</Text>
            <Text style={styles.hint}>
              Locks Android Settings and Package Installer against tampering
            </Text>
          </View>
          <Switch
            value={settings.protectSettings}
            onValueChange={onToggleProtectSettings}
            trackColor={{ false: '#27272A', true: '#FFFFFF' }}
            thumbColor={settings.protectSettings ? '#000000' : '#A1A1AA'}
          />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Change Master PIN</Text>
        <TextInput
          style={styles.input}
          value={newPin}
          onChangeText={val => setNewPin(val.replace(/[^0-9]/g, '').slice(0, 6))}
          keyboardType="number-pad"
          secureTextEntry
          placeholder="New PIN (4–6 digits)"
          placeholderTextColor="#52525B"
        />
        <TextInput
          style={styles.input}
          value={confirmPin}
          onChangeText={val =>
            setConfirmPin(val.replace(/[^0-9]/g, '').slice(0, 6))
          }
          keyboardType="number-pad"
          secureTextEntry
          placeholder="Confirm New PIN"
          placeholderTextColor="#52525B"
        />
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={handleUpdatePin}
          activeOpacity={0.8}>
          <Text style={styles.primaryBtnText}>Update Master PIN</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.lockNowBtn}
        onPress={onLockAppNow}
        activeOpacity={0.75}>
        <Text style={styles.lockNowText}>Lock AppLock Now</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  privacyCard: {
    backgroundColor: '#0D0D0D',
    borderColor: '#262626',
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  privacyTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  privacyBody: {
    color: '#A1A1AA',
    fontSize: 13,
    lineHeight: 20,
  },
  card: {
    backgroundColor: '#0D0D0D',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#242424',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1F1F1F',
  },
  rowLast: {
    paddingBottom: 0,
    marginBottom: 0,
    borderBottomWidth: 0,
  },
  rowText: {
    flex: 1,
    paddingRight: 12,
  },
  label: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  hint: {
    color: '#71717A',
    fontSize: 12,
    marginTop: 2,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  input: {
    backgroundColor: '#141414',
    color: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#27272A',
    marginBottom: 10,
  },
  primaryBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#000000',
    fontWeight: '700',
    fontSize: 14,
  },
  lockNowBtn: {
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: '#262626',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  lockNowText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
});
