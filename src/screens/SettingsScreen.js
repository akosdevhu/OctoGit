import React from 'react';
import { View, Text, StatusBar, Platform } from 'react-native';
import { AppModal as Modal } from '../components/glass/GlassLayer';
import { Ionicons } from '@expo/vector-icons';
import { AppearanceSheet } from '../components/AppearanceSheet';
import { KitPicker } from '../components/KitPicker';
import { SetGroup } from '../components/SettingsParts';
import { Btn } from '../components/ui/Btn';
import { FluidSwitch } from '../components/ui/FluidSwitch';
import { SETTINGS_LINKS } from '../data/mock';
import { T2, tr, useLang } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { LinksPrefContext, openExternal } from '../utils/links';
import { Wallpaper } from '../components/Wallpaper';
import { WallpaperSetting } from '../components/WallpaperSetting';
import { BounceScroll } from '../components/glass/BounceScroll';

export function SettingsScreen({ visible, onClose }) {
  useLang();
  const links = React.useContext(LinksPrefContext);
  const [lookOpen, setLookOpen] = React.useState(false);
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined}
      transparent={Platform.OS !== 'ios'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={sharedStyles.setScreen}>
        <Wallpaper />
        <View style={[sharedStyles.setTop, Platform.OS === 'android' && { paddingTop: (StatusBar.currentHeight || 24) + 8 }]}>
          <View style={sharedStyles.setTopBtn}>
            <Btn style={sharedStyles.roundBtn} onPress={onClose}>
              <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
            </Btn>
          </View>
          <Text style={sharedStyles.setTopTitle}>{T2('Beállítások', 'Settings')}</Text>
          <View style={sharedStyles.setTopBtn} />
        </View>

        <BounceScroll contentContainerStyle={{ flexGrow: 1, paddingBottom: 48 }}>
          <KitPicker onCustomize={() => setLookOpen(true)} />

          <WallpaperSetting />

          <SetGroup
            footer={T2(
              'A kapcsoló megnyitja az app rendszerbeállításait. Ott a „Megnyitás alapértelmezetten” → „Link hozzáadása” alatt add hozzá a github.com-ot. Bekapcsolva a github.com linkek az OctoGitben nyílnak meg, kikapcsolva a böngészőben.',
              'The switch opens the system settings of the app. There, go to "Open by default" → "Add link" and add github.com. On: github.com links open in OctoGit. Off: in your browser.'
            )}
          >
            <View style={sharedStyles.setRow}>
              <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('GitHub-linkek az appban', 'Open GitHub links in the app')}</Text>
              <FluidSwitch value={links.on} onValueChange={links.set} trackColor={{ false: C.grayHi, true: C.green }} thumbColor={C.thumb} />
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
        </BounceScroll>
        <AppearanceSheet visible={lookOpen} onClose={() => setLookOpen(false)} />
      </View>
    </Modal>
  );
}