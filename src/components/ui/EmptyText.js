import React from 'react';
import { Text } from 'react-native';
import { tr } from '../../i18n/index';
import { C } from '../../theme/colors';
import { themedStyles } from '../../theme/theme';

export function EmptyText({ children }) {
  return <Text style={styles.empty}>{typeof children === 'string' ? tr(children) : children}</Text>;
}

const styles = themedStyles(() => ({
  empty: { color: C.muted, fontSize: 14, paddingVertical: 24, textAlign: 'center' },
}));
