import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GhAvatar } from './GhAvatar';
import { Btn } from './ui/Btn';
import { MetaItem } from './ui/MetaItem';
import { avatarOf } from '../data/explore';
import { AText } from '../i18n/hooks';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { fmt } from '../utils/format';
import { themedStyles } from '../theme/theme';

function DevCard({ dev, rank, onPress }) {
  return (
    <Btn style={sharedStyles.feedCard} onPress={onPress ? () => onPress(dev.login) : undefined} activeOpacity={0.85}>
      <View style={sharedStyles.rowCenter}>
        <Text style={styles.devRank}>{rank}</Text>
        <GhAvatar
          uri={dev.avatar || avatarOf(dev.login)}
          login={dev.login}
          size={52}
          square={dev.type === 'Organization'}
          style={{ marginRight: 12 }}
        />
        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={sharedStyles.devName} numberOfLines={1}>{dev.login}</Text>
          <View style={[sharedStyles.rowCenter, { marginTop: 2 }]}>
            <Ionicons name="flame-outline" size={13} color={ic('flame-outline')} />
            <Text style={[styles.feedOwner, { marginLeft: 4 }]} numberOfLines={1}>{dev.top.name}</Text>
          </View>
        </View>
        <MetaItem icon="star-outline" text={fmt(dev.stars)} />
      </View>
      {!!dev.top.desc && <AText style={sharedStyles.feedDesc} numberOfLines={2}>{dev.top.desc}</AText>}
    </Btn>
  );
}

const styles = themedStyles(() => ({
  feedOwner: { color: C.muted, fontSize: 13, flexShrink: 1 },
  devRank: { color: C.dim, fontSize: 14, fontWeight: '800', width: 24 },
}));
