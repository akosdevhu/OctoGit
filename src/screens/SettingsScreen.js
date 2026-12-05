import React from 'react';
import { View, Text, ScrollView, StyleSheet, StatusBar, Platform, Modal, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SetGroup } from '../components/SettingsParts';
import { Btn } from '../components/ui/Btn';
import { FluidSwitch } from '../components/ui/FluidSwitch';
import { SETTINGS_LINKS } from '../data/mock';
import { T2, tr, useLang } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { DepthContext, FluidContext } from '../theme/motion';
import { LinksPrefContext, openExternal } from '../utils/links';

export function SettingsScreen({ visible, onClose, user }) {
  useLang();
  const depth = React.useContext(DepthContext);
  const fluid = React.useContext(FluidContext);
  const links = React.useContext(LinksPrefContext);
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={sharedStyles.setScreen}>
        <View style={[sharedStyles.setTop, Platform.OS === 'android' && { paddingTop: (StatusBar.currentHeight || 24) + 8 }]}>
          <View style={sharedStyles.setTopBtn}>
            <Btn style={sharedStyles.roundBtn} onPress={onClose}>
              <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
            </Btn>
          </View>
          <Text style={sharedStyles.setTopTitle}>{T2('Beállítások', 'Settings')}</Text>
          <View style={sharedStyles.setTopBtn} />
        </View>

        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 48 }}>
          {!!user && (
            <View style={styles.setAccount}>
              {user.avatar ? (
                <Image source={{ uri: user.avatar }} style={styles.setAvatar} />
              ) : (
                <View style={[styles.setAvatar, { alignItems: 'center', justifyContent: 'center' }]}>
                  <Text style={styles.setAvatarText}>{((user.name || user.login || '?')[0] || '?').toUpperCase()}</Text>
                </View>
              )}
              <Text style={styles.setAccName} numberOfLines={1}>{user.name || user.login}</Text>
              {!!user.login && <Text style={styles.setAccLogin} numberOfLines={1}>@{user.login}</Text>}
            </View>
          )}

          <View style={{ flex: 1 }} />

          <SetGroup
            footer={T2(
              'Bekapcsolva a telefonon megnyomott github.com linkek az OctoGitben nyílnak meg. Kikapcsolva a böngészőben.',
              'When on, github.com links you tap on your phone open in OctoGit. When off, they open in your browser.'
            )}
          >
            <View style={sharedStyles.setRow}>
              <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('GitHub-linkek az appban', 'Open GitHub links in the app')}</Text>
              <FluidSwitch value={links.on} onValueChange={links.set} trackColor={{ false: C.grayHi, true: '#4ade80' }} thumbColor={C.text} />
            </View>
          </SetGroup>

          <SetGroup
            footer={T2(
              'Kikapcsolva a gombokon nincs árnyék és üvegfény, laposabb lesz a felület.',
              'When off, buttons have no shadow or glass sheen, for a flatter look.'
            )}
          >
            <View style={sharedStyles.setRow}>
              <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Mélységhatás', 'Depth effect')}</Text>
              <FluidSwitch value={depth.on} onValueChange={depth.set} trackColor={{ false: C.grayHi, true: '#4ade80' }} thumbColor={C.text} />
            </View>
          </SetGroup>

          <SetGroup
            footer={T2(
              'Kikapcsolva a kapcsolók, az alsó sáv és a kijelölők nem rugóznak és nem nyúlnak, csak simán váltanak. Gyengébb telefonon gyorsabb az app.',
              'When off, switches, the bottom bar and selectors do not bounce or stretch, they simply switch. The app runs faster on older phones.'
            )}
          >
            <View style={sharedStyles.setRow}>
              <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Vizes mozgás', 'Fluid motion')}</Text>
              <FluidSwitch value={fluid.on} onValueChange={fluid.set} trackColor={{ false: C.grayHi, true: '#4ade80' }} thumbColor={C.text} />
            </View>
          </SetGroup>

          <SetGroup>
            {SETTINGS_LINKS.map((l) => (
              <Btn key={l.id} style={sharedStyles.setRow} activeOpacity={0.6} onPress={() => openExternal(l.url)}>
                <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{tr(l.title)}</Text>
                <Ionicons name="open-outline" size={18} color={C.muted} />
              </Btn>
            ))}
          </SetGroup>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  setAccount: { alignItems: 'center', paddingTop: 8, paddingBottom: 18 },
  setAvatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: C.gray },
  setAvatarText: { color: C.text, fontSize: 32, fontWeight: '700' },
  setAccName: { color: C.text, fontSize: 20, fontWeight: '700', marginTop: 10, paddingHorizontal: 24 },
  setAccLogin: { color: C.muted, fontSize: 14, marginTop: 2 },
});
