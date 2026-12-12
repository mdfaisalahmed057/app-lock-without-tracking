import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

interface PinGateScreenProps {
  mode: 'setup' | 'unlock';
  expectedLength?: number;
  title?: string;
  subtitle?: string;
  onVerifyPin?: (pin: string) => Promise<boolean>;
  onSavePin?: (pin: string) => Promise<void>;
  onCancel?: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', '⌫'];

export function PinGateScreen({
  mode,
  expectedLength = 4,
  title,
  subtitle,
  onVerifyPin,
  onSavePin,
  onCancel,
}: PinGateScreenProps) {
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const targetLength = mode === 'setup' ? 4 : Math.max(4, expectedLength);

  const heading =
    title ??
    (mode === 'setup'
      ? firstPin === null
        ? 'Create Master PIN'
        : 'Confirm Master PIN'
      : 'Enter PIN');

  const subheading =
    subtitle ??
    (mode === 'setup'
      ? firstPin === null
        ? 'Choose a 4-digit PIN to protect your apps.'
        : 'Re-enter your 4-digit PIN to confirm.'
      : 'Unlock Lock Kar Be to manage protected apps.');

  const handleDigit = async (digit: string) => {
    if (busy) return;
    setError('');

    if (digit === 'Clear') {
      setPin('');
      return;
    }
    if (digit === '⌫') {
      setPin(prev => prev.slice(0, -1));
      return;
    }

    const next = pin + digit;
    if (next.length > targetLength) return;
    setPin(next);

    if (next.length === targetLength) {
      if (mode === 'setup') {
        if (firstPin === null) {
          setFirstPin(next);
          setPin('');
        } else if (firstPin !== next) {
          setError('PINs did not match. Try again.');
          setFirstPin(null);
          setPin('');
        } else if (onSavePin) {
          setBusy(true);
          try {
            await onSavePin(next);
          } finally {
            setBusy(false);
          }
        }
      } else if (onVerifyPin) {
        setBusy(true);
        try {
          const ok = await onVerifyPin(next);
          if (!ok) {
            setError('Incorrect PIN');
            setPin('');
          }
        } finally {
          setBusy(false);
        }
      }
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.lockIconWrap}>
        <View style={styles.lockShackle} />
        <View style={styles.lockBody}>
          <View style={styles.lockKeyhole} />
        </View>
      </View>

      <Text style={styles.title}>{heading}</Text>
      <Text style={styles.subtitle}>{subheading}</Text>

      <View style={styles.dotsRow}>
        {Array.from({ length: targetLength }).map((_, idx) => {
          const filled = idx < pin.length;
          return (
            <View
              key={idx}
              style={[styles.dot, filled ? styles.dotFilled : styles.dotEmpty]}
            />
          );
        })}
      </View>

      <Text style={styles.errorText}>{error}</Text>

      <View style={styles.keypad}>
        {KEYS.map(key => {
          const isUtility = key === 'Clear' || key === '⌫';
          return (
            <TouchableOpacity
              key={key}
              style={[styles.keyBtn, isUtility && styles.keyBtnUtility]}
              onPress={() => handleDigit(key)}
              activeOpacity={0.65}>
              <Text
                style={[styles.keyLabel, isUtility && styles.keyLabelUtility]}>
                {key}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {onCancel && (
        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={onCancel}
          activeOpacity={0.75}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  lockIconWrap: {
    alignItems: 'center',
    marginBottom: 20,
  },
  lockShackle: {
    width: 16,
    height: 12,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: '#FFFFFF',
    marginBottom: -1,
  },
  lockBody: {
    width: 26,
    height: 20,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockKeyhole: {
    width: 4,
    height: 7,
    borderRadius: 2,
    backgroundColor: '#000000',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    color: '#71717A',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 20,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 18,
    marginBottom: 14,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
  },
  dotEmpty: {
    borderColor: '#3F3F46',
    backgroundColor: 'transparent',
  },
  dotFilled: {
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  errorText: {
    color: '#F87171',
    fontSize: 13,
    minHeight: 20,
    marginBottom: 18,
    fontWeight: '500',
  },
  keypad: {
    width: 272,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
  },
  keyBtn: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyBtnUtility: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  keyLabel: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '500',
  },
  keyLabelUtility: {
    color: '#A1A1AA',
    fontSize: 15,
    fontWeight: '500',
  },
  cancelBtn: {
    marginTop: 22,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  cancelText: {
    color: '#A1A1AA',
    fontSize: 15,
    fontWeight: '600',
  },
});
