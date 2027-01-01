import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppearanceSheet } from '../components/AppearanceSheet';
import { KitPicker } from '../components/KitPicker';
import { SetButton, SetControlRow, SetGroup, SetShell } from '../components/SettingsParts';
import { Btn } from '../components/ui/Btn';
import { FluidSwitch } from '../components/ui/FluidSwitch';
import { SETTINGS_LINKS } from '../data/mock';
import { T2, tr, useLang } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { onColor, PART_IDS, partKit, useTheme } from '../theme/theme';
import { setGlassOff, useGlassOff } from '../storage/glassOff';
import { setIconsOff, useIconsOff } from '../storage/iconsOff';
import { LinksPrefContext, openExternal } from '../utils/links';
import { WallpaperSetting } from '../components/WallpaperSetting';
import { reportBug, requestFeature } from '../utils/feedback';

export function SettingsScreen({ visible, onClose }) {
  useLang();
  const links = React.useContext(LinksPrefContext);
  const [lookOpen, setLookOpen] = React.useState(false);
  const kit = useTheme(); // kitváltáskor újrarajzol
  const glassOff = useGlassOff();
  const iconsOff = useIconsOff();
  // A Liquid Glass témánál, és olyan saját kitnél is, amelyik tartalmaz üveges elemet.
  const hasGlass = PART_IDS.some((p) => partKit(p) === 'liquidglass');
  return (
    <SetShell page visible={visible} title={T2('Beállítások', 'Settings')} onClose={onClose} grow>
      <KitPicker onCustomize={() => setLookOpen(true)} />

      <SetGroup>
        {hasGlass && (
          <SetControlRow label={T2('Üveghatás kikapcsolása', 'Turn off glass effect')}>
            <FluidSwitch value={glassOff} onValueChange={setGlassOff} trackColor={{ false: C.grayHi, true: C.green }} thumbColor={C.thumb} />
          </SetControlRow>
        )}
        <SetControlRow label={T2('Repó ikonok kikapcsolása', 'Turn off repo icons')}>
          <FluidSwitch value={iconsOff} onValueChange={setIconsOff} trackColor={{ false: C.grayHi, true: C.green }} thumbColor={C.thumb} />
        </SetControlRow>
        <SetControlRow
          label={T2('GitHub-linkek', 'GitHub links')}
          extra={<Ionicons name={links.on ? 'checkmark-circle' : 'close-circle'} size={18} color={links.on ? C.green : C.muted} />}
        >
          <SetButton title={T2('Módosítás', 'Change')} onPress={() => links.set(!links.on)} />
        </SetControlRow>
        <WallpaperSetting />
        <SetControlRow
          label="OctoWeb"
          extra={
            <View style={[styles.soon, { backgroundColor: C.accent }]}>
              <Text style={[styles.soonText, { color: onColor(C.accent) }]}>{T2('HAMAROSAN', 'SOON')}</Text>
            </View>
          }
        >
          <View pointerEvents="none" style={styles.off}>
            <FluidSwitch value={false} disabled trackColor={{ false: C.grayHi, true: C.green }} thumbColor={C.thumb} />
          </View>
        </SetControlRow>
      </SetGroup>

      <SetGroup>
        {SETTINGS_LINKS.map((l) => (
          <Btn key={l.id} style={sharedStyles.setRow} activeOpacity={0.6} onPress={() => openExternal(l.url)}>
            <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{tr(l.title)}</Text>
            <Ionicons name="open-outline" size={18} color={C.muted} />
          </Btn>
        ))}
      </SetGroup>
      <SetGroup title={T2('Visszajelzés', 'Feedback')} footer={T2('A GitHubon nyílik meg; a beküldött jegy nyilvános.', 'Opens on GitHub; the issue you submit is public.')}>
        {[
          { key: 'bug', icon: 'bug-outline', label: T2('Hibajelentés', 'Report a bug'), onPress: () => reportBug(kit.id) },
          { key: 'feature', icon: 'bulb-outline', label: T2('Funkciókérés', 'Request a feature'), onPress: requestFeature },
        ].map((f) => (
          <Btn key={f.key} style={sharedStyles.setRow} activeOpacity={0.6} onPress={f.onPress}>
            <Ionicons name={f.icon} size={18} color={C.soft} style={{ marginRight: 10 }} />
            <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{f.label}</Text>
            <Ionicons name="open-outline" size={18} color={C.muted} />
          </Btn>
        ))}
      </SetGroup>
      <AppearanceSheet visible={lookOpen} onClose={() => setLookOpen(false)} />
    </SetShell>
  );
}

const styles = StyleSheet.create({
  soon: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  soonText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6 },
  off: { opacity: 0.45 },
});
