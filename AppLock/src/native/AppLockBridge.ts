import { NativeModules, Platform } from 'react-native';

export type LockThemeId =
  | 'default_dark'
  | 'minimal_light'
  | 'stealth_blur'
  | 'fake_crash';

export interface InstalledApp {
  packageName: string;
  appName: string;
  icon: string;
  locked: boolean;
  hasCustomPin: boolean;
  theme: LockThemeId;
}

export interface AppLockSettings {
  masterEnabled: boolean;
  protectSettings: boolean;
  masterPinLength: number;
}

export interface PermissionStatus {
  accessibilityEnabled: boolean;
  overlayEnabled: boolean;
  batteryOptimizationIgnored: boolean;
}

export const LOCK_THEMES: { id: LockThemeId; label: string; description: string }[] = [
  {
    id: 'default_dark',
    label: 'Classic Black',
    description: 'Clean black lock screen with white keypad',
  },
  {
    id: 'minimal_light',
    label: 'Clean White',
    description: 'Bright white lock screen with black keypad',
  },
  {
    id: 'stealth_blur',
    label: 'Dimmed Cover',
    description: 'Dark translucent screen over the app',
  },
  {
    id: 'fake_crash',
    label: 'Fake "App Stopped" Screen',
    description: 'Looks like the app crashed; hold the title to enter PIN',
  },
];

interface NativeAppLockModule {
  hasMasterPin(): Promise<boolean>;
  setMasterPin(pin: string): Promise<boolean>;
  verifyMasterPin(pin: string): Promise<boolean>;
  getSettings(): Promise<AppLockSettings>;
  setMasterEnabled(enabled: boolean): Promise<boolean>;
  setProtectSettings(enabled: boolean): Promise<boolean>;
  setAppLockConfig(
    packageName: string,
    enabled: boolean,
    customPin: string | null,
    clearCustomPin: boolean,
    theme: LockThemeId,
  ): Promise<boolean>;
  getInstalledApps(): Promise<InstalledApp[]>;
  getPermissionStatus(): Promise<PermissionStatus>;
  openAccessibilitySettings(): void;
  openOverlaySettings(): void;
  requestIgnoreBatteryOptimizations(): void;
  resetAll(): Promise<boolean>;
  requestUninstall(): Promise<boolean>;
}

const nativeModule: NativeAppLockModule | undefined =
  Platform.OS === 'android' ? NativeModules.AppLockModule : undefined;

function requireModule(): NativeAppLockModule {
  if (!nativeModule) {
    throw new Error('AppLockModule is only available on Android.');
  }
  return nativeModule;
}

export const AppLockBridge = {
  isSupported: Platform.OS === 'android' && Boolean(nativeModule),

  hasMasterPin: (): Promise<boolean> =>
    nativeModule ? nativeModule.hasMasterPin() : Promise.resolve(false),

  setMasterPin: (pin: string): Promise<boolean> =>
    requireModule().setMasterPin(pin),

  verifyMasterPin: (pin: string): Promise<boolean> =>
    requireModule().verifyMasterPin(pin),

  getSettings: (): Promise<AppLockSettings> =>
    nativeModule
      ? nativeModule.getSettings()
      : Promise.resolve({
          masterEnabled: false,
          protectSettings: true,
          masterPinLength: 4,
        }),

  setMasterEnabled: (enabled: boolean): Promise<boolean> =>
    requireModule().setMasterEnabled(enabled),

  setProtectSettings: (enabled: boolean): Promise<boolean> =>
    requireModule().setProtectSettings(enabled),

  setAppLockConfig: (
    packageName: string,
    enabled: boolean,
    customPin: string | null,
    clearCustomPin: boolean,
    theme: LockThemeId,
  ): Promise<boolean> =>
    requireModule().setAppLockConfig(
      packageName,
      enabled,
      customPin,
      clearCustomPin,
      theme,
    ),

  getInstalledApps: (): Promise<InstalledApp[]> =>
    nativeModule ? nativeModule.getInstalledApps() : Promise.resolve([]),

  getPermissionStatus: (): Promise<PermissionStatus> =>
    nativeModule
      ? nativeModule.getPermissionStatus()
      : Promise.resolve({
          accessibilityEnabled: false,
          overlayEnabled: false,
          batteryOptimizationIgnored: false,
        }),

  openAccessibilitySettings: (): void =>
    requireModule().openAccessibilitySettings(),

  openOverlaySettings: (): void =>
    requireModule().openOverlaySettings(),

  requestIgnoreBatteryOptimizations: (): void =>
    requireModule().requestIgnoreBatteryOptimizations(),

  resetAll: (): Promise<boolean> => requireModule().resetAll(),

  requestUninstall: (): Promise<boolean> => requireModule().requestUninstall(),
};
