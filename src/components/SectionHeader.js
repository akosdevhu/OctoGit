import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C, GLASS, SQ } from '../theme/colors';
import { ic } from '../theme/icons';
import { themedStyles } from '../theme/theme';

export function SectionHeader({ title, action, onAction, extraLabel, extraIcon, onExtra }) {
  return (
    <View style={sharedStyles.sectionHead}>
      <Text style={sharedStyles.sectionTitle}>{tr(title)}</Text>
      <View style={sharedStyles.rowCenter}>
        {!!onExtra && (
          <Btn style={[styles.linkBtn, { paddingLeft: 10, marginRight: 8 }]} onPress={onExtra} activeOpacity={0.8}>
            <Ionicons name={extraIcon || 'pin-outline'} size={14} color={ic(extraIcon || 'pin-outline')} />
            {!!extraLabel && <Text style={sharedStyles.linkBtnText}>{extraLabel}</Text>}
          </Btn>
        )}
        {!!onAction && (
          <Btn style={styles.linkBtn} onPress={onAction} activeOpacity={0.8}>
            <Text style={sharedStyles.linkBtnText}>{tr(action)}</Text>
            <Ionicons name="chevron-forward" size={14} color={C.text} />
          </Btn>
        )}
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: C.btn,
    ...GLASS,
    borderRadius: SQ,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 6,
  },
}));
