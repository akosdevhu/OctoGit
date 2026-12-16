import React from 'react';
import { View, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './Btn';
import { tr } from '../../i18n/index';
import { C, SH } from '../../theme/colors';
import { ic } from '../../theme/icons';
import { PaperLib } from '../../lib/optional';
import { isM3, themedStyles } from '../../theme/theme';

export function SearchBar({ value, onChange, placeholder, style }) {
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
    <View style={[styles.search, style]}>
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
  searchInput: { flex: 1, color: C.text, fontSize: M3 ? 16 : 14, paddingVertical: M3 ? 15 : 11 },
};
});