import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AppLockBridge,
  InstalledApp,
  LOCK_THEMES,
  LockThemeId,
  PermissionStatus,
} from '../native/AppLockBridge';
import { AppConfigModal } from '../components/AppConfigModal';

interface AppsScreenProps {
  apps: InstalledApp[];
  loading: boolean;
  masterEnabled: boolean;
  permStatus: PermissionStatus;
  onToggleMaster: (enabled: boolean) => Promise<void>;
  onRefresh: () => Promise<void>;
  onToggleLock: (app: InstalledApp, nextLocked: boolean) => Promise<void>;
  onSaveConfig: (
    packageName: string,
    enabled: boolean,
    customPin: string | null,
    clearCustomPin: boolean,
    theme: LockThemeId,
  ) => Promise<void>;
}

export function AppsScreen({
  apps,
  loading,
  masterEnabled,
  permStatus,
  onToggleMaster,
  onRefresh,
  onToggleLock,
  onSaveConfig,
}: AppsScreenProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'locked'>('all');
  const [selectedApp, setSelectedApp] = useState<InstalledApp | null>(null);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return apps.filter(app => {
      if (filter === 'locked' && !app.locked) return false;
      if (!q) return true;
      return (
        app.appName.toLowerCase().includes(q) ||
        app.packageName.toLowerCase().includes(q)
      );
    });
  }, [apps, query, filter]);

  const lockedCount = useMemo(
    () => apps.filter(app => app.locked).length,
    [apps],
  );

  const themeLabel = (themeId: LockThemeId) =>
    LOCK_THEMES.find(t => t.id === themeId)?.label ?? 'Default Dark';

  const missingPermissions =
    !permStatus.usageAccessGranted || !permStatus.overlayEnabled;

  return (
    <View style={styles.container}>
      <View style={styles.controlsWrap}>
        {missingPermissions && (
          <View style={styles.permAlert}>
            <Text style={styles.permAlertTitle}>
              Permissions needed for locking
            </Text>
            <Text style={styles.permAlertSub}>
              Turn on both permissions below so Lock Kar Be can lock apps when they
              open.
            </Text>
            <View style={styles.permBtnRow}>
              {!permStatus.usageAccessGranted && (
                <TouchableOpacity
                  style={styles.permBtn}
                  onPress={() => AppLockBridge.openUsageAccessSettings()}
                  activeOpacity={0.85}>
                  <Text style={styles.permBtnText}>Allow Usage Access</Text>
                </TouchableOpacity>
              )}
              {!permStatus.overlayEnabled && (
                <TouchableOpacity
                  style={styles.permBtn}
                  onPress={() => AppLockBridge.openOverlaySettings()}
                  activeOpacity={0.85}>
                  <Text style={styles.permBtnText}>Allow Overlay</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        <TouchableOpacity
          style={[styles.masterBar, !masterEnabled && styles.masterBarPaused]}
          onPress={() => onToggleMaster(!masterEnabled)}
          activeOpacity={0.8}>
          <View style={styles.masterTextWrap}>
            <Text style={styles.masterTitle}>
              {masterEnabled ? 'Lock Kar Be is On' : 'Lock Kar Be is Paused'}
            </Text>
            <Text style={styles.masterSub}>
              {masterEnabled
                ? 'Tap to pause locking for all apps'
                : 'Tap to turn locking back on'}
            </Text>
          </View>
          <Switch
            value={masterEnabled}
            onValueChange={onToggleMaster}
            trackColor={{ false: '#27272A', true: '#FFFFFF' }}
            thumbColor={masterEnabled ? '#000000' : '#A1A1AA'}
          />
        </TouchableOpacity>

        <View style={styles.searchWrap}>
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Search installed apps"
            placeholderTextColor="#52525B"
          />
          {query.length > 0 && (
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => setQuery('')}>
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.chip, filter === 'all' && styles.chipActive]}
            onPress={() => setFilter('all')}
            activeOpacity={0.75}>
            <Text
              style={[
                styles.chipText,
                filter === 'all' && styles.chipTextActive,
              ]}>
              All ({apps.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, filter === 'locked' && styles.chipActive]}
            onPress={() => setFilter('locked')}
            activeOpacity={0.75}>
            <Text
              style={[
                styles.chipText,
                filter === 'locked' && styles.chipTextActive,
              ]}>
              Locked ({lockedCount})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading && apps.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.emptyText}>Loading apps...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredApps}
          keyExtractor={item => item.packageName}
          refreshing={loading}
          onRefresh={onRefresh}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>No matching apps found.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, item.locked && styles.cardLocked]}
              onPress={() => setSelectedApp(item)}
              activeOpacity={0.7}>
              {item.icon ? (
                <Image
                  source={{ uri: `data:image/png;base64,${item.icon}` }}
                  style={styles.icon}
                />
              ) : (
                <View style={styles.iconPlaceholder} />
              )}

              <View style={styles.info}>
                <Text style={styles.appName} numberOfLines={1}>
                  {item.appName}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {item.locked
                    ? `${themeLabel(item.theme)}${
                        item.hasCustomPin ? ' · Custom PIN' : ''
                      }`
                    : 'Tap to customize'}
                </Text>
              </View>

              <Switch
                value={item.locked}
                onValueChange={val => onToggleLock(item, val)}
                trackColor={{ false: '#27272A', true: '#FFFFFF' }}
                thumbColor={item.locked ? '#000000' : '#A1A1AA'}
              />
            </TouchableOpacity>
          )}
        />
      )}

      <AppConfigModal
        app={selectedApp}
        visible={selectedApp !== null}
        onClose={() => setSelectedApp(null)}
        onSave={onSaveConfig}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  controlsWrap: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  permAlert: {
    backgroundColor: '#121212',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    marginBottom: 12,
  },
  permAlertTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  permAlertSub: {
    color: '#A1A1AA',
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
  },
  permBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  permBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  permBtnText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '700',
  },
  masterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#121212',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#262626',
    marginBottom: 12,
  },
  masterBarPaused: {
    backgroundColor: '#0A0A0A',
    borderColor: '#3F3F46',
  },
  masterTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  masterTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  masterSub: {
    color: '#71717A',
    fontSize: 12,
    marginTop: 2,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121212',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#262626',
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  clearBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  clearText: {
    color: '#A1A1AA',
    fontSize: 13,
    fontWeight: '500',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: '#262626',
  },
  chipActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  chipText: {
    color: '#A1A1AA',
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#000000',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D0D0D',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1F1F1F',
  },
  cardLocked: {
    backgroundColor: '#141414',
    borderColor: '#333333',
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 10,
    marginRight: 12,
  },
  iconPlaceholder: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#262626',
    marginRight: 12,
  },
  info: {
    flex: 1,
    paddingRight: 12,
  },
  appName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  meta: {
    color: '#71717A',
    fontSize: 12,
    marginTop: 2,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyText: {
    color: '#71717A',
    fontSize: 14,
    marginTop: 12,
  },
});
