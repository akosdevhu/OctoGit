import React, { useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from '../components/AppAlert';
import { SetShell } from '../components/SettingsParts';
import { Btn } from '../components/ui/Btn';
import { T2, useLang } from '../i18n/index';
import { applyBackup, backupAvailable, exportBackup, pickBackup, reloadApp } from '../storage/backup';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { themedStyles } from '../theme/theme';

export function BackupScreen({ visible, onClose }) {
  useLang();
  const [busy, setBusy] = useState(null); // 'save' | 'restore'
  const ok = backupAvailable();

  const save = async () => {
    if (busy) return;
    setBusy('save');
    try {
      const r = await exportBackup();
      if (r.ok) {
        appAlert(T2('Mentés kész', 'Backup saved'), r.name);
      }
    } catch (e) {
      appAlert(T2('Nem sikerült menteni', 'Could not save'), T2('Próbáld újra.', 'Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    if (busy) return;
    setBusy('restore');
    let picked = null;
    try {
      picked = await pickBackup();
    } catch (e) {
      const m = e && e.message;
      appAlert(
        T2('Nem sikerült beolvasni', 'Could not read the file'),
        m === 'nopicker'
          ? T2('A fájlválasztóhoz telepítsd az expo-document-picker csomagot.', 'Install the expo-document-picker package to choose files.')
          : m === 'newer'
          ? T2('Ez a mentés az app újabb verziójából származik. Frissítsd az appot.', 'This backup comes from a newer version of the app. Update the app first.')
          : T2('Ez nem OctoGit biztonsági mentés.', 'This is not an OctoGit backup file.')
      );
    }
    setBusy(null);
    if (!picked) return;
    const when = picked.createdAt ? new Date(picked.createdAt).toLocaleDateString() : '';
    appAlert(
      T2('Visszaállítod?', 'Restore this backup?'),
T2(
        `Felülírja a mostani adataidat${when ? ` (mentés: ${when})` : ''}.`,
        `This overwrites your current data${when ? ` (backup: ${when})` : ''}.`
      ),
      [
        { text: T2('Mégse', 'Cancel'), style: 'cancel' },
        {
          text: T2('Visszaállítás', 'Restore'),
          style: 'destructive',
          onPress: async () => {
            try {
              await applyBackup(picked);
              const reloaded = await reloadApp();
              if (!reloaded) {
                appAlert(
                  T2('Visszaállítva', 'Restored'),
                  T2('Indítsd újra az appot.', 'Restart the app.')
                );
              }
            } catch (e) {
              appAlert(T2('Nem sikerült visszaállítani', 'Could not restore'), T2('Próbáld újra.', 'Please try again.'));
            }
          },
        },
      ]
    );
  };

  return (
    <SetShell
      page visible={visible} title={T2('Biztonsági mentés', 'Backup')} onClose={onClose} grow>
      <View style={styles.head}>
        <View style={styles.icon}>
          <Ionicons name="shield-checkmark-outline" size={38} color="#000" />
        </View>
        <Text style={[sharedStyles.profileLogin, { textAlign: 'center', paddingHorizontal: 32, marginTop: 12 }]}>
          {T2('Az app saját adatainak mentése.', 'Back up the app’s own data.')}
        </Text>
      </View>

      <View style={{ flex: 1 }} />
      <View style={{ paddingHorizontal: 16 }}>
        {!ok && (
          <Text style={[sharedStyles.setFooter, { textAlign: 'center', paddingBottom: 10 }]}>
            {T2('A fájlkezelés itt nem érhető el.', 'File access is not available here.')}
          </Text>
        )}
        <Btn
          style={[sharedStyles.primaryBtn, styles.btn, (!ok || !!busy) && { opacity: 0.6 }]}
          onPress={ok ? save : undefined}
          activeOpacity={0.85}
        >
          {busy === 'save' && <ActivityIndicator color={C.text} style={{ marginRight: 10 }} />}
          <Text style={sharedStyles.primaryBtnText}>{T2('Mentés fájlba', 'Save to file')}</Text>
        </Btn>
        <Btn style={{ alignItems: 'center', padding: 14, opacity: ok && !busy ? 1 : 0.6 }} onPress={ok ? restore : undefined} activeOpacity={0.6}>
          {busy === 'restore' && <ActivityIndicator color={C.muted} style={{ marginBottom: 6 }} />}
          <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>{T2('Visszaállítás fájlból', 'Restore from file')}</Text>
        </Btn>
      </View>
    </SetShell>
  );
}

const styles = themedStyles(() => ({
  head: { alignItems: 'center', marginTop: 20, marginBottom: 22 },
  icon: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  btn: { marginTop: 0, flexDirection: 'row', justifyContent: 'center' },
}));
