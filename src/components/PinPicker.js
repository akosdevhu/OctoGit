import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, StyleSheet, Modal, Pressable, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SheetGrab, useSheetDrag } from './SheetGrab';
import { Btn } from './ui/Btn';
import { EmptyText } from './ui/EmptyText';
import { T2, tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';

export function PinPicker({ visible, repos, pinnedKeys, onToggle, onClose }) {
  const drag = useSheetDrag(onClose, visible);
  const [q, setQ] = useState('');
  useEffect(() => {
    if (!visible) setQ('');
  }, [visible]);
  const needle = q.trim().toLowerCase();
  const list = repos.filter((r) => !needle || `${r.owner}/${r.name}`.toLowerCase().includes(needle));
  const groups = [
    { key: 'mine', label: T2('Saját repók', 'Your repos'), items: list.filter((r) => r.scope.includes('mine')) },
    { key: 'other', label: T2('Csillagozott és figyelt', 'Starred and watched'), items: list.filter((r) => !r.scope.includes('mine')) },
  ];
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)', opacity: drag.dim }]} />
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <Animated.View style={[sharedStyles.sheet, { transform: [{ translateY: drag.y }] }]} {...drag.pan.panHandlers}>
          <SheetGrab drag={drag} />
          <View style={sharedStyles.rowCenter}>
            <Text style={[sharedStyles.sheetTitle, { flex: 1, marginTop: 0 }]}>{T2('Repók kitűzése', 'Pin repos')}</Text>
            <Text style={sharedStyles.listRowSub}>{pinnedKeys.length} {T2('kitűzve', 'pinned')}</Text>
          </View>
          <TextInput
            style={styles.formInput}
            value={q}
            onChangeText={setQ}
            placeholder={T2('Keresés a repóid között', 'Search your repos')}
            placeholderTextColor={C.muted}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <ScrollView style={[styles.sheetList, { maxHeight: 380 }]} keyboardShouldPersistTaps="handled">
            {list.length === 0 && <EmptyText>Nincs találat.</EmptyText>}
            {groups.map((g) =>
              g.items.length === 0 ? null : (
                <View key={g.key}>
                  <Text style={[sharedStyles.filterLabel, { marginTop: 14, marginBottom: 2 }]}>{g.label}</Text>
                  {g.items.map((r) => {
                    const on = pinnedKeys.includes(`${r.owner}/${r.name}`);
                    return (
                      <Btn key={r.id} style={styles.listRow} onPress={() => onToggle(r)} activeOpacity={0.8}>
                        <Ionicons
                          name={r.isPrivate ? 'lock-closed-outline' : 'book-outline'}
                          size={18}
                          color={ic(r.isPrivate ? 'lock-closed-outline' : 'book-outline')}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={sharedStyles.listRowTitle} numberOfLines={1}>{r.name}</Text>
                          <Text style={sharedStyles.listRowSub} numberOfLines={1}>{r.owner}</Text>
                        </View>
                        <Ionicons name={on ? 'pin' : 'pin-outline'} size={20} color={on ? ic('pin') : C.dim} />
                      </Btn>
                    );
                  })}
                </View>
              )
            )}
          </ScrollView>
          <Btn style={sharedStyles.primaryBtn} onPress={onClose}>
            <Text style={sharedStyles.primaryBtnText}>{tr('Kész')}</Text>
          </Btn>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheetList: { maxHeight: 340, marginTop: 8 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: C.gray,
  },
  formInput: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: C.text,
    fontSize: 15,
    marginTop: 12,
  },
});
