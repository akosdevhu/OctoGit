import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { SheetGrab, useSheetDrag } from './SheetGrab';
import { Btn } from './ui/Btn';
import { ChipOption, solidFilter } from './ui/Chips';
import { SheetModal, SheetScroll, SheetSurface } from './ui/SheetSurface';
import { EXPLORE_LANGS, EXPLORE_RANGES } from '../data/explore';
import { tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { themedStyles } from '../theme/theme';

// A lap tartalma külön, hogy a saját kit szerkesztő beágyazva is meg tudja mutatni.
export function FilterBody({ range, lang, onRange, onLang, onReset, onDone }) {
  // Liquid Glassnál a gombok áttetsző kapszulák, mint a szűrősávokban.
  const liquid = solidFilter();
  const wrap = (options, value, onChange) => (
    <View style={styles.filterWrap}>
      {options.map((o) => (
        <ChipOption key={o.key} label={o.label} on={value === o.key} compact inBar={liquid} onPress={() => onChange(o.key)} />
      ))}
    </View>
  );
  const isDefault = range === 'week' && lang === 'all';
  return (
    <>
      <View style={sharedStyles.rowCenter}>
        <Text style={[sharedStyles.sheetTitle, { flex: 1, marginTop: 0 }]}>{tr('Szűrők')}</Text>
        {!isDefault && (
          <Btn onPress={onReset} activeOpacity={0.7}>
            <Text style={styles.filterReset}>{tr('Alaphelyzet')}</Text>
          </Btn>
        )}
      </View>
      <SheetScroll chrome={180}>
        <Text style={sharedStyles.filterLabel}>{tr('Időszak')}</Text>
        {wrap(EXPLORE_RANGES, range, onRange)}
        <Text style={sharedStyles.filterLabel}>{tr('Nyelv')}</Text>
        {wrap(EXPLORE_LANGS, lang, onLang)}
      </SheetScroll>
      <Btn style={[sharedStyles.primaryBtn, liquid && styles.doneLiquid]} onPress={onDone}>
        <Text style={sharedStyles.primaryBtnText}>{tr('Kész')}</Text>
      </Btn>
    </>
  );
}

export function FilterSheet({ visible, onClose, ...body }) {
  const drag = useSheetDrag(onClose, visible);
  return (
    <SheetModal visible={visible} onClose={onClose} drag={drag}>
      <View style={{ flex: 1 }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <SheetSurface style={{ transform: [{ translateY: drag.y }] }} {...drag.pan.panHandlers}>
          <SheetGrab drag={drag} />
          <FilterBody {...body} onDone={onClose} />
        </SheetSurface>
      </View>
    </SheetModal>
  );
}

const styles = themedStyles(() => ({
  filterWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  doneLiquid: { borderRadius: 24 },
  filterReset: { color: C.blue, fontSize: 14, fontWeight: '700' },
}));
