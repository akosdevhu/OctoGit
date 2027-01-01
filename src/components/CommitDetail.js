import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, ActivityIndicator, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SetShell } from './SettingsParts';
import { Btn } from './ui/Btn';
import { EmptyText } from './ui/EmptyText';
import { GhAvatar } from './GhAvatar';
import { GlassCard } from './glass/GlassCard';
import { T2 } from '../i18n/index';
import { ghGet } from '../services/githubApi';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { themedStyles } from '../theme/theme';
import { agoStr, fmtDate } from '../utils/format';
import { openExternal } from '../utils/links';

const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace';
const RED = '#f87171';
const MAX_LINES = 300; // ennél hosszabb eltérés a GitHubon nézhető meg

const STATUS = {
  added: ['Új', 'Added'],
  removed: ['Törölve', 'Removed'],
  modified: ['Módosítva', 'Modified'],
  renamed: ['Átnevezve', 'Renamed'],
};

const lineStyle = (l) => (l[0] === '+' ? styles.add : l[0] === '-' ? styles.del : l.startsWith('@@') ? styles.hunk : null);

// Egy módosított fájl: a fejlécre koppintva nyílik le az eltérés.
function FileDiff({ file }) {
  const [open, setOpen] = useState(false);
  const lines = open && file.patch ? file.patch.split('\n') : [];
  const [hu, en] = STATUS[file.status] || [file.status, file.status];
  return (
    <GlassCard as={View} style={sharedStyles.relBox}>
      <Btn style={sharedStyles.relHead} onPress={() => setOpen((v) => !v)}>
        <View style={{ flex: 1 }}>
          <Text style={styles.path}>{file.filename}</Text>
          {!!file.previous_filename && <Text style={styles.meta}>{file.previous_filename} →</Text>}
          <Text style={styles.meta}>
            {T2(hu, en)}
            {'   '}
            <Text style={{ color: C.green }}>+{file.additions}</Text>
            {'  '}
            <Text style={{ color: RED }}>−{file.deletions}</Text>
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={C.muted} />
      </Btn>
      {open && (
        <View style={styles.patch}>
          {file.patch ? (
            <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>
              <View>
                {lines.slice(0, MAX_LINES).map((l, i) => (
                  <Text key={i} style={[styles.line, lineStyle(l)]}>{l || ' '}</Text>
                ))}
              </View>
            </ScrollView>
          ) : (
            <Text style={styles.note}>{T2('Ehhez a fájlhoz nincs megjeleníthető eltérés (pl. bináris vagy túl nagy).', 'No diff to show for this file (binary or too large).')}</Text>
          )}
          {lines.length > MAX_LINES && <Text style={styles.note}>{T2('A többi sor a GitHubon látható.', 'See the remaining lines on GitHub.')}</Text>}
        </View>
      )}
    </GlassCard>
  );
}

// Egy commit részletei külön oldalon: üzenet, szerző, statisztika és a módosított fájlok.
export function CommitDetail({ owner, name, sha, token, onClose }) {
  const [state, setState] = useState({ loading: true, data: null });
  useEffect(() => {
    let alive = true;
    ghGet(`/repos/${owner}/${name}/commits/${sha}`, token)
      .then((data) => alive && setState({ loading: false, data }))
      .catch(() => alive && setState({ loading: false, data: null }));
    return () => {
      alive = false;
    };
  }, [owner, name, sha, token]);

  const c = state.data;
  const meta = (c && c.commit) || {};
  const [title, ...rest] = String(meta.message || '').split('\n');
  const body = rest.join('\n').trim();
  const login = c && c.author && c.author.login;
  const author = login || (meta.author && meta.author.name) || '';
  const date = meta.author && meta.author.date;
  const stats = (c && c.stats) || {};
  const files = (c && c.files) || [];

  return (
    <SetShell page title={String(sha).slice(0, 7)} onClose={onClose} grow={!!c}>
      {state.loading ? (
        <ActivityIndicator color={C.muted} style={{ marginVertical: 28 }} />
      ) : !c ? (
        <EmptyText>{T2('Nem sikerült betölteni a commitot.', 'Could not load the commit.')}</EmptyText>
      ) : (
        <View style={sharedStyles.listPad}>
          <GlassCard as={View} style={[sharedStyles.relBox, styles.head]}>
            <Text style={styles.title} selectable>{title}</Text>
            {!!body && <Text style={styles.body} selectable>{body}</Text>}
            <View style={styles.row}>
              <GhAvatar uri={c.author && c.author.avatar_url} login={author} size={32} />
              <View style={{ flex: 1 }}>
                <Text style={styles.path}>{author}</Text>
                {!!date && <Text style={styles.meta}>{fmtDate(date)} · {agoStr(date)}</Text>}
              </View>
            </View>
            <Text style={styles.sha} selectable>{c.sha}</Text>
            <Text style={styles.meta}>
              {T2(`${files.length} fájl`, `${files.length} files`)}
              {'   '}
              <Text style={{ color: C.green }}>+{stats.additions || 0}</Text>
              {'  '}
              <Text style={{ color: RED }}>−{stats.deletions || 0}</Text>
            </Text>
          </GlassCard>
          {files.map((f) => (
            <FileDiff key={f.filename} file={f} />
          ))}
          {!!c.html_url && (
            <Btn style={[sharedStyles.relBox, sharedStyles.relHead, styles.open]} onPress={() => openExternal(c.html_url).catch(() => {})}>
              <Ionicons name="logo-github" size={17} color={C.text} />
              <Text style={sharedStyles.relTitle}>{T2('Megnyitás a GitHubon', 'Open on GitHub')}</Text>
            </Btn>
          )}
        </View>
      )}
    </SetShell>
  );
}

const styles = themedStyles(() => ({
  head: { padding: 16, gap: 10 },
  title: { color: C.text, fontSize: 17, fontWeight: '800' },
  body: { color: C.soft, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  path: { color: C.text, fontSize: 13.5, fontWeight: '600' },
  meta: { color: C.muted, fontSize: 12.5, marginTop: 2 },
  sha: { color: C.muted, fontSize: 12, fontFamily: MONO },
  patch: { borderTopWidth: 1, borderColor: C.gray, paddingVertical: 8 },
  line: { color: C.soft, fontSize: 11.5, lineHeight: 17, fontFamily: MONO, paddingHorizontal: 12 },
  add: { backgroundColor: 'rgba(46,160,67,0.18)' },
  del: { backgroundColor: 'rgba(248,81,73,0.18)' },
  hunk: { color: C.muted },
  note: { color: C.muted, fontSize: 12.5, paddingHorizontal: 14, paddingVertical: 4 },
  open: { justifyContent: 'center' },
}));
