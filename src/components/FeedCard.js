import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { NetImage } from './ui/NetImage';
import { BuiltBy } from './BuiltBy';
import { DemoBanner } from './DemoBanner';
import { GhAvatar } from './GhAvatar';
import { StarButton } from './StarButton';
import { Btn } from './ui/Btn';
import { MetaItem } from './ui/MetaItem';
import { avatarOf, langColor, PERIOD_TEXT } from '../data/explore';
import { useRepoBanner } from '../hooks/useRepoBanner';
import { AText } from '../i18n/hooks';
import { tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { fmt } from '../utils/format';
import { C } from '../theme/colors';
import { themedStyles } from '../theme/theme';
import { useGo } from '../navigation/ghNav';
import { GlassCard } from './glass/GlassCard';

export const FeedCard = React.memo(function FeedCard({ item, starred, watched, delta, onToggleStar, onPress, onOwner, token }) {
  const avatarUri = item.avatar || avatarOf(item.owner);
  const stars = item.stars + (delta || 0);
  const periodText = item.period
    ? `${fmt(item.stars)} ${tr('csillag')} ${tr(PERIOD_TEXT[item.period] || '')}`.trim()
    : '';
  const bannerUrl = useRepoBanner(token, item.owner, item.name);
  const [bannerBad, setBannerBad] = useState(false);
  const go = useGo();
  const openOwner = onOwner ? () => onOwner(item.owner) : go.user(item.owner);
  return (
    <GlassCard as={Btn} style={sharedStyles.feedCard} onPress={() => onPress(item)} activeOpacity={0.85}>
      {!!item.demoArt && <DemoBanner owner={item.owner} name={item.name} />}
      {!!bannerUrl && !bannerBad && (
        <NetImage
          uri={bannerUrl}
          style={sharedStyles.feedBanner}
          resizeMode="cover"
          onError={() => setBannerBad(true)}
        />
      )}
      <View style={sharedStyles.rowCenter}>
        <Btn onPress={openOwner}>
          <GhAvatar uri={avatarUri} login={item.owner} size={34} />
        </Btn>
        <Text style={styles.ghTitle} numberOfLines={2}>
          <Text style={sharedStyles.ghTitleOwner} onPress={openOwner}>{`${item.owner} / `}</Text>
          {item.name}
        </Text>
        <StarButton starred={starred} onPress={() => onToggleStar(item)} />
      </View>

      {!!item.desc && <AText style={sharedStyles.feedDesc} numberOfLines={3}>{item.desc}</AText>}

      {item.topics && item.topics.length > 0 && (
        <View style={styles.topicRow}>
          {item.topics.map((t) => (
            <View key={t} style={styles.ghTopic}>
              <Text style={styles.ghTopicText}>{t}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.ghMeta}>
        {!!item.lang && item.lang !== '–' && (
          <View style={sharedStyles.metaItem}>
            <View style={[styles.langDot, { backgroundColor: langColor(item.lang) }]} />
            <Text style={sharedStyles.metaText}>{item.lang}</Text>
          </View>
        )}
        <MetaItem icon="star-outline" text={fmt(stars)} />
        <MetaItem icon="git-branch-outline" text={fmt(item.forks)} />
        {!!periodText && <MetaItem icon="trending-up-outline" text={periodText} />}
        {!!starred && <MetaItem icon="star-outline" text={tr('Csillagozott')} />}
        {!!watched && !starred && <MetaItem icon="eye-outline" text={tr('Figyelt')} />}
      </View>

      <BuiltBy token={token} owner={item.owner} name={item.name} />
    </GlassCard>
  );
});

const styles = themedStyles(() => ({
  topicRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  ghTitle: { flex: 1, color: C.blue, fontSize: 17, fontWeight: '800', marginLeft: 10, marginRight: 10 },
  ghTopic: { backgroundColor: '#10233d', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  ghTopicText: { color: C.blue, fontSize: 12, fontWeight: '600' },
  ghMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14, marginTop: 12 },
  langDot: { width: 11, height: 11, borderRadius: 6 },
}));
