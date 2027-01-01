import React, { useState, useRef, useEffect } from 'react';
import { View, Text, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OCTO_SPRITE, OCTO_SPRITE_RATIO } from '../assets';
import { FeedCard } from '../components/FeedCard';
import { SetGroup, SetShell } from '../components/SettingsParts';
import { Btn } from '../components/ui/Btn';
import { GH_API, OCTOGIT_REPO } from '../config/constants';
import { OctoGame } from '../game/OctoGame';
import { T2, tr, useLang } from '../i18n/index';
import { repoToFeed } from '../services/githubApi';
import { OCTOGIT_DISCORD_URL } from '../services/updates';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { appVersion } from '../utils/appInfo';
import { openExternal } from '../utils/links';

export function AboutScreen({ visible, onClose, token, starredSet, onToggleStar, onOpenRepo }) {
  useLang();
  const ver = appVersion();
  const [repo, setRepo] = useState(OCTOGIT_REPO);
  const [delta, setDelta] = useState(0);
  const [gameOpen, setGameOpen] = useState(false);
  const verTaps = useRef({ n: 0, t: 0 });
  const onVerTap = () => {
    const now = Date.now();
    const k = verTaps.current;
    k.n = now - k.t > 900 ? 1 : k.n + 1;
    k.t = now;
    if (k.n >= 7) {
      k.n = 0;
      setGameOpen(true);
    }
  };

  useEffect(() => {
    if (!visible) return undefined;
    let dead = false;
    (async () => {
      try {
        const res = await fetch(`${GH_API}/repos/akosdevhu/OctoGit`, {
          headers: {
            Accept: 'application/vnd.github+json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (!res.ok) return;
        const d = await res.json();
        if (!dead && d && d.owner) {
          setRepo({ ...repoToFeed(d), topics: [] });
          setDelta(0);
        }
      } catch (e) {
      }
    })();
    return () => {
      dead = true;
    };
  }, [visible, token]);

  const full = `${repo.owner}/${repo.name}`;
  const starred = !!(starredSet && starredSet.has(full));
  const toggle = (item) => {
    if (!onToggleStar) return;
    onToggleStar(item);
    setDelta((d) => d + (starred ? -1 : 1));
  };

  return (
    <SetShell
      page visible={visible} title={tr('Névjegy')} onClose={onClose} grow>
      <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 26 }}>
        <Image source={OCTO_SPRITE} style={{ width: 84, height: Math.round(84 * OCTO_SPRITE_RATIO) }} resizeMode="contain" />
        <Text style={sharedStyles.profileName}>Octogit</Text>
        <Text style={[sharedStyles.profileLogin, { textAlign: 'center', paddingHorizontal: 32 }]}>
          {T2('Saját GitHub-kliens telefonra.', 'A GitHub client for your phone.')}
        </Text>
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ paddingHorizontal: 16 }}>
        <FeedCard
          item={repo}
          starred={starred}
          delta={delta}
          onToggleStar={toggle}
          onPress={(it) => {
            if (onOpenRepo) onOpenRepo(it);
            else openExternal(it.url).catch(() => {});
          }}
          token={token}
        />
      </View>
      <SetGroup>
        <Btn style={sharedStyles.setRow} activeOpacity={0.6} onPress={() => openExternal(OCTOGIT_DISCORD_URL).catch(() => {})}>
          <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Discord-közösség', 'Discord community')}</Text>
          <Ionicons name="open-outline" size={18} color={C.muted} />
        </Btn>
      </SetGroup>
      <SetGroup>
        <Btn style={sharedStyles.setRow} activeOpacity={1} onPress={onVerTap}>
          <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Verzió', 'Version')}</Text>
          <Text style={{ color: C.muted, fontSize: 15 }}>{ver || '–'}</Text>
        </Btn>
      </SetGroup>
      <OctoGame visible={gameOpen} onClose={() => setGameOpen(false)} token={token} />
    </SetShell>
  );
}