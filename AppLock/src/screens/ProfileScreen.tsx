import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { PinGateScreen } from './PinGateScreen';

interface ProfileScreenProps {
  expectedPinLength: number;
  onVerifyPin: (pin: string) => Promise<boolean>;
  onLockNow: () => void;
  onConfirmLogout: () => Promise<void>;
  onConfirmUninstall: () => Promise<void>;
}

type PendingAction = 'logout' | 'uninstall' | null;

export function ProfileScreen({
  expectedPinLength,
  onVerifyPin,
  onLockNow,
  onConfirmLogout,
  onConfirmUninstall,
}: ProfileScreenProps) {
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const handlePinCheck = async (pin: string) => {
    const ok = await onVerifyPin(pin);
    if (!ok) return false;

    const action = pendingAction;
    setPendingAction(null);
    if (action === 'logout') {
      await onConfirmLogout();
    } else if (action === 'uninstall') {
      await onConfirmUninstall();
    }
    return true;
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}>
        <View style={styles.privacyCard}>
          <Text style={styles.privacyTitle}>On-Device Privacy</Text>
          <Text style={styles.privacyBody}>
            Zero network permissions in release builds.{'\n'}
            No app-usage history or analytics stored.{'\n'}
            PINs are salted and hashed locally on this device.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Lock App Now</Text>
          <Text style={styles.cardDesc}>
            Immediately require your PIN to open Lock Kar Be again.
          </Text>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={onLockNow}
            activeOpacity={0.8}>
            <Text style={styles.secondaryBtnText}>Lock Now</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Log Out & Reset Lock Kar Be</Text>
          <Text style={styles.cardDesc}>
            Verify your PIN to clear your Master PIN and unlock all apps. You
            will return to the Get Started screen.
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => setPendingAction('logout')}
            activeOpacity={0.85}>
            <Text style={styles.primaryBtnText}>Log Out & Reset</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Uninstall Lock Kar Be</Text>
          <Text style={styles.cardDesc}>
            Verify your PIN first, then open Android's uninstall prompt to
            remove Lock Kar Be from your phone.
          </Text>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => setPendingAction('uninstall')}
            activeOpacity={0.8}>
            <Text style={styles.secondaryBtnText}>Verify PIN & Uninstall</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={pendingAction !== null}
        animationType="fade"
        onRequestClose={() => setPendingAction(null)}>
        <PinGateScreen
          mode="unlock"
          expectedLength={expectedPinLength}
          title={
            pendingAction === 'uninstall'
              ? 'Confirm PIN to Uninstall'
              : 'Confirm PIN to Log Out'
          }
          subtitle={
            pendingAction === 'uninstall'
              ? 'Enter your Master PIN to allow uninstalling Lock Kar Be.'
              : 'Enter your Master PIN to log out and reset all locks.'
          }
          onVerifyPin={handlePinCheck}
          onCancel={() => setPendingAction(null)}
        />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  privacyCard: {
    backgroundColor: '#0D0D0D',
    borderColor: '#262626',
    borderWidth: 1,
    borderRadius: 16,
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
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#242424',
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  cardDesc: {
    color: '#A1A1AA',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  primaryBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: '#141414',
    borderWidth: 1,
    borderColor: '#3F3F46',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
