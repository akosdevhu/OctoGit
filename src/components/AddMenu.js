import React from 'react';
import { View, Text, StyleSheet, Modal, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { tr } from '../i18n/index';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';

export function AddMenu({ anchor, onClose, onPick, canPush }) {
  const caps = [];
  if (canPush) {
    caps.push([
      { k: 'file', icon: 'document-text-outline', label: 'Új fájl létrehozása' },
      { k: 'upload', icon: 'cloud-upload-outline', label: 'Fájlok feltöltése' },
      { k: 'folder', icon: 'folder-outline', label: 'Új mappa létrehozása' },
    ]);
  }
  caps.push([
    { k: 'issue', icon: 'alert-circle-outline', label: 'Új issue' },
    { k: 'pr', icon: 'git-pull-request-outline', label: 'Új pull request' },
  ]);
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={[styles.addMenuWrap, { top: anchor ? anchor.y + anchor.h + 6 : 100, right: 14 }]}>
        {caps.map((items, ci) => (
          <View key={ci} style={styles.addMenu}>
            {items.map((it, i) => (
              <Btn
                key={it.k}
                style={[styles.addMenuRow, i === items.length - 1 && { borderBottomWidth: 0 }]}
                onPress={() => onPick(it.k)}
              >
                <Ionicons name={it.icon} size={19} color={ic(it.icon)} />
                <Text style={styles.addMenuText}>{tr(it.label)}</Text>
              </Btn>
            ))}
          </View>
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  addMenuWrap: { position: 'absolute', minWidth: 250, gap: 10 },
  addMenu: {
    backgroundColor: '#161616',
    borderWidth: 1,
    borderColor: C.grayHi,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  addMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderColor: C.gray,
  },
  addMenuText: { color: C.text, fontSize: 15, fontWeight: '600' },
});
