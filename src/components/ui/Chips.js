import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Btn } from './Btn';
import { tr } from '../../i18n/index';
import { sharedStyles } from '../../styles/shared';

export function Chips({ options, value, onChange, center, compact }) {
  return (
    <View style={{ height: compact ? 46 : 52 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.chipRow, compact && styles.chipRowSm, center && { flexGrow: 1, justifyContent: 'center' }]}
      >
        {options.map((o) => {
          const on = value === o.key;
          return (
            <Btn
              key={o.key}
              style={[sharedStyles.chip, compact && sharedStyles.chipSm, on && sharedStyles.chipOn]}
              onPress={() => onChange(o.key)}
              activeOpacity={0.8}
            >
              <Text numberOfLines={1} style={[sharedStyles.chipText, compact && sharedStyles.chipTextSm, on && sharedStyles.chipTextOn]}>{tr(o.label)}</Text>
            </Btn>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  chipRow: { paddingHorizontal: 14, paddingVertical: 10, gap: 8, alignItems: 'center' },
  chipRowSm: { paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
});
