import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { tr } from '../../i18n/index';
import { C } from '../../theme/colors';

export function EmptyText({ children }) {
  return <Text style={styles.empty}>{typeof children === 'string' ? tr(children) : children}</Text>;
}

const styles = StyleSheet.create({
  empty: { color: C.muted, fontSize: 14, paddingVertical: 24, textAlign: 'center' },
});
