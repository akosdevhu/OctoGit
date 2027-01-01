import React, { useState, useMemo } from 'react';
import { View, Text, LayoutAnimation } from 'react-native';
import { NetImage } from './ui/NetImage';
import { Ionicons } from '@expo/vector-icons';
import { DemoBanner } from './DemoBanner';
import { GhAvatar } from './GhAvatar';
import { Btn } from './ui/Btn';
import { avatarOf } from '../data/explore';
import { useRepoBanner } from '../hooks/useRepoBanner';
import { T2, tr } from '../i18n/index';
import { MiniMd } from '../markdown/renderBlocks';
import { REL_SOURCE } from '../services/releaseFeed';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { agoStr } from '../utils/format';
import { openExternal } from '../utils/links';
import { themedStyles } from '../theme/theme';
import { useGo } from '../navigation/ghNav';
import { GlassCard } from './glass/GlassCard';

export function ActivityRow({ ev, source, onPress, onActor, token }) {
  const [open, setOpen] = useState(false);
  const [imgBad, setImgBad] = useState(false);
  const slash = ev.repo.indexOf('/');
  const owner = ev.repo.slice(0, slash);
  const name = ev.repo.slice(slash + 1);
  const repoBanner = useRepoBanner(token, owner, name);
  const go = useGo();
  const img = repoBanner || ev.image || '';
  const ctx = useMemo(
    () => ({
      owner,
      name,
      token,
      dir: '',
      onLink: (h) => {
        const u = String(h || '').trim();
        if (/^(https?:|mailto:)/i.test(u)) openExternal(u);
      },
    }),
    [owner, name, token]
  );
  const hasBody = !!(ev.body && ev.body.trim());
  const toggle = () => {
    try {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    } catch (e) {}
    setOpen((o) => !o);
  };
  const avatar = <GhAvatar uri={ev.avatar || avatarOf(ev.actor)} login={ev.actor} size={38} />;
  const src = REL_SOURCE[source] ? tr(REL_SOURCE[source]) : '';
  return (
    <GlassCard as={Btn} style={styles.actCard} onPress={() => onPress(ev)} activeOpacity={0.85}>
      {!!ev.demoArt && <DemoBanner owner={owner} name={name} />}
      {!ev.demoArt && !!img && !imgBad && (
        <NetImage uri={img} style={styles.actBanner} resizeMode="cover" onError={() => setImgBad(true)} />
      )}
      <View style={sharedStyles.rowCenter}>
        <Btn onPress={onActor ? () => onActor(ev.actor) : go.user(ev.actor)}>{avatar}</Btn>
        <View style={styles.actHead}>
          <Text style={styles.actRepoLine} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            <Text style={sharedStyles.ghTitleOwner} onPress={go.user(owner)}>{`${owner} / `}</Text>
            <Text onPress={go.repo(owner, name)}>{name}</Text>
          </Text>
          <Text style={styles.actSub} numberOfLines={1}>
            {[tr(agoStr(ev.at)), src].filter(Boolean).join('  ·  ')}
          </Text>
        </View>
        <View style={[styles.actTag, !!ev.pre && { borderColor: C.orange }]}>
          <Text style={[styles.actTagText, !!ev.pre && { color: C.orange }]} numberOfLines={1}>{ev.tag}</Text>
        </View>
      </View>
      {(!!ev.title || !!ev.pre) && (
        <View style={styles.actTitleRow}>
          {!!ev.title && <Text style={styles.actRelTitle} numberOfLines={2}>{ev.title}</Text>}
          {!!ev.pre && (
            <View style={sharedStyles.tinyPill}>
              <Text style={[sharedStyles.tinyPillText, { color: C.orange }]}>{tr('Előzetes')}</Text>
            </View>
          )}
        </View>
      )}
      {hasBody && (
        <Btn style={styles.actToggle} onPress={toggle} activeOpacity={0.7}>
          <Text style={styles.actToggleText}>{open ? T2('Változások elrejtése', 'Hide changes') : T2('Változások', 'Changes')}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={C.muted} />
        </Btn>
      )}
      {hasBody && open && (
        <View style={styles.actNotes}>
          <MiniMd text={ev.body} ctx={ctx} pageLines={700} />
        </View>
      )}
    </GlassCard>
  );
}

const styles = themedStyles(() => ({
  actCard: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },
  actBanner: { width: '100%', aspectRatio: 2.4, borderRadius: 12, marginBottom: 14, backgroundColor: C.gray },
  actHead: { flex: 1, marginLeft: 12, marginRight: 8 },
  actRepoLine: { color: C.text, fontSize: 15.5, lineHeight: 21, fontWeight: '700' },
  actSub: { color: C.muted, fontSize: 12.5, marginTop: 2 },
  actTag: {
    maxWidth: '30%',
    flexShrink: 0,
    borderWidth: 1,
    borderColor: C.blue,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  actTagText: { color: C.blue, fontSize: 12.5, fontWeight: '700' },
  actTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  actRelTitle: { color: C.text, fontSize: 15, lineHeight: 21, fontWeight: '600', flexShrink: 1 },
  actToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingVertical: 4,
  },
  actToggleText: { color: C.soft, fontSize: 13.5, fontWeight: '600' },
  actNotes: { marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderColor: C.gray },
}));
