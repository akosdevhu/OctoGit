import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { AppModal as Modal } from '../../components/glass/GlassLayer';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from '../../components/ui/Btn';
import { T2, tr } from '../../i18n/index';
import { C } from '../../theme/colors';
import { CLASSIC_SQ, themedStyles, partKit } from '../../theme/theme';
import { openExternal } from '../../utils/links';
import { LiquidPanel, PANEL_GLASS } from '../../components/glass/LiquidShine';
import { GlassPortal, useGlassStage } from '../../components/glass/GlassLayer';

// Lebegő választóablak: milyen issue-t szeretnél nyitni?
//   data : a getIssueTemplates eredménye
export function IssueChooser({ data, canPush, onPick, onClose }) {
  const row = (key, title, about, onPress, icon = 'chevron-forward') => (
    <Btn key={key} style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{title}</Text>
        {!!about && <Text style={styles.about}>{about}</Text>}
      </View>
      <Ionicons name={icon} size={18} color={C.muted} />
    </Btn>
  );

  const stage = useGlassStage();
  const glass = PANEL_GLASS && !!stage && partKit('dialog') === 'liquidglass';

  const content = (
    <View style={styles.back}>
      <View style={[styles.card, glass && styles.cardGlass]}>
        {glass && <LiquidPanel r={22} />}
        <Text style={styles.title}>{tr('Új issue')}</Text>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
          {data.templates.map((t) => row(t.id, t.name, t.about, () => onPick(t)))}
          {(data.blank || canPush) && row('blank', T2('Üres issue', 'Blank issue'), '', () => onPick(null))}
          {data.links.map((l) => row(l.url, l.name, l.about, () => openExternal(l.url), 'open-outline'))}
        </ScrollView>
        <Btn style={styles.cancel} onPress={onClose}>
          <Text style={styles.cancelText}>{tr('Mégse')}</Text>
        </Btn>
      </View>
    </View>
  );

  if (glass) return <GlassPortal onBack={onClose}>{content}</GlassPortal>;
  return (
    <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      {content}
    </Modal>
  );
}

const styles = themedStyles(() => ({
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 380, maxHeight: '80%', backgroundColor: C.card, borderRadius: 22, borderWidth: 1, borderColor: C.gray, padding: 18 },
  cardGlass: { backgroundColor: 'transparent', borderWidth: 0 },
  title: { color: C.text, fontSize: 18, fontWeight: '700', marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.gray, borderRadius: CLASSIC_SQ, padding: 14 },
  name: { color: C.text, fontSize: 15, fontWeight: '700' },
  about: { color: C.muted, fontSize: 12.5, lineHeight: 17, marginTop: 3 },
  cancel: { alignItems: 'center', paddingTop: 16, paddingBottom: 2 },
  cancelText: { color: C.muted, fontSize: 14, fontWeight: '700' },
}));