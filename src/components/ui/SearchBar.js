import React from 'react';
import { View, TextInput, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './Btn';
import { tr } from '../../i18n/index';
import { C } from '../../theme/colors';
import { ic } from '../../theme/icons';

export function SearchBar({ value, onChange, placeholder, style }) {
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

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 14,
    marginHorizontal: 14,
    marginTop: 2,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: { flex: 1, color: C.text, fontSize: 14, paddingVertical: 11 },
});
