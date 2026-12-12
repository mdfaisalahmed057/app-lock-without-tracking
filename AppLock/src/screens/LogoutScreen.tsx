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

interface LogoutScreenProps {
  expectedPinLength: number;
  onVerifyPin: (pin: string) => Promise<boolean>;
  onConfirmLogout: () => Promise<void>;
  onConfirmUninstall: () => Promise<void>;
}

type PendingAction = 'logout' | 'uninstall' | null;

export function LogoutScreen({
  expectedPinLength,
  onVerifyPin,
  onConfirmLogout,
  onConfirmUninstall,
}: LogoutScreenProps) {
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
        <Text style={styles.heading}>Log Out & Uninstall</Text>
        <Text style={styles.sub}>
          For your security, AppLock will ask for your Master PIN before logging
          out, resetting your locked apps, or uninstalling the app.
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Log Out & Reset AppLock</Text>
          <Text style={styles.cardDesc}>
            Clears your Master PIN and removes locks from all apps. You will be
            taken back to the Get Started screen.
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => setPendingAction('logout')}
            activeOpacity={0.85}>
            <Text style={styles.primaryBtnText}>Log Out & Reset</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Uninstall AppLock</Text>
          <Text style={styles.cardDesc}>
            Confirm your PIN first, then open Android's uninstall prompt to
            remove AppLock from your phone.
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
              ? 'Enter your Master PIN to allow uninstalling AppLock.'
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
    padding: 20,
    paddingBottom: 32,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  sub: {
    color: '#A1A1AA',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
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
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 6,
  },
  cardDesc: {
    color: '#A1A1AA',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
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
