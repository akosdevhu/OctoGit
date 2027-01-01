import React, { useState } from 'react';
import { View, Text, StatusBar, Platform, StyleSheet } from 'react-native';
import { AppModal as Modal } from './glass/GlassLayer';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from './AppAlert';
import { Btn } from './ui/Btn';
import { NetImage } from './ui/NetImage';
import { RoundBtn } from './ui/RoundBtn';
import { T2, tr } from '../i18n/index';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { onColor, SH, themedStyles, W } from '../theme/theme';
import { ProfileListScreen } from '../screens/ProfileListScreen';
import { GhHost, useGo } from '../navigation/ghNav';
import { Wallpaper } from './Wallpaper';
import { GlassCard } from './glass/GlassCard';
import { BounceScroll } from './glass/BounceScroll';
import { ListBackdrop } from './glass/ListBackdrop';
import { GlassTop, glassRound, glassTopHeight, liquidHead, useBackdropName } from './glass/GlassTop';

// A menü négy külön kártyában jelenik meg: tartalom, TOTP Auth, alkalmazás, kilépés.
const MENU_GROUPS = [
  [
    { key: 'orgs', label: 'Szervezetek', icon: 'business-outline' },
    { key: 'gists', label: 'Gist-ek', icon: 'code-slash-outline' },
    { key: 'board', label: 'Üzenőfal', icon: 'megaphone-outline' },
    { key: 'wrapped', label: 'OctoWrapped', icon: 'sparkles-outline' },
  ],
  [{ key: 'authenticator', label: 'TOTP Auth', icon: 'key-outline', soon: true }],
  [
    { key: 'settings', label: 'Beállítások', icon: 'settings-outline' },
    { key: 'guide', label: 'User Guide', icon: 'help-circle-outline', color: 'green' },
    { key: 'about', label: 'Névjegy', icon: 'information-circle-outline', color: 'blue' },
    { key: 'backup', label: 'Biztonsági mentés', icon: 'shield-checkmark-outline', color: 'purple' },
    { key: 'update', label: 'Frissítés', icon: 'cloud-download-outline' },
  ],
  [{ key: 'logout', label: 'Kilépés', icon: 'log-out-outline', danger: true }],
];

function MyHead({ user }) {
  const go = useGo();
  const openMe = go.user(user.login);
  return (
    <View style={styles.head}>
      <Btn style={styles.avatar} onPress={openMe}>
        {user.avatar ? (
          <NetImage uri={user.avatar} size={96} style={styles.avatarImg} />
        ) : (
          <Text style={styles.avatarText}>{String(user.name || user.login || '?')[0].toUpperCase()}</Text>
        )}
      </Btn>
      <Text style={styles.name} numberOfLines={1} onPress={openMe}>{user.name}</Text>
      <Text style={styles.login} numberOfLines={1} onPress={openMe}>@{user.login}</Text>
    </View>
  );
}

export function ProfileModal({ visible, onClose, onLogout, onMenu, user, updateAvail, boardNew, children }) {
  const [statList, setStatList] = useState(null); // 'repos' | 'followers' | 'following'
  const liquid = liquidHead();
  const backdrop = useBackdropName();
  const top = (Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 44) + 8;
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <GhHost>
      <View style={[styles.profileWrap, liquid && { paddingTop: 0 }]}>
        <Wallpaper />
        {!liquid && (
          <View style={styles.profileTop}>
            <RoundBtn icon="close" onPress={onClose} />
          </View>
        )}

        <ListBackdrop name={backdrop}>
        <BounceScroll contentContainerStyle={{ padding: 20, paddingBottom: 40, paddingTop: liquid ? glassTopHeight(top) : 20 }} showsVerticalScrollIndicator={false}>
          <MyHead user={user} />

          <GlassCard as={View} style={styles.statCard}>
            {[
              { n: String(user.repos), l: 'Repó', k: 'repos' },
              { n: String(user.followers), l: 'Követő', k: 'followers' },
              { n: String(user.following), l: 'Követett', k: 'following' },
            ].map((st, i) => (
              <React.Fragment key={st.k}>
                {i > 0 && <View style={styles.statDivider} />}
                <Btn style={styles.statCell} activeOpacity={0.6} onPress={() => setStatList(st.k)}>
                  <Text style={styles.statNum}>{st.n}</Text>
                  <Text style={styles.statLabel}>{tr(st.l)}</Text>
                </Btn>
              </React.Fragment>
            ))}
          </GlassCard>

          {MENU_GROUPS.map((group, gi) => (
            <GlassCard as={View} key={gi} style={styles.menuGroup}>
              {group.map((m, i) => {
                const tint = m.danger ? '#ef4444' : m.color ? C[m.color] : ic(m.icon);
                const showNew = (m.key === 'update' && !!updateAvail) || (m.key === 'board' && !!boardNew);
                return (
                  <View key={m.key}>
                    {i > 0 && <View style={styles.sep} />}
                    {m.soon ? (
                      // Még nem elérhető: sima View, így nem lehet rákoppintani.
                      <View style={styles.menuRow} accessibilityState={{ disabled: true }}>
                        <View style={[styles.iconBox, styles.dim]}>
                          <Ionicons name={m.icon} size={19} color={C.muted} />
                        </View>
                        <Text style={[styles.menuLabel, { color: C.muted }]} numberOfLines={1}>{m.label}</Text>
                        <View style={[styles.soonBadge, { backgroundColor: C.accent }]}>
                          <Text style={[styles.soonText, { color: onColor(C.accent) }]}>{T2('HAMAROSAN', 'SOON')}</Text>
                        </View>
                      </View>
                    ) : (
                    <Btn
                      style={styles.menuRow}
                      activeOpacity={0.6}
                      onPress={() => {
                        if (m.key === 'logout') {
                          appAlert(tr('Kilépsz?'), tr('Újra be kell majd jelentkezned a GitHub-fiókoddal.'), [
                            { text: tr('Mégse'), style: 'cancel' },
                            {
                              text: tr('Kilépés'),
                              style: 'destructive',
                              onPress: () => {
                                onClose();
                                onLogout();
                              },
                            },
                          ]);
                        } else {
                          onMenu(m.key);
                        }
                      }}
                    >
                      <View style={styles.iconBox}>
                        <Ionicons name={m.icon} size={19} color={tint} />
                      </View>
                      <Text style={[styles.menuLabel, m.danger && { color: tint }]}>{tr(m.label)}</Text>
                      {showNew && (
                        <View style={styles.newBadge}>
                          <Text style={styles.newBadgeText}>{tr('Új')}</Text>
                        </View>
                      )}
                      {!m.danger && <Ionicons name="chevron-forward" size={18} color={C.muted} />}
                    </Btn>
                    )}
                  </View>
                );
              })}
            </GlassCard>
          ))}
        </BounceScroll>
        </ListBackdrop>
        {liquid && <GlassTop source={backdrop} top={top} right={<RoundBtn icon="close" onPress={onClose} style={glassRound} glass />} />}
        {children}
        {!!statList && <ProfileListScreen kind={statList} user={user} own onClose={() => setStatList(null)} />}
      </View>
      </GhHost>
    </Modal>
  );
}

const AV = 96;

const styles = themedStyles(() => ({
  profileWrap: {
    flex: 1,
    backgroundColor: C.bg,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 44,
  },
  profileTop: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 8 },
  head: { alignItems: 'center', marginTop: 2, marginBottom: 22 },
  avatar: { width: AV, height: AV, borderRadius: AV / 2, backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImg: { width: AV, height: AV },
  avatarText: { color: C.text, fontSize: 40, fontWeight: W('800') },
  name: { color: C.text, fontSize: 22, fontWeight: W('800'), marginTop: 12, maxWidth: '90%' },
  login: { color: C.muted, fontSize: 14, marginTop: 2, maxWidth: '90%' },
  // A három statisztika egyetlen kártyában, függőleges elválasztókkal.
  statCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: SH.group,
    overflow: 'hidden',
    marginBottom: 16,
  },
  statCell: { flex: 1, paddingVertical: 15, alignItems: 'center' },
  statDivider: { width: StyleSheet.hairlineWidth, backgroundColor: C.grayHi, marginVertical: 12 },
  statNum: { color: C.text, fontSize: 20, fontWeight: W('800') },
  statLabel: { color: C.muted, fontSize: 12, marginTop: 2 },
  menuGroup: { backgroundColor: C.card, borderRadius: SH.group, borderWidth: 1, borderColor: C.gray, overflow: 'hidden', marginBottom: 16 },
  // Az elválasztó a címke előtt indul, az ikon alatt nincs vonal.
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.grayHi, marginLeft: 14 + 26 + 12 },
  menuRow: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: 14, paddingVertical: 9, gap: 12 },
  iconBox: { width: 26, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, color: C.text, fontSize: 15.5, fontWeight: W('600') },
  // Ugyanaz a forma, mint a kiadásoknál a „Legújabb” / „Előzetes” jelzőé, pirosban.
  newBadge: { borderWidth: 1, borderColor: '#ef4444', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 1 },
  newBadgeText: { color: '#ef4444', fontSize: 11, fontWeight: '700' },
  dim: { opacity: 0.6 },
  soonBadge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  soonText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
}));
