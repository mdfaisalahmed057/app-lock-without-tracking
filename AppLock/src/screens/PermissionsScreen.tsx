import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AppLockBridge, PermissionStatus } from '../native/AppLockBridge';

interface PermissionsScreenProps {
  status: PermissionStatus;
  onRefresh: () => Promise<void>;
  onboardingMode?: boolean;
  onContinue?: () => void;
}

export function PermissionsScreen({
  status,
  onRefresh,
  onboardingMode = false,
  onContinue,
}: PermissionsScreenProps) {
  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}>
        <Text style={styles.heading}>
          {onboardingMode
            ? 'Two quick permissions'
            : 'App Permissions'}
        </Text>
        <Text style={styles.sub}>
          AppLock needs these phone permissions to know when you open a locked
          app and show your PIN screen right away. We never save or share what
          apps you use.
        </Text>

        <PermissionCard
          title="Detect When Locked Apps Open"
          badgeLabel="Required"
          granted={status.accessibilityEnabled}
          description="Lets AppLock see which app just opened so it can lock it instantly. Choose AppLock in the list and turn it on."
          actionLabel="Turn On App Detection"
          onAction={() => AppLockBridge.openAccessibilitySettings()}
        />

        <PermissionCard
          title="Keep AppLock Running"
          badgeLabel="Recommended"
          granted={status.batteryOptimizationIgnored}
          description="Stops your phone from turning AppLock off to save battery, so your apps stay locked all day."
          actionLabel="Allow Background Running"
          onAction={() => AppLockBridge.requestIgnoreBatteryOptimizations()}
        />

        <PermissionCard
          title="Show Lock Screen Over Apps"
          badgeLabel="Optional"
          granted={status.overlayEnabled}
          description="Backup permission that lets AppLock display the PIN keypad on top of other apps."
          actionLabel="Allow Display Over Apps"
          onAction={() => AppLockBridge.openOverlaySettings()}
        />

        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={onRefresh}
          activeOpacity={0.75}>
          <Text style={styles.refreshText}>Check Permissions Again</Text>
        </TouchableOpacity>
      </ScrollView>

      {onboardingMode && onContinue && (
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.continueBtn}
            onPress={onContinue}
            activeOpacity={0.85}>
            <Text style={styles.continueText}>
              {status.accessibilityEnabled ? 'Continue' : 'Continue Anyway'}
            </Text>
          </TouchableOpacity>
          {!status.accessibilityEnabled && (
            <Text style={styles.skipHint}>
              You can also turn on App Detection later in the Permissions tab.
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

interface PermissionCardProps {
  title: string;
  badgeLabel: string;
  granted: boolean;
  description: string;
  actionLabel: string;
  onAction: () => void;
}

function PermissionCard({
  title,
  badgeLabel,
  granted,
  description,
  actionLabel,
  onAction,
}: PermissionCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.titleWrap}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.reqLabel}>{badgeLabel}</Text>
        </View>
        <View
          style={[
            styles.statusPill,
            granted ? styles.pillGranted : styles.pillMissing,
          ]}>
          <Text
            style={[
              styles.pillText,
              granted ? styles.pillTextGranted : styles.pillTextMissing,
            ]}>
            {granted ? 'On' : 'Off'}
          </Text>
        </View>
      </View>

      <Text style={styles.cardDesc}>{description}</Text>

      {!granted && (
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={onAction}
          activeOpacity={0.8}>
          <Text style={styles.actionText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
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
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  sub: {
    color: '#A1A1AA',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#0D0D0D',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#242424',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  titleWrap: {
    flex: 1,
    paddingRight: 10,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  reqLabel: {
    color: '#71717A',
    fontSize: 12,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillGranted: {
    backgroundColor: '#FFFFFF',
  },
  pillMissing: {
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#333333',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  pillTextGranted: {
    color: '#000000',
  },
  pillTextMissing: {
    color: '#A1A1AA',
  },
  cardDesc: {
    color: '#A1A1AA',
    fontSize: 13,
    lineHeight: 19,
  },
  actionBtn: {
    marginTop: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  actionText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
  },
  refreshBtn: {
    marginTop: 6,
    backgroundColor: '#121212',
    borderColor: '#262626',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  refreshText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#1F1F1F',
    backgroundColor: '#000000',
  },
  continueBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  continueText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: '700',
  },
  skipHint: {
    color: '#71717A',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 10,
  },
});
