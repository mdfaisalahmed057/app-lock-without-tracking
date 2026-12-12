import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  InstalledApp,
  LOCK_THEMES,
  LockThemeId,
} from '../native/AppLockBridge';

interface AppConfigModalProps {
  app: InstalledApp | null;
  visible: boolean;
  onClose: () => void;
  onSave: (
    packageName: string,
    enabled: boolean,
    customPin: string | null,
    clearCustomPin: boolean,
    theme: LockThemeId,
  ) => Promise<void>;
}

export function AppConfigModal({
  app,
  visible,
  onClose,
  onSave,
}: AppConfigModalProps) {
  const [enabled, setEnabled] = useState(false);
  const [theme, setTheme] = useState<LockThemeId>('default_dark');
  const [useCustomPin, setUseCustomPin] = useState(false);
  const [customPin, setCustomPin] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (app) {
      setEnabled(app.locked);
      setTheme(app.theme || 'default_dark');
      setUseCustomPin(app.hasCustomPin);
      setCustomPin('');
      setError('');
    }
  }, [app]);

  if (!app) return null;

  const handleSave = async () => {
    setError('');
    if (
      useCustomPin &&
      customPin.length > 0 &&
      (customPin.length < 4 || customPin.length > 6)
    ) {
      setError('Custom PIN must be 4 to 6 digits.');
      return;
    }
    if (useCustomPin && !app.hasCustomPin && customPin.length < 4) {
      setError('Enter a 4 to 6 digit custom PIN.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        app.packageName,
        enabled,
        useCustomPin && customPin.length >= 4 ? customPin : null,
        !useCustomPin && app.hasCustomPin,
        theme,
      );
      onClose();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Failed to save configuration.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.title}>{app.appName}</Text>
          <Text style={styles.pkg}>{app.packageName}</Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.label}>Lock this app</Text>
                <Text style={styles.hint}>Require PIN overlay when opened</Text>
              </View>
              <Switch
                value={enabled}
                onValueChange={setEnabled}
                trackColor={{ false: '#27272A', true: '#FFFFFF' }}
                thumbColor={enabled ? '#000000' : '#A1A1AA'}
              />
            </View>

            <View style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.label}>Custom PIN for this app</Text>
                <Text style={styles.hint}>
                  {app.hasCustomPin
                    ? 'Custom PIN is active'
                    : 'Otherwise uses your Master PIN'}
                </Text>
              </View>
              <Switch
                value={useCustomPin}
                onValueChange={setUseCustomPin}
                trackColor={{ false: '#27272A', true: '#FFFFFF' }}
                thumbColor={useCustomPin ? '#000000' : '#A1A1AA'}
              />
            </View>

            {useCustomPin && (
              <View style={styles.pinBox}>
                <Text style={styles.label}>
                  {app.hasCustomPin
                    ? 'New Custom PIN (optional)'
                    : 'Set Custom PIN (4–6 digits)'}
                </Text>
                <TextInput
                  style={styles.input}
                  value={customPin}
                  onChangeText={val =>
                    setCustomPin(val.replace(/[^0-9]/g, '').slice(0, 6))
                  }
                  keyboardType="number-pad"
                  secureTextEntry
                  placeholder={
                    app.hasCustomPin ? 'Leave blank to keep current' : 'e.g. 1234'
                  }
                  placeholderTextColor="#52525B"
                />
              </View>
            )}

            <Text style={[styles.label, styles.sectionTitle]}>
              Lock Screen Style
            </Text>
            {LOCK_THEMES.map(item => {
              const selected = theme === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.themeCard,
                    selected && styles.themeCardSelected,
                  ]}
                  onPress={() => setTheme(item.id)}
                  activeOpacity={0.75}>
                  <View style={styles.themeHeader}>
                    <Text
                      style={[
                        styles.themeTitle,
                        selected && styles.themeTitleSelected,
                      ]}>
                      {item.label}
                    </Text>
                    <View
                      style={[
                        styles.radio,
                        selected && styles.radioSelected,
                      ]}
                    />
                  </View>
                  <Text style={styles.themeDesc}>{item.description}</Text>
                </TouchableOpacity>
              );
            })}

            {error ? <Text style={styles.error}>{error}</Text> : null}
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              activeOpacity={0.75}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.8}>
              <Text style={styles.saveText}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0A0A0A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    maxHeight: '86%',
    borderTopWidth: 1,
    borderColor: '#262626',
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#3F3F46',
    alignSelf: 'center',
    marginBottom: 16,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  pkg: {
    color: '#71717A',
    fontSize: 12,
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1F1F1F',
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
  pinBox: {
    marginTop: 14,
    marginBottom: 4,
  },
  input: {
    marginTop: 8,
    backgroundColor: '#141414',
    color: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#27272A',
  },
  sectionTitle: {
    marginTop: 18,
    marginBottom: 10,
  },
  themeCard: {
    backgroundColor: '#121212',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#262626',
  },
  themeCardSelected: {
    borderColor: '#FFFFFF',
    backgroundColor: '#1A1A1A',
  },
  themeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  themeTitle: {
    color: '#D4D4D8',
    fontSize: 14,
    fontWeight: '600',
  },
  themeTitleSelected: {
    color: '#FFFFFF',
  },
  radio: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#52525B',
  },
  radioSelected: {
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  themeDesc: {
    color: '#71717A',
    fontSize: 12,
    marginTop: 4,
  },
  error: {
    color: '#F87171',
    fontSize: 13,
    marginTop: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#141414',
    borderWidth: 1,
    borderColor: '#262626',
    alignItems: 'center',
  },
  cancelText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveText: {
    color: '#000000',
    fontWeight: '700',
    fontSize: 14,
  },
});
