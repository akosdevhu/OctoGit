import React, { useRef } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppModal as Modal } from '../../components/glass/GlassLayer';
import { FileMenu } from '../../components/FileMenu';
import { SheetGrab, useSheetDrag } from '../../components/SheetGrab';
import { Btn } from '../../components/ui/Btn';
import { SheetModal, SheetSurface } from '../../components/ui/SheetSurface';
import { tr } from '../../i18n/index';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { CLASSIC_SQ, themedStyles, partKit } from '../../theme/theme';

// Egy hozzászólás hárompontos menüje. A kinézete a témát követi:
//   Original / Minimal : kis alsó lap
//   Material 3         : lebegő ablak (mint az issue sablonválasztó)
//   Liquid Glass       : a ⋯ gomb mellett nyíló üvegmenü (mint a fájloknál)
//   menu : { items: [{ id, title, icon, danger, onPress }], anchor } vagy null
export function CommentMenu({ menu, onClose }) {
  const kit = partKit('dialog');
  // A kifelé csúszó / halványuló animáció alatt is legyen mit mutatni.
  const last = useRef(null);
  if (menu) last.current = menu;
  const drag = useSheetDrag(onClose, !!menu);

  if (kit === 'liquidglass') {
    if (!menu) return null;
    return (
      <FileMenu
        anchor={menu.anchor}
        onClose={onClose}
        items={menu.items.map((it) => ({ k: it.id, icon: it.icon, label: tr(it.title), danger: it.danger }))}
        onPick={(k) => {
          const it = menu.items.find((x) => x.id === k);
          if (it) it.onPress();
        }}
      />
    );
  }

  const items = (last.current && last.current.items) || [];
  const rows = (rowStyle) =>
    items.map((it) => (
      <Btn key={it.id} style={rowStyle} onPress={it.onPress} activeOpacity={0.7}>
        <Ionicons name={it.icon} size={19} color={it.danger ? C.red : C.soft} />
        <Text style={[styles.name, it.danger && { color: C.red }]}>{tr(it.title)}</Text>
      </Btn>
    ));

  if (kit === 'material3') {
    if (!menu) return null;
    return (
      <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
        <View style={styles.back}>
          <View style={styles.card}>
            <Text style={styles.title}>{tr('Hozzászólás')}</Text>
            <View style={{ gap: 8 }}>{rows(styles.row)}</View>
            <Btn style={styles.cancel} onPress={onClose}>
              <Text style={styles.cancelText}>{tr('Mégse')}</Text>
            </Btn>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <SheetModal visible={!!menu} onClose={onClose} drag={drag}>
      <View style={{ flex: 1 }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <SheetSurface style={{ transform: [{ translateY: drag.y }] }} {...drag.pan.panHandlers}>
          <SheetGrab drag={drag} />
          <Text style={[sharedStyles.sheetTitle, styles.sheetTitle]}>{tr('Hozzászólás')}</Text>
          <View style={{ gap: 8 }}>{rows(styles.row)}</View>
        </SheetSurface>
      </View>
    </SheetModal>
  );
}

const styles = themedStyles(() => ({
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 380, backgroundColor: C.card, borderRadius: 22, borderWidth: 1, borderColor: C.gray, padding: 18 },
  title: { color: C.text, fontSize: 18, fontWeight: '700', marginBottom: 14 },
  sheetTitle: { marginTop: 0, marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.gray, borderRadius: CLASSIC_SQ, padding: 14 },
  name: { flex: 1, color: C.text, fontSize: 15, fontWeight: '700' },
  cancel: { alignItems: 'center', paddingTop: 16, paddingBottom: 2 },
  cancelText: { color: C.muted, fontSize: 14, fontWeight: '700' },
}));
