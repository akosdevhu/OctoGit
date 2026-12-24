import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { MetaItem } from './ui/MetaItem';
import { AText } from '../i18n/hooks';
import { tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { fmt } from '../utils/format';
import { themedStyles } from '../theme/theme';
import { useGo } from '../navigation/ghNav';
import { GlassCard } from './glass/GlassCard';

export function RepoCard({ repo, onPress, flush }) {
  const go = useGo();
  return (
    <GlassCard as={Btn} style={[sharedStyles.card, flush && { marginBottom: 0 }]} onPress={() => onPress(repo)} activeOpacity={0.8}>
      <View style={sharedStyles.cardIcon}>
        <Ionicons
          name={repo.isPrivate ? 'lock-closed-outline' : 'book-outline'}
          size={18}
          color={ic(repo.isPrivate ? 'lock-closed-outline' : 'book-outline')}
        />
      </View>
      <View style={{ flex: 1 }}>
        <View style={sharedStyles.rowCenter}>
          <Text style={sharedStyles.cardOwner} numberOfLines={1} onPress={go.user(repo.owner)}>{repo.owner}</Text>
          {!!repo.isPrivate && (
            <View style={sharedStyles.tinyPill}>
              <Text style={sharedStyles.tinyPillText}>{tr('Privát')}</Text>
            </View>
          )}
        </View>
        <Text style={sharedStyles.cardTitle} numberOfLines={1}>{repo.name}</Text>
        <AText style={styles.cardDesc} numberOfLines={2}>{repo.desc}</AText>
        <View style={sharedStyles.metaRow}>
          <MetaItem icon="code-slash-outline" text={repo.lang} />
          <MetaItem icon="star-outline" text={fmt(repo.stars)} />
          <MetaItem icon="git-branch-outline" text={fmt(repo.forks)} />
          <Text style={sharedStyles.metaText}>{tr(repo.updated)}</Text>
        </View>
      </View>
    </GlassCard>
  );
}

const styles = themedStyles(() => ({
  cardDesc: { color: C.soft, fontSize: 13, marginTop: 4, lineHeight: 18 },
}));
