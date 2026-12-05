import React from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Animated } from 'react-native';
import { SheetGrab, useSheetDrag } from './SheetGrab';
import { Btn } from './ui/Btn';
import { EXPLORE_LANGS, EXPLORE_RANGES } from '../data/explore';
import { tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';

export function FilterSheet({ visible, onClose, range, lang, onRange, onLang, onReset }) {
  const wrap = (options, value, onChange) => (
    <View style={styles.filterWrap}>
      {options.map((o) => {
        const on = value === o.key;
        return (
          <Btn key={o.key} style={[sharedStyles.chip, sharedStyles.chipSm, on && sharedStyles.chipOn]} onPress={() => onChange(o.key)} activeOpacity={0.8}>
            <Text numberOfLines={1} style={[sharedStyles.chipText, sharedStyles.chipTextSm, on && sharedStyles.chipTextOn]}>{tr(o.label)}</Text>
          </Btn>
        );
      })}
    </View>
  );
  const isDefault = range === 'week' && lang === 'all';
  const drag = useSheetDrag(onClose, visible);
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)', opacity: drag.dim }]} />
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <Animated.View style={[sharedStyles.sheet, { transform: [{ translateY: drag.y }] }]} {...drag.pan.panHandlers}>
          <SheetGrab drag={drag} />
          <View style={sharedStyles.rowCenter}>
            <Text style={[sharedStyles.sheetTitle, { flex: 1, marginTop: 0 }]}>{tr('Szűrők')}</Text>
            {!isDefault && (
              <Btn onPress={onReset} activeOpacity={0.7}>
                <Text style={styles.filterReset}>{tr('Alaphelyzet')}</Text>
              </Btn>
            )}
          </View>
          <Text style={sharedStyles.filterLabel}>{tr('Időszak')}</Text>
          {wrap(EXPLORE_RANGES, range, onRange)}
          <Text style={sharedStyles.filterLabel}>{tr('Nyelv')}</Text>
          {wrap(EXPLORE_LANGS, lang, onLang)}
          <Btn style={sharedStyles.primaryBtn} onPress={onClose}>
            <Text style={sharedStyles.primaryBtnText}>{tr('Kész')}</Text>
          </Btn>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  filterWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterReset: { color: '#4da3ff', fontSize: 14, fontWeight: '700' },
});
