import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sharedStyles } from '../../styles/shared';
import { ic } from '../../theme/icons';

export function MetaItem({ icon, text }) {
  return (
    <View style={sharedStyles.metaItem}>
      <Ionicons name={icon} size={13} color={ic(icon)} />
      <Text style={sharedStyles.metaText}>{text}</Text>
    </View>
  );
}
