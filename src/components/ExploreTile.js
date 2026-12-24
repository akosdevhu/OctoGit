import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TileImage } from './TileImage';
import { Btn } from './ui/Btn';
import { AText } from '../i18n/hooks';
import { tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { themedStyles } from '../theme/theme';
import { GlassCard } from './glass/GlassCard';

function ExploreTile({ icon, title, desc, image, contain, onPress }) {
  return (
    <GlassCard as={Btn} style={sharedStyles.feedCard} onPress={onPress} activeOpacity={0.85}>
      <View style={sharedStyles.rowCenter}>
        <View style={{ marginRight: 12 }}>
          <TileImage uri={image} icon={icon} size={52} contain={contain} />
        </View>
        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={sharedStyles.devName} numberOfLines={2}>{tr(title)}</Text>
          {!!desc && <AText style={styles.tileDesc} numberOfLines={2}>{desc}</AText>}
        </View>
        <Ionicons name="chevron-forward" size={16} color={ic('chevron-forward')} />
      </View>
    </GlassCard>
  );
}

const styles = themedStyles(() => ({
  tileDesc: { color: C.soft, fontSize: 13, lineHeight: 18, marginTop: 2 },
}));
