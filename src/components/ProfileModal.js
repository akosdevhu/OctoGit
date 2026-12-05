import React from 'react';
import { View, Text, ScrollView, StyleSheet, StatusBar, Platform, Modal, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from './AppAlert';
import { Btn } from './ui/Btn';
import { RoundBtn } from './ui/RoundBtn';
import { tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';

const ACCOUNT_MENU = [
  { key: 'starred', label: 'Csillagozott repók', icon: 'star-outline' },
  { key: 'orgs', label: 'Szervezetek', icon: 'business-outline' },
  { key: 'gists', label: 'Gist-ek', icon: 'code-slash-outline' },
  { key: 'board', label: 'Üzenőfal', icon: 'megaphone-outline' },
  { key: 'settings', label: 'Beállítások', icon: 'settings-outline' },
  { key: 'about', label: 'Névjegy', icon: 'information-circle-outline' },
  { key: 'update', label: 'Frissítés', icon: 'cloud-download-outline' },
  { key: 'logout', label: 'Kilépés', icon: 'log-out-outline' },
];

export function ProfileModal({ visible, onClose, onLogout, onMenu, user, updateAvail, boardNew, children }) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.profileWrap}>
        <View style={styles.profileTop}>
          <RoundBtn icon="close" onPress={onClose} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <View style={sharedStyles.profileHead}>
            <View style={sharedStyles.bigAvatar}>
              {user.avatar ? (
                <Image source={{ uri: user.avatar }} style={sharedStyles.bigAvatarImg} />
              ) : (
                <Text style={sharedStyles.bigAvatarText}>{user.name[0].toUpperCase()}</Text>
              )}
            </View>
            <Text style={sharedStyles.profileName}>{user.name}</Text>
            <Text style={sharedStyles.profileLogin}>@{user.login}</Text>
          </View>

          <View style={sharedStyles.statBoxes}>
            {[
              { n: String(user.repos), l: 'Repó' },
              { n: String(user.followers), l: 'Követő' },
              { n: String(user.following), l: 'Követett' },
            ].map((s) => (
              <View key={s.l} style={sharedStyles.statBox}>
                <Text style={sharedStyles.statNum}>{s.n}</Text>
                <Text style={sharedStyles.statLabel}>{tr(s.l)}</Text>
              </View>
            ))}
          </View>

          <View style={styles.menuGroup}>
            {ACCOUNT_MENU.map((m, i) => (
              <View key={m.key}>
                {i > 0 && <View style={sharedStyles.setSep} />}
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
                  <Ionicons name={m.icon} size={20} color={ic(m.icon)} />
                  <Text style={styles.menuLabel}>{tr(m.label)}</Text>
                  {m.key === 'update' && !!updateAvail && <View style={styles.menuDot} />}
                  {m.key === 'board' && !!boardNew && <View style={styles.menuDot} />}
                  <Ionicons name="chevron-forward" size={18} color={C.muted} />
                </Btn>
              </View>
            ))}
          </View>
        </ScrollView>
        {children}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  profileWrap: {
    flex: 1,
    backgroundColor: C.bg,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 44,
  },
  profileTop: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 8 },
  menuGroup: { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.gray, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
  menuLabel: { flex: 1, color: C.text, fontSize: 15 },
  menuDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#ef4444' },
});
