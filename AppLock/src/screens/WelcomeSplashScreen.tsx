import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

interface WelcomeSplashScreenProps {
  onGetStarted: () => void;
}

interface OrbitApp {
  name: string;
  bg: string;
  fg: string;
  mark: string;
  border?: string;
}

const ORBIT_APPS: OrbitApp[] = [
  { name: 'Instagram', bg: '#DD2A7B', fg: '#FFFFFF', mark: 'IG' },
  { name: 'WhatsApp', bg: '#25D366', fg: '#FFFFFF', mark: 'WA' },
  { name: 'Facebook', bg: '#1877F2', fg: '#FFFFFF', mark: 'f' },
  { name: 'Snapchat', bg: '#FFFC00', fg: '#000000', mark: 'SC' },
  { name: 'TikTok', bg: '#0B0B0F', fg: '#25F4EE', mark: '♪', border: '#FE2C55' },
  { name: 'YouTube', bg: '#FF0000', fg: '#FFFFFF', mark: '▶' },
  { name: 'Telegram', bg: '#229ED9', fg: '#FFFFFF', mark: '✈' },
  { name: 'Gmail', bg: '#FFFFFF', fg: '#EA4335', mark: 'M' },
];

const ORBIT_SIZE = 280;
const ORBIT_RADIUS = 112;

export function WelcomeSplashScreen({ onGetStarted }: WelcomeSplashScreenProps) {
  const orbitAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const orbitLoop = Animated.loop(
      Animated.timing(orbitAnim, {
        toValue: 1,
        duration: 12000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    orbitLoop.start();
    pulseLoop.start();

    return () => {
      orbitLoop.stop();
      pulseLoop.stop();
    };
  }, [fadeAnim, orbitAnim, pulseAnim]);

  const clockwiseSpin = orbitAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const counterSpin = orbitAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '-360deg'],
  });

  const glowScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.14],
  });

  const glowOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.7],
  });

  return (
    <View style={styles.container}>
      {/* Subtle bottom-left and bottom-right blue atmospheric fade */}
      <View style={styles.smokeBottomLeft} pointerEvents="none" />
      <View style={styles.smokeBottomRight} pointerEvents="none" />

      <Animated.View style={[styles.centerStage, { opacity: fadeAnim }]}>
        <View style={styles.orbitStage}>
          {/* Rotating orbital ring + energy spokes + 8 upright app icons */}
          <Animated.View
            style={[
              styles.orbitLayer,
              { transform: [{ rotate: clockwiseSpin }] },
            ]}>
            {ORBIT_APPS.map((app, index) => {
              const angleRad = (-Math.PI / 2) + (index * Math.PI * 2) / 8;
              const angleDeg = (-90 + index * 45) + 'deg';
              const cx = ORBIT_SIZE / 2 + Math.cos(angleRad) * ORBIT_RADIUS;
              const cy = ORBIT_SIZE / 2 + Math.sin(angleRad) * ORBIT_RADIUS;

              return (
                <React.Fragment key={app.name}>
                  {/* Thin glowing blue energy connector from center */}
                  <View
                    style={[
                      styles.energySpoke,
                      {
                        transform: [
                          { rotate: angleDeg },
                          { translateX: ORBIT_RADIUS / 2 },
                        ],
                      },
                    ]}
                  />

                  {/* Upright brand icon */}
                  <Animated.View
                    style={[
                      styles.nodeWrap,
                      {
                        left: cx - 22,
                        top: cy - 22,
                        transform: [{ rotate: counterSpin }],
                      },
                    ]}>
                    <View
                      style={[
                        styles.appBadge,
                        {
                          backgroundColor: app.bg,
                          borderColor: app.border ?? 'rgba(57, 198, 255, 0.35)',
                        },
                      ]}>
                      <Text style={[styles.appMark, { color: app.fg }]}>
                        {app.mark}
                      </Text>
                    </View>
                  </Animated.View>
                </React.Fragment>
              );
            })}
          </Animated.View>

          {/* Stationary central AppLock icon with breathing blue aura */}
          <Animated.View
            style={[
              styles.centerAura,
              {
                opacity: glowOpacity,
                transform: [{ scale: glowScale }],
              },
            ]}
          />
          <View style={styles.centerLockRing}>
            <View style={styles.lockShackle} />
            <View style={styles.lockBody}>
              <View style={styles.lockKeyhole} />
            </View>
          </View>
        </View>

        <Text style={styles.title}>AppLock</Text>
        <Text style={styles.subtitle}>
          One lock protecting all your apps.{'\n'}
          100% offline with zero tracking.
        </Text>
      </Animated.View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.ctaBtn}
          onPress={onGetStarted}
          activeOpacity={0.85}>
          <Text style={styles.ctaText}>Get Started</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    paddingHorizontal: 24,
    paddingBottom: 32,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  smokeBottomLeft: {
    position: 'absolute',
    left: -90,
    bottom: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(22, 119, 255, 0.14)',
  },
  smokeBottomRight: {
    position: 'absolute',
    right: -90,
    bottom: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(57, 198, 255, 0.11)',
  },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitStage: {
    width: ORBIT_SIZE,
    height: ORBIT_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 26,
  },
  orbitLayer: {
    position: 'absolute',
    width: ORBIT_SIZE,
    height: ORBIT_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  energySpoke: {
    position: 'absolute',
    width: ORBIT_RADIUS,
    height: 1.5,
    backgroundColor: 'rgba(22, 119, 255, 0.55)',
  },
  nodeWrap: {
    position: 'absolute',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appMark: {
    fontSize: 15,
    fontWeight: '800',
  },
  centerAura: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: 'rgba(22, 119, 255, 0.25)',
  },
  centerLockRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#060B18',
    borderWidth: 1.5,
    borderColor: '#39C6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockShackle: {
    width: 20,
    height: 14,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderWidth: 2.5,
    borderBottomWidth: 0,
    borderColor: '#FFFFFF',
    marginBottom: -1,
  },
  lockBody: {
    width: 30,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockKeyhole: {
    width: 4,
    height: 7,
    borderRadius: 2,
    backgroundColor: '#073B9A',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.6,
    marginBottom: 8,
  },
  subtitle: {
    color: '#A1A1AA',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  footer: {
    width: '100%',
  },
  ctaBtn: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  ctaText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: '700',
  },
});
