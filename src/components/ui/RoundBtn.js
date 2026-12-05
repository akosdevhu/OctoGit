import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './Btn';
import { sharedStyles } from '../../styles/shared';
import { ic } from '../../theme/icons';

export function RoundBtn({ icon, onPress }) {
  return (
    <Btn style={sharedStyles.roundBtn} onPress={onPress} activeOpacity={0.8}>
      <Ionicons name={icon} size={20} color={ic(icon)} />
    </Btn>
  );
}
