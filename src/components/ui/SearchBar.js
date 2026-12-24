import React from 'react';
import { View, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './Btn';
import { tr } from '../../i18n/index';
import { C, SH } from '../../theme/colors';
import { ic } from '../../theme/icons';
import { PaperLib } from '../../lib/optional';
import { isM3, partKit, themedStyles } from '../../theme/theme';
import { LiquidFill, useLiveGlass } from '../glass/LiquidFill';

const FIELD_BORDER = { t: 1, l: 1, r: 1, b: 1 };

export function SearchBar({ value, onChange, placeholder, style }) {
  const liquid = partKit('search') === 'liquidglass';
  const live = useLiveGlass(liquid);
  if (isM3('search') && PaperLib && PaperLib.Searchbar) {
    const PSearch = PaperLib.Searchbar;
    return (
      <PSearch
        value={value}
        onChangeText={onChange}
        placeholder={tr(placeholder)}
        autoCapitalize="none"
        autoCorrect={false}
        // Teljesen lekerekített: a sugár a (56 dp-s) magasság fele; a Paper alapból kisebbet használna.
        style={[{ marginHorizontal: 14, marginTop: 2, height: 56, borderRadius: 28 }, style]}
      />
    );
  }
  return (
    <View style={[styles.search, liquid && styles.searchGlass, live && styles.searchLive, style]}>
      {liquid && <LiquidFill r={SH.field} live={live} inset={isM3('search') ? null : FIELD_BORDER} />}
      <Ionicons name="search-outline" size={18} color={ic('search-outline')} />
      <TextInput
        style={styles.searchInput}
        value={value}
        onChangeText={onChange}
        placeholder={tr(placeholder)}
        placeholderTextColor={C.dim}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {value.length > 0 && (
        <Btn onPress={() => onChange('')}>
          <Ionicons name="close-circle" size={18} color={ic('close-circle')} />
        </Btn>
      )}
    </View>
  );
}

const styles = themedStyles(() => {
  const M3 = isM3('search');
  return {
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    // M3 keresősáv: teljesen lekerekített, tonális kitöltésű, keret nélkül
    backgroundColor: M3 ? C.gray : C.card,
    borderWidth: M3 ? 0 : 1,
    borderColor: C.gray,
    borderRadius: SH.field,
    marginHorizontal: 14,
    marginTop: 2,
    paddingHorizontal: M3 ? 16 : 12,
    gap: M3 ? 12 : 8,
  },
  // Liquid Glass: keret helyett a fényperem rajzolja ki a mezőt.
  searchGlass: { backgroundColor: 'rgba(255,255,255,0.07)', borderColor: 'transparent' },
  searchLive: { backgroundColor: 'transparent' },
  searchInput: { flex: 1, color: C.text, fontSize: M3 ? 16 : 14, paddingVertical: M3 ? 15 : 11 },
};
});