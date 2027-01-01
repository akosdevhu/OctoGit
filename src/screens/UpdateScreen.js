import React, { useState } from 'react';
import { View, Text, ActivityIndicator, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OCTOGIT_LOGO } from '../assets';
import { appAlert } from '../components/AppAlert';
import { SetGroup, SetShell } from '../components/SettingsParts';
import { GlassSheen } from '../components/glass/GlassSheen';
import { Btn } from '../components/ui/Btn';
import { CUR_LANG, T2, useLang } from '../i18n/index';
import { changelogLines, updLabel } from '../services/updates';
import { sharedStyles } from '../styles/shared';
import { C, SQ } from '../theme/colors';
import { appVersion, OTA_ENABLED } from '../utils/appInfo';
import { fmtDate } from '../utils/format';
import { themedStyles } from '../theme/theme';
import { GlassCard } from '../components/glass/GlassCard';

export function UpdateScreen({ visible, onClose, update, checking, checkedAt, onCheck, onInstall, onOpenRelease }) {
  useLang();
  const [busy, setBusy] = useState(false);
  const cur = appVersion();
  const isOta = !!update && update.kind === 'ota';
  const lines = isOta ? changelogLines(CUR_LANG === 'en' && update.changelogEn ? update.changelogEn : update.changelogHu) : [];
  const date = isOta ? fmtDate(update.createdAt) : '';
  const newLabel = updLabel(update);

  const install = async () => {
    if (busy || !isOta) return;
    setBusy(true);
    try {
      await onInstall();
      if (update.test) {
        appAlert(T2('Teszt', 'Test'), T2('Éles buildben itt újraindulna az app az új verzióval.', 'In a real build the app would restart with the new version here.'));
        onClose();
      }
    } catch (e) {
      appAlert(
        T2('Nem sikerült telepíteni', 'Could not install'),
        (e && e.message) || T2('Ellenőrizd a kapcsolatot, és próbáld újra.', 'Check your connection and try again.')
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SetShell
      page visible={visible} title={T2('Frissítés', 'Update')} onClose={onClose} grow>
      {update ? (
        <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 24 }}>
          <View style={styles.updScreenIcon}>
            <Ionicons name="cloud-download-outline" size={40} color="#000" />
          </View>
          <Text style={sharedStyles.profileName}>{T2('Új frissítés érhető el', 'A new update is available')}</Text>
          <Text style={[sharedStyles.profileLogin, { textAlign: 'center', paddingHorizontal: 32 }]}>
            {isOta
              ? T2('Az új verzió letöltődik, majd az app újraindul.', 'The new version downloads, then the app restarts.')
              : T2('Új kiadás készült az OctoGitből.', 'A new OctoGit release is out.')}
          </Text>
        </View>
      ) : (
        <View style={styles.updUpToDate}>
          <View style={styles.updLogoWrap}>
            <Image source={OCTOGIT_LOGO} style={{ width: 96, height: 96 }} resizeMode="contain" />
            <View style={styles.updCheckBadge}>
              <Ionicons name="checkmark" size={20} color="#fff" />
            </View>
          </View>
          <Text style={styles.updUpTitle}>{T2('Naprakész vagy', "You're up to date")}</Text>
          <Text style={[sharedStyles.profileLogin, { textAlign: 'center', paddingHorizontal: 40, marginTop: 6, lineHeight: 20 }]}>
            {T2('Az OctoGit legújabb verzióját használod. Minden újdonság már rajtad van.', 'You are using the latest version of OctoGit. Everything new is already on your phone.')}
          </Text>
          <GlassCard as={View} style={styles.updVerPill}>
            <Text style={styles.updVerPillText}>{cur ? `v${cur}` : 'OctoGit'}</Text>
          </GlassCard>
          {OTA_ENABLED && !!checkedAt && (
            <Text style={styles.updCheckedAt}>
              {T2('Utoljára ellenőrizve', 'Last checked')}
              {` ${String(checkedAt.getHours()).padStart(2, '0')}:${String(checkedAt.getMinutes()).padStart(2, '0')}`}
            </Text>
          )}
          {!OTA_ENABLED && (
            <Text style={styles.updCheckedAt}>
              {T2('Az OTA frissítések csak a telepített (éles) buildben működnek.', 'OTA updates only work in an installed (release) build.')}
            </Text>
          )}
        </View>
      )}

      {!!update && (
      <SetGroup title={T2('Verzió', 'Version')}>
        <View style={sharedStyles.setRow}>
          <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Jelenlegi verzió', 'Current version')}</Text>
          <Text style={{ color: C.muted, fontSize: 15 }}>{cur ? `v${cur}` : '–'}</Text>
        </View>
        {!!update && (
          <View style={sharedStyles.setRow}>
            <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Új verzió', 'New version')}</Text>
            <Text style={{ color: C.green, fontSize: 15, fontWeight: '700' }}>{newLabel || '–'}</Text>
          </View>
        )}
        {!!date && (
          <View style={sharedStyles.setRow}>
            <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Kiadva', 'Released')}</Text>
            <Text style={{ color: C.muted, fontSize: 15 }}>{date}</Text>
          </View>
        )}
        {isOta && !!update.id && (
          <View style={sharedStyles.setRow}>
            <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Azonosító', 'Update ID')}</Text>
            <Text style={{ color: C.muted, fontSize: 15 }}>{String(update.id).slice(0, 8)}</Text>
          </View>
        )}
      </SetGroup>
      )}

      {isOta && (
        <View style={sharedStyles.setGroupWrap}>
          <Text style={sharedStyles.setGroupTitle}>{T2('Változások', "What's new")}</Text>
          <GlassCard as={View} style={[sharedStyles.setGroup, { paddingHorizontal: 14, paddingVertical: 12 }]}>
            {lines.length > 0 ? (
              lines.map((l, i) => (
                <View key={i} style={styles.updLine}>
                  <View style={styles.updDot} />
                  <Text style={styles.updLineText}>{l}</Text>
                </View>
              ))
            ) : (
              <Text style={{ color: C.muted, fontSize: 14 }}>
                {T2('Ehhez a frissítéshez nincs megadva változásnapló.', 'No changelog was provided for this update.')}
              </Text>
            )}
          </GlassCard>
        </View>
      )}

      <View style={{ flex: 1 }} />
      <View style={{ paddingHorizontal: 16 }}>
        {isOta ? (
          <>
            <Btn style={[sharedStyles.primaryBtn, styles.updInstallBtn, styles.updBlueBtn, busy && { opacity: 0.6 }]} onPress={install} activeOpacity={0.85}>
              {busy && <ActivityIndicator color="#fff" style={{ marginRight: 10 }} />}
              <Text style={[sharedStyles.primaryBtnText, { color: '#fff' }]}>{busy ? T2('Letöltés…', 'Downloading…') : T2('Telepítés', 'Install')}</Text>
              <GlassSheen r={SQ} part="card" />
            </Btn>
            <Text style={[sharedStyles.setFooter, { textAlign: 'center', paddingTop: 10 }]}>
              {T2('A telepítés után az app újraindul.', 'The app restarts after installing.')}
            </Text>
            {!busy && (
              <Btn style={{ alignItems: 'center', padding: 14 }} onPress={onClose} activeOpacity={0.6}>
                <Text style={{ color: C.muted, fontSize: 15, fontWeight: '600' }}>{T2('Később', 'Later')}</Text>
              </Btn>
            )}
          </>
        ) : update ? (
          <Btn style={[sharedStyles.primaryBtn, styles.updInstallBtn]} onPress={onOpenRelease} activeOpacity={0.85}>
            <Text style={sharedStyles.primaryBtnText}>{T2('Megnyitás GitHubon', 'Open on GitHub')}</Text>
          </Btn>
        ) : OTA_ENABLED ? (
          <Btn style={[sharedStyles.primaryBtn, styles.updInstallBtn, checking && { opacity: 0.6 }]} onPress={checking ? undefined : onCheck} activeOpacity={0.85}>
            {checking && <ActivityIndicator color={C.text} style={{ marginRight: 10 }} />}
            <Text style={sharedStyles.primaryBtnText}>{checking ? T2('Keresés…', 'Checking…') : T2('Frissítések keresése', 'Check for updates')}</Text>
          </Btn>
        ) : null}
      </View>
    </SetShell>
  );
}

const styles = themedStyles(() => ({
  updScreenIcon: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  updLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 4 },
  updDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green, marginTop: 8 },
  updLineText: { flex: 1, color: C.text, fontSize: 15, lineHeight: 21 },
  updInstallBtn: { marginTop: 0, flexDirection: 'row', justifyContent: 'center' },
  updBlueBtn: { backgroundColor: '#0a84ff' },
  updUpToDate: { alignItems: 'center', marginTop: 28, marginBottom: 30, paddingHorizontal: 16 },
  updLogoWrap: { width: 112, height: 112, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  updCheckBadge: {
    position: 'absolute',
    right: 2,
    bottom: 4,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#22c55e',
    borderWidth: 3,
    borderColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updUpTitle: { color: C.text, fontSize: 24, fontWeight: '800' },
  updVerPill: { marginTop: 18, paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999, backgroundColor: C.card, borderWidth: 1, borderColor: C.gray },
  updVerPillText: { color: C.soft, fontSize: 14, fontWeight: '700' },
  updCheckedAt: { color: C.muted, fontSize: 12.5, marginTop: 12, textAlign: 'center' },
}));
