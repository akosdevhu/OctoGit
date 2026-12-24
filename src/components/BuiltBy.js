import React, { useState, useEffect } from 'react';
import { View, Text } from 'react-native';
import { GhAvatar } from './GhAvatar';
import { tr } from '../i18n/index';
import { ghGet } from '../services/githubApi';
import { C } from '../theme/colors';
import { themedStyles } from '../theme/theme';
import { Btn } from './ui/Btn';
import { useGo } from '../navigation/ghNav';

const CONTRIB_CACHE = new Map();

const CONTRIB_WAIT = [];

let CONTRIB_ACTIVE = 0;

function loadContribs(token, owner, name) {
  const key = `${owner}/${name}`;
  if (CONTRIB_CACHE.has(key)) return CONTRIB_CACHE.get(key);
  const p = new Promise((resolve) => {
    const run = () => {
      CONTRIB_ACTIVE += 1;
      ghGet(`/repos/${owner}/${name}/contributors?per_page=5`, token)
        .then(
          (d) =>
            resolve(
              Array.isArray(d)
                ? d
                    .filter((c) => c && c.login && c.avatar_url)
                    .slice(0, 5)
                    .map((c) => ({ login: c.login, avatar: c.avatar_url }))
                : []
            ),
          () => resolve([])
        )
        .then(() => {
          CONTRIB_ACTIVE -= 1;
          const next = CONTRIB_WAIT.shift();
          if (next) next();
        });
    };
    if (CONTRIB_ACTIVE < 4) run();
    else CONTRIB_WAIT.push(run);
  });
  CONTRIB_CACHE.set(key, p);
  return p;
}

export function BuiltBy({ token, owner, name }) {
  const [list, setList] = useState(null);
  const go = useGo();
  useEffect(() => {
    let ok = true;
    loadContribs(token, owner, name).then((l) => {
      if (ok) setList(l);
    });
    return () => {
      ok = false;
    };
  }, [token, owner, name]);
  if (!list || list.length === 0) return null;
  return (
    <View style={styles.builtRow}>
      <Text style={styles.builtLabel}>{tr('Készítők')}</Text>
      {list.map((c) => (
        <Btn key={c.login} onPress={go.user(c.login)} hitSlop={4}>
          <GhAvatar uri={c.avatar} login={c.login} size={22} style={styles.builtAvatar} />
        </Btn>
      ))}
    </View>
  );
}

const styles = themedStyles(() => ({
  builtRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  builtLabel: { color: C.muted, fontSize: 12, marginRight: 8 },
  builtAvatar: { marginRight: 4 },
}));
