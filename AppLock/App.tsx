import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  AppLockBridge,
  AppLockSettings,
  InstalledApp,
  LockThemeId,
  PermissionStatus,
} from './src/native/AppLockBridge';
import { WelcomeSplashScreen } from './src/screens/WelcomeSplashScreen';
import { PinGateScreen } from './src/screens/PinGateScreen';
import { AppsScreen } from './src/screens/AppsScreen';
import { PermissionsScreen } from './src/screens/PermissionsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { LogoutScreen } from './src/screens/LogoutScreen';

type TabKey = 'apps' | 'permissions' | 'settings' | 'logout';
type OnboardingStep = 'splash' | 'permissions' | 'pin';

export function App() {
  const [initializing, setInitializing] = useState(true);
  const [hasPin, setHasPin] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>('splash');
  const [unlocked, setUnlocked] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('apps');

  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [settings, setSettings] = useState<AppLockSettings>({
    masterEnabled: true,
    protectSettings: true,
    masterPinLength: 4,
  });
  const [permStatus, setPermStatus] = useState<PermissionStatus>({
    accessibilityEnabled: false,
    overlayEnabled: false,
    batteryOptimizationIgnored: false,
  });

  const appStateRef = useRef(AppState.currentState);

  const loadDashboardData = useCallback(async () => {
    setLoadingApps(true);
    try {
      const [installed, currentSettings, perms] = await Promise.all([
        AppLockBridge.getInstalledApps(),
        AppLockBridge.getSettings(),
        AppLockBridge.getPermissionStatus(),
      ]);
      setApps(installed);
      setSettings(currentSettings);
      setPermStatus(perms);
    } finally {
      setLoadingApps(false);
    }
  }, []);

  const refreshPermissions = useCallback(async () => {
    const perms = await AppLockBridge.getPermissionStatus();
    setPermStatus(perms);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const pinExists = await AppLockBridge.hasMasterPin();
        const currentSettings = await AppLockBridge.getSettings();
        if (!mounted) return;
        setHasPin(pinExists);
        setSettings(currentSettings);
        if (!AppLockBridge.isSupported) {
          setUnlocked(true);
        }
      } finally {
        if (mounted) setInitializing(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (unlocked && hasPin) {
      loadDashboardData();
    }
  }, [unlocked, hasPin, loadDashboardData]);

  // Self-protection: re-lock AppLock when returning from background, and refresh permissions.
  useEffect(() => {
    const sub = AppState.addEventListener('change', nextState => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;

      if (prevState === 'background' && nextState === 'active') {
        if (hasPin && AppLockBridge.isSupported) {
          setUnlocked(false);
        }
        refreshPermissions();
      }
    });
    return () => sub.remove();
  }, [hasPin, refreshPermissions]);

  const handleSaveInitialPin = async (pin: string) => {
    await AppLockBridge.setMasterPin(pin);
    setHasPin(true);
    setUnlocked(true);
  };

  const handleVerifyPin = async (pin: string) => {
    const ok = await AppLockBridge.verifyMasterPin(pin);
    if (ok) {
      setUnlocked(true);
    }
    return ok;
  };

  const handleToggleLock = async (app: InstalledApp, nextLocked: boolean) => {
    await AppLockBridge.setAppLockConfig(
      app.packageName,
      nextLocked,
      null,
      false,
      app.theme,
    );
    setApps(prev =>
      prev.map(item =>
        item.packageName === app.packageName
          ? { ...item, locked: nextLocked }
          : item,
      ),
    );
  };

  const handleSaveAppConfig = async (
    packageName: string,
    enabled: boolean,
    customPin: string | null,
    clearCustomPin: boolean,
    theme: LockThemeId,
  ) => {
    await AppLockBridge.setAppLockConfig(
      packageName,
      enabled,
      customPin,
      clearCustomPin,
      theme,
    );
    setApps(prev =>
      prev.map(item =>
        item.packageName === packageName
          ? {
              ...item,
              locked: enabled,
              theme,
              hasCustomPin: clearCustomPin
                ? false
                : customPin
                ? true
                : item.hasCustomPin,
            }
          : item,
      ),
    );
  };

  const handleToggleMaster = async (enabled: boolean) => {
    await AppLockBridge.setMasterEnabled(enabled);
    setSettings(prev => ({ ...prev, masterEnabled: enabled }));
  };

  const handleToggleProtectSettings = async (enabled: boolean) => {
    await AppLockBridge.setProtectSettings(enabled);
    setSettings(prev => ({ ...prev, protectSettings: enabled }));
  };

  const handleChangeMasterPin = async (pin: string) => {
    await AppLockBridge.setMasterPin(pin);
    setSettings(prev => ({ ...prev, masterPinLength: pin.length }));
  };

  const handleConfirmLogout = async () => {
    if (AppLockBridge.isSupported) {
      await AppLockBridge.resetAll();
    }
    setApps([]);
    setHasPin(false);
    setUnlocked(false);
    setOnboardingStep('splash');
    setActiveTab('apps');
  };

  const handleConfirmUninstall = async () => {
    if (AppLockBridge.isSupported) {
      await AppLockBridge.requestUninstall();
    }
  };

  if (initializing) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <View style={styles.loadingScreen}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      </SafeAreaProvider>
    );
  }

  if (!hasPin && AppLockBridge.isSupported) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <SafeAreaView style={styles.safeArea}>
          {onboardingStep === 'splash' && (
            <WelcomeSplashScreen
              onGetStarted={async () => {
                await refreshPermissions();
                setOnboardingStep('permissions');
              }}
            />
          )}
          {onboardingStep === 'permissions' && (
            <PermissionsScreen
              status={permStatus}
              onRefresh={refreshPermissions}
              onboardingMode
              onContinue={() => setOnboardingStep('pin')}
            />
          )}
          {onboardingStep === 'pin' && (
            <PinGateScreen mode="setup" onSavePin={handleSaveInitialPin} />
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (!unlocked && AppLockBridge.isSupported) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <SafeAreaView style={styles.safeArea}>
          <PinGateScreen
            mode="unlock"
            expectedLength={settings.masterPinLength}
            onVerifyPin={handleVerifyPin}
          />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>AppLock</Text>
            <Text style={styles.headerSub}>
              {settings.masterEnabled ? 'Protection Active' : 'Protection Paused'}
              {!permStatus.accessibilityEnabled ? ' · Setup Required' : ''}
            </Text>
          </View>
          <View
            style={[
              styles.dotStatus,
              permStatus.accessibilityEnabled && settings.masterEnabled
                ? styles.dotActive
                : styles.dotMuted,
            ]}
          />
        </View>

        <View style={styles.content}>
          {activeTab === 'apps' && (
            <AppsScreen
              apps={apps}
              loading={loadingApps}
              masterEnabled={settings.masterEnabled}
              onToggleMaster={handleToggleMaster}
              onRefresh={loadDashboardData}
              onToggleLock={handleToggleLock}
              onSaveConfig={handleSaveAppConfig}
            />
          )}
          {activeTab === 'permissions' && (
            <PermissionsScreen
              status={permStatus}
              onRefresh={refreshPermissions}
            />
          )}
          {activeTab === 'settings' && (
            <SettingsScreen
              settings={settings}
              onToggleMaster={handleToggleMaster}
              onToggleProtectSettings={handleToggleProtectSettings}
              onChangeMasterPin={handleChangeMasterPin}
              onLockAppNow={() => setUnlocked(false)}
            />
          )}
          {activeTab === 'logout' && (
            <LogoutScreen
              expectedPinLength={settings.masterPinLength}
              onVerifyPin={pin => AppLockBridge.verifyMasterPin(pin)}
              onConfirmLogout={handleConfirmLogout}
              onConfirmUninstall={handleConfirmUninstall}
            />
          )}
        </View>

        <View style={styles.tabBar}>
          <TabButton
            label="Apps"
            active={activeTab === 'apps'}
            onPress={() => setActiveTab('apps')}
          />
          <TabButton
            label={
              permStatus.accessibilityEnabled
                ? 'Access'
                : 'Access (!)'
            }
            active={activeTab === 'permissions'}
            onPress={() => setActiveTab('permissions')}
          />
          <TabButton
            label="Settings"
            active={activeTab === 'settings'}
            onPress={() => setActiveTab('settings')}
          />
          <TabButton
            label="Log Out"
            active={activeTab === 'logout'}
            onPress={() => setActiveTab('logout')}
          />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function TabButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.tabBtn, active && styles.tabBtnActive]}
      onPress={onPress}>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#000000',
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1F1F1F',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  headerSub: {
    color: '#71717A',
    fontSize: 12,
    marginTop: 2,
  },
  dotStatus: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    backgroundColor: '#FFFFFF',
  },
  dotMuted: {
    backgroundColor: '#3F3F46',
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#1F1F1F',
    backgroundColor: '#000000',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  tabText: {
    color: '#71717A',
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#000000',
    fontWeight: '700',
  },
});

export default App;
