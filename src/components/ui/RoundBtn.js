import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './Btn';
import { GlassPill } from '../glass/GlassPill';
import { sharedStyles } from '../../styles/shared';
import { ic } from '../../theme/icons';

// Az üveges gombnak nincs saját színe és kerete, csak a mögé tett GlassPill látszik.
const GLASS_BTN = { backgroundColor: 'transparent', borderWidth: 0, elevation: 0, shadowOpacity: 0 };

// glass: ugyanaz az üveg, mint a fejléc kapszuláján.
export function RoundBtn({ icon, onPress, style, glass }) {
  const flatR = (style && style.borderRadius) || 0;
  return (
    <Btn style={[sharedStyles.roundBtn, style, glass && GLASS_BTN]} onPress={onPress} activeOpacity={0.8} noGlass={glass}>
      {glass && <GlassPill r={flatR} />}
      <View style={glass ? { zIndex: 1 } : null}>
        <Ionicons name={icon} size={20} color={ic(icon)} />
      </View>
    </Btn>
  );
}
