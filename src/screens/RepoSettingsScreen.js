import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from '../components/AppAlert';
import { SetField, SetGroup, SetShell } from '../components/SettingsParts';
import { Btn } from '../components/ui/Btn';
import { FluidSwitch } from '../components/ui/FluidSwitch';
import { T2, tr, useLang } from '../i18n/index';
import { NAV_GREEN } from '../navigation/CapsuleNav';
import { ghGet, ghSend } from '../services/githubApi';
import { ghDelete } from '../services/githubWrite';
import { sharedStyles } from '../styles/shared';
import { C, GLASS, SQ } from '../theme/colors';
import { ic } from '../theme/icons';

const TOPIC_MAX = 20;

const normTopics = (raw) =>
  String(raw || '')
    .split(/[\s,]+/)
    .map((x) => x.replace(/^#/, '').toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^-+/, '').slice(0, 50))
    .filter(Boolean);

const mergeTopics = (list, raw) => {
  const next = [...list];
  normTopics(raw).forEach((t) => {
    if (!next.includes(t)) next.push(t);
  });
  return next;
};

export function RepoSettingsScreen({ repo, token, onClose, onSaved, onDeleted }) {
  useLang();
  const base = `/repos/${repo.owner}/${repo.name}`;
  const [loading, setLoading] = useState(!!token);
  const [loadErr, setLoadErr] = useState('');
  const [canAdmin, setCanAdmin] = useState(true);
  const orig = useRef({
    name: repo.name, description: repo.desc || '', homepage: '', topics: [], isPrivate: !!repo.isPrivate,
    issues: true, wiki: true, projects: true, archived: false,
  });
  const [name, setName] = useState(repo.name);
  const [desc, setDesc] = useState(repo.desc || '');
  const [homepage, setHomepage] = useState('');
  const [topicList, setTopicList] = useState([]);
  const [topicInput, setTopicInput] = useState('');
  const curRef = useRef(repo.name);
  const [isPrivate, setIsPrivate] = useState(!!repo.isPrivate);
  const [issues, setIssues] = useState(true);
  const [wiki, setWiki] = useState(true);
  const [projects, setProjects] = useState(true);
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState('');

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    ghGet(base, token)
      .then((d) => {
        if (!alive || !d) return;
        const o = {
          name: d.name || repo.name,
          description: d.description || '',
          homepage: d.homepage || '',
          topics: Array.isArray(d.topics) ? d.topics : [],
          isPrivate: !!d.private,
          issues: d.has_issues !== false,
          wiki: d.has_wiki !== false,
          projects: d.has_projects !== false,
          archived: !!d.archived,
        };
        orig.current = o;
        setName(o.name);
        setDesc(o.description);
        setHomepage(o.homepage);
        setTopicList(o.topics);
        setIsPrivate(o.isPrivate);
        setIssues(o.issues);
        setWiki(o.wiki);
        setProjects(o.projects);
        setArchived(o.archived);
        setCanAdmin(!d.permissions || !!d.permissions.admin);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setLoadErr(T2('Nem sikerült betölteni a repó adatait.', 'Could not load the repo details.'));
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [base, token, repo.name]);

  const errText = (e, fallback) => {
    if (e && e.status === 422) return T2('Ilyen nevű repód már van, vagy érvénytelen az adat.', 'A repo with that name already exists, or a value is invalid.');
    if (e && (e.status === 403 || e.status === 404)) return T2('Ehhez nincs jogosultságod, vagy a repó archivált.', 'You do not have permission for this, or the repo is archived.');
    return fallback;
  };
  const topicErr = (e) =>
    e && e.status === 422
      ? T2('Érvénytelen téma: csak kisbetű, szám és kötőjel lehet, legfeljebb 50 karakter.', 'Invalid topic: only lowercase letters, numbers and hyphens, up to 50 characters.')
      : errText(e, T2('A témákat nem sikerült frissíteni.', 'Could not update the topics.'));

  const commitTopics = (raw) => {
    const next = mergeTopics(topicList, raw);
    setTopicInput('');
    if (next.length > TOPIC_MAX) {
      setError(T2('Egy repóhoz legfeljebb 20 téma adható.', 'A repo can have at most 20 topics.'));
      return;
    }
    setError('');
    setTopicList(next);
  };
  const onTopicInput = (t) => {
    if (/[\s,]$/.test(t)) commitTopics(t);
    else setTopicInput(t);
  };
  const removeTopic = (t) => setTopicList((cur) => cur.filter((x) => x !== t));

  const baseNow = () => `/repos/${repo.owner}/${curRef.current}`;
  const doSave = async () => {
    const o = orig.current;
    const clean = name.trim().replace(/\s+/g, '-');
    const names = mergeTopics(topicList, topicInput);
    if (names.length > TOPIC_MAX) {
      setError(T2('Egy repóhoz legfeljebb 20 téma adható.', 'A repo can have at most 20 topics.'));
      return;
    }
    const body = {};
    if (clean !== o.name) body.name = clean;
    if (desc.trim() !== o.description) body.description = desc.trim();
    if (homepage.trim() !== o.homepage) body.homepage = homepage.trim();
    if (isPrivate !== o.isPrivate) body.private = isPrivate;
    if (issues !== o.issues) body.has_issues = issues;
    if (wiki !== o.wiki) body.has_wiki = wiki;
    if (projects !== o.projects) body.has_projects = projects;
    if (archived !== o.archived) body.archived = archived;
    const topicsChanged = names.join(' ') !== o.topics.join(' ');
    setBusy(true);
    setError('');
    let patched = false;
    try {
      const oldRef = { owner: repo.owner, name: curRef.current };
      if (!token) {
        onSaved(oldRef, { name: clean, desc: desc.trim(), isPrivate, url: `https://github.com/${repo.owner}/${clean}` });
      } else {
        if (Object.keys(body).length) {
          const d = await ghSend('PATCH', baseNow(), token, body);
          patched = true;
          const saved = {
            name: (d && d.name) || clean,
            desc: d ? d.description || '' : desc.trim(),
            isPrivate: d ? !!d.private : isPrivate,
            url: (d && d.html_url) || `https://github.com/${repo.owner}/${clean}`,
          };
          curRef.current = saved.name;
          orig.current = { ...o, name: saved.name, description: desc.trim(), homepage: homepage.trim(), isPrivate, issues, wiki, projects, archived };
          onSaved(oldRef, saved);
        }
        if (topicsChanged) {
          const t = await ghSend('PUT', `${baseNow()}/topics`, token, { names });
          const got = t && Array.isArray(t.names) ? t.names : names;
          orig.current = { ...orig.current, topics: got };
          setTopicList(got);
        }
      }
      onClose();
    } catch (e) {
      const msg = patched ? topicErr(e) : errText(e, T2('Nem sikerült menteni.', 'Could not save.'));
      setError(patched ? `${T2('A beállítások mentve, de: ', 'Settings saved, but: ')}${msg}` : msg);
      setBusy(false);
    }
  };

  const save = () => {
    if (busy || loading) return;
    if (!name.trim()) {
      setError(T2('Adj nevet a repónak.', 'Give the repo a name.'));
      return;
    }
    if (orig.current.isPrivate && !isPrivate) {
      appAlert(
        T2('Publikussá teszed?', 'Make it public?'),
        T2('A repó tartalma bárki számára látható lesz.', 'Anyone will be able to see the repo contents.'),
        [
          { text: tr('Mégse'), style: 'cancel' },
          { text: T2('Publikussá tesz', 'Make public'), style: 'destructive', onPress: doSave },
        ]
      );
      return;
    }
    doSave();
  };

  const doDelete = async () => {
    if (confirm.trim() !== curRef.current || busy) return;
    setBusy(true);
    setError('');
    try {
      if (token) await ghDelete(baseNow(), token);
      onDeleted({ owner: repo.owner, name: curRef.current });
      onClose();
    } catch (e) {
      setError(
        e && (e.status === 403 || e.status === 404)
          ? T2('A repót nem lehet törölni: a tokenednek nincs törlési jogosultsága (delete_repo). Töröld a GitHubon, vagy jelentkezz be újra.', 'The repo could not be deleted: your token lacks the delete_repo permission. Delete it on GitHub, or sign in again.')
          : T2('Nem sikerült törölni a repót.', 'Could not delete the repo.')
      );
      setBusy(false);
    }
  };

  const off = busy || loading || !canAdmin;
  const swRow = (label, value, onChange) => (
    <View style={sharedStyles.setRow}>
      <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{label}</Text>
      <FluidSwitch value={value} onValueChange={onChange} disabled={off} />
    </View>
  );

  return (
    <SetShell
      title={T2('Repó beállításai', 'Repo settings')}
      onClose={onClose}
      right={
        <View style={[sharedStyles.setTopBtn, { minWidth: 92, alignItems: 'flex-end' }]}>
          <Btn style={[styles.saveBtn, off && { opacity: 0.4 }]} onPress={save} activeOpacity={0.8} disabled={off}>
            {busy ? (
              <ActivityIndicator size="small" color={NAV_GREEN} />
            ) : (
              <Text style={styles.saveBtnText}>{T2('Mentés', 'Save')}</Text>
            )}
          </Btn>
        </View>
      }
    >
      <View style={sharedStyles.setGroupWrap}>
        <View style={[sharedStyles.setGroup, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }]}>
          <View style={sharedStyles.cardIcon}>
            <Ionicons
              name={isPrivate ? 'lock-closed-outline' : 'book-outline'}
              size={20}
              color={ic(isPrivate ? 'lock-closed-outline' : 'book-outline')}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.cardOwner} numberOfLines={1}>{repo.owner}</Text>
            <Text style={{ color: C.text, fontSize: 20, fontWeight: '800', marginTop: 2 }} numberOfLines={1}>{curRef.current}</Text>
          </View>
        </View>
      </View>
      {loading && <ActivityIndicator style={{ marginVertical: 16 }} color={C.soft} />}
      {!!loadErr && <Text style={[sharedStyles.formError, { paddingHorizontal: 30, marginBottom: 12 }]}>{loadErr}</Text>}
      {!loading && !canAdmin && (
        <Text style={[sharedStyles.setFooter, { marginHorizontal: 30, marginBottom: 12 }]}>
          {T2('Ehhez a repóhoz nincs adminisztrátori jogosultságod, ezért nem módosíthatod.', 'You do not have admin access to this repo, so you cannot change it.')}
        </Text>
      )}
      <SetGroup title={T2('Általános', 'General')}>
        <SetField label={T2('Név', 'Name')} value={name} onChangeText={(t) => { setName(t); setError(''); }} placeholder={tr('Repó neve')} autoCapitalize="none" editable={!off} />
        <SetField label={T2('Leírás', 'Description')} value={desc} onChangeText={setDesc} placeholder={T2('Rövid leírás', 'Short description')} multiline editable={!off} />
        <SetField label={T2('Weboldal', 'Website')} value={homepage} onChangeText={setHomepage} placeholder="https://" keyboardType="url" autoCapitalize="none" editable={!off} />
      </SetGroup>
      <SetGroup
        title={T2('Témák', 'Topics')}
        footer={T2('A témák a github.com-on is megjelennek a repó oldalán. Kisbetű, szám és kötőjel lehet, legfeljebb 20 téma.', 'Topics also show on the repo page on github.com. Lowercase letters, numbers and hyphens, up to 20 topics.')}
      >
        <View style={{ padding: 14, gap: 10 }}>
          {topicList.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {topicList.map((t) => (
                <Btn key={t} style={styles.topicPill} onPress={() => removeTopic(t)} disabled={off} activeOpacity={0.7}>
                  <Text style={styles.topicPillText} numberOfLines={1}>{t}</Text>
                  <Ionicons name="close" size={13} color="#79b8ff" />
                </Btn>
              ))}
            </View>
          )}
          <View style={sharedStyles.rowCenter}>
            <TextInput
              style={[sharedStyles.setInput, { flex: 1 }]}
              value={topicInput}
              onChangeText={onTopicInput}
              onSubmitEditing={() => commitTopics(topicInput)}
              placeholder={T2('Új téma, pl. react-native', 'New topic, e.g. react-native')}
              placeholderTextColor={C.dim}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              blurOnSubmit={false}
              editable={!off}
              selectionColor={C.soft}
            />
            <Btn
              style={[styles.topicAddBtn, (off || !topicInput.trim()) && { opacity: 0.4 }]}
              onPress={() => commitTopics(topicInput)}
              disabled={off || !topicInput.trim()}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={17} color={ic('add')} />
              <Text style={sharedStyles.linkBtnText}>{T2('Hozzáad', 'Add')}</Text>
            </Btn>
          </View>
        </View>
      </SetGroup>
      <SetGroup
        title={T2('Láthatóság', 'Visibility')}
        footer={T2('Az archivált repó csak olvasható: nem lehet bele push-olni, és nem lehet issue-t nyitni.', 'An archived repo is read-only: you cannot push to it or open issues.')}
      >
        {swRow(tr('Privát repó'), isPrivate, setIsPrivate)}
        {swRow(T2('Archivált', 'Archived'), archived, setArchived)}
      </SetGroup>
      <SetGroup title={T2('Funkciók', 'Features')}>
        {swRow('Issues', issues, setIssues)}
        {swRow('Wiki', wiki, setWiki)}
        {swRow('Projects', projects, setProjects)}
      </SetGroup>
      {!!error && <Text style={[sharedStyles.formError, { paddingHorizontal: 30, marginTop: -4, marginBottom: 16 }]}>{error}</Text>}
      <SetGroup
        title={T2('Veszélyzóna', 'Danger zone')}
        footer={T2('A törlés végleges: a repó, a kódja, az issue-k és a pull requestek is elvesznek. A megerősítéshez írd be a repó nevét.', 'Deleting is permanent: the repo, its code, issues and pull requests are lost. Type the repo name to confirm.')}
      >
        <SetField label={T2('Megerősítés', 'Confirm')} value={confirm} onChangeText={setConfirm} placeholder={curRef.current} autoCapitalize="none" editable={!off} />
        <Btn
          style={[sharedStyles.setRow, { justifyContent: 'center', opacity: confirm.trim() === curRef.current && !off ? 1 : 0.4 }]}
          onPress={doDelete}
          activeOpacity={0.6}
          disabled={confirm.trim() !== curRef.current || off}
        >
          <Ionicons name="trash-outline" size={18} color="#ff6b6b" />
          <Text style={{ color: '#ff6b6b', fontSize: 15, fontWeight: '700' }}>{T2('Repó törlése', 'Delete repo')}</Text>
        </Btn>
      </SetGroup>
    </SetShell>
  );
}

const styles = StyleSheet.create({
  saveBtn: {
    backgroundColor: C.btn,
    ...GLASS,
    borderRadius: SQ,
    paddingHorizontal: 16,
    height: 36,
    minWidth: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { color: '#4ade80', fontSize: 15, lineHeight: 18, fontWeight: '700', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  topicPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(56,139,253,0.15)',
    borderRadius: SQ,
    paddingHorizontal: 11,
    paddingVertical: 6,
    maxWidth: '100%',
  },
  topicPillText: { color: '#79b8ff', fontSize: 13, fontWeight: '600', flexShrink: 1 },
  topicAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.btn,
    ...GLASS,
    borderRadius: SQ,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
