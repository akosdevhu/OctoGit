import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, ActivityIndicator, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from '../components/AppAlert';
import { SetField, SetGroup, SetShell } from '../components/SettingsParts';
import { Btn } from '../components/ui/Btn';
import { FluidSwitch } from '../components/ui/FluidSwitch';
import { T2, tr, useLang } from '../i18n/index';
import { ghGet, ghSend } from '../services/githubApi';
import { ghDelete } from '../services/githubWrite';
import { adminErr, getSecurity, listBranches, setActions, setAlerts, setFixes, transferRepo } from '../services/repoAdmin';
import { CollaboratorsScreen, KeysScreen, LabelsScreen, VariablesScreen, WebhooksScreen } from './repoSettings/ManageLists';
import { PagesScreen, ProtectionScreen } from './repoSettings/ProtectionPages';
import { sharedStyles } from '../styles/shared';
import { C, GLASS, SQ } from '../theme/colors';
import { ic } from '../theme/icons';
import { themedStyles } from '../theme/theme';
import { GlassCard } from '../components/glass/GlassCard';
import { RepoIcon } from '../components/RepoIcon';
import { moveRepoIcon, pickRepoIcon, pickRepoIconFile, setRepoIconAuto, setRepoIconNone, useRepoIcon } from '../storage/repoIcons';
import { HeadTextBtn, headHeight } from '../components/glass/GlassTop';

const TOPIC_MAX = 20;

// A PATCH /repos végponttal módosítható logikai beállítások: [API kulcs, alapérték, címke, csoport]
const FLAGS = [
  ['has_discussions', false, () => T2('Discussions (viták)', 'Discussions'), 'feat'],
  ['is_template', false, () => T2('Sablon repó', 'Template repository'), 'feat'],
  ['web_commit_signoff_required', false, () => T2('Webes commit aláírás (sign-off) kötelező', 'Require sign-off on web commits'), 'feat'],
  ['allow_squash_merge', true, () => T2('Squash merge engedélyezése', 'Allow squash merging'), 'merge'],
  ['allow_merge_commit', true, () => T2('Merge commit engedélyezése', 'Allow merge commits'), 'merge'],
  ['allow_rebase_merge', true, () => T2('Rebase merge engedélyezése', 'Allow rebase merging'), 'merge'],
  ['allow_auto_merge', false, () => T2('Automatikus egyesítés engedélyezése', 'Allow auto-merge'), 'merge'],
  ['delete_branch_on_merge', false, () => T2('Ág törlése egyesítés után', 'Delete branch after merge'), 'merge'],
  ['allow_update_branch', false, () => T2('Ág frissítésének javaslata a PR-en', 'Always suggest updating PR branches'), 'merge'],
];
const flagsFrom = (d) => {
  const o = {};
  FLAGS.forEach(([k, def]) => {
    o[k] = d && d[k] !== undefined && d[k] !== null ? !!d[k] : def;
  });
  return o;
};
const ssFrom = (d) => {
  const a = d && d.security_and_analysis;
  if (!a) return null;
  return {
    secret: !!(a.secret_scanning && a.secret_scanning.status === 'enabled'),
    push: !!(a.secret_scanning_push_protection && a.secret_scanning_push_protection.status === 'enabled'),
    has: { secret: !!a.secret_scanning, push: !!a.secret_scanning_push_protection },
  };
};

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
    x: flagsFrom(null), ss: null, sec: null, defBranch: '',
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
  const [x, setX] = useState(() => flagsFrom(null));
  const [ss, setSs] = useState(null);
  const [sec, setSec] = useState(null);
  const [defBranch, setDefBranch] = useState('');
  const [branches, setBranches] = useState([]);
  const [sub, setSub] = useState(null);
  const [newOwner, setNewOwner] = useState('');
  const icon = useRepoIcon(repo.owner, curRef.current, orig.current.isPrivate);
  const chooseIcon = (pick) =>
    pick(repo.owner, curRef.current).catch((e) =>
      appAlert(
        T2('Nem sikerült', 'That did not work'),
        e && e.message === 'noperm'
          ? T2('Engedélyezd a képekhez való hozzáférést a telefon beállításaiban.', 'Allow photo access in your phone settings.')
          : e && e.message === 'type'
          ? T2('Ez a fájltípus nem támogatott.', 'This file type is not supported.')
          : T2('A képet nem sikerült beállítani.', 'Could not set the picture.')
      )
    );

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
          x: flagsFrom(d),
          ss: ssFrom(d),
          sec: null,
          defBranch: d.default_branch || '',
        };
        orig.current = o;
        setX(o.x);
        setSs(o.ss);
        setDefBranch(o.defBranch);
        setName(o.name);
        setDesc(o.description);
        setHomepage(o.homepage);
        setTopicList(o.topics);
        setIsPrivate(o.isPrivate);
        setIssues(o.issues);
        setWiki(o.wiki);
        setProjects(o.projects);
        setArchived(o.archived);
        const admin = !d.permissions || !!d.permissions.admin;
        setCanAdmin(admin);
        setLoading(false);
        if (admin) {
          getSecurity(repo.owner, d.name || repo.name, token)
            .then((sc) => {
              if (!alive) return;
              orig.current = { ...orig.current, sec: sc };
              setSec(sc);
            })
            .catch(() => {});
          listBranches(repo.owner, d.name || repo.name, token)
            .then((b) => alive && setBranches(b))
            .catch(() => {});
        }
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
    FLAGS.forEach(([k]) => {
      if (x[k] !== o.x[k]) body[k] = x[k];
    });
    if (defBranch && defBranch !== o.defBranch) body.default_branch = defBranch;
    if (ss && o.ss && (ss.secret !== o.ss.secret || ss.push !== o.ss.push)) {
      body.security_and_analysis = {};
      if (o.ss.has.secret && ss.secret !== o.ss.secret) body.security_and_analysis.secret_scanning = { status: ss.secret ? 'enabled' : 'disabled' };
      if (o.ss.has.push && ss.push !== o.ss.push) body.security_and_analysis.secret_scanning_push_protection = { status: ss.push ? 'enabled' : 'disabled' };
    }
    const topicsChanged = names.join(' ') !== o.topics.join(' ');
    setBusy(true);
    setError('');
    let patched = false;
    let stage = 'main';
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
          moveRepoIcon(repo.owner, curRef.current, saved.name);
          curRef.current = saved.name;
          orig.current = { ...o, name: saved.name, description: desc.trim(), homepage: homepage.trim(), isPrivate, issues, wiki, projects, archived, x, ss: ss ? { ...ss } : o.ss, defBranch: defBranch || o.defBranch };
          onSaved(oldRef, saved);
        }
        if (topicsChanged) {
          stage = 'topics';
          const t = await ghSend('PUT', `${baseNow()}/topics`, token, { names });
          const got = t && Array.isArray(t.names) ? t.names : names;
          orig.current = { ...orig.current, topics: got };
          setTopicList(got);
          patched = true;
        }
        const so = orig.current.sec;
        if (sec && so) {
          stage = 'security';
          const nm = curRef.current;
          if (sec.alertsKnown && sec.alerts !== so.alerts) await setAlerts(repo.owner, nm, token, sec.alerts);
          if (sec.fixesKnown && sec.fixes !== so.fixes) await setFixes(repo.owner, nm, token, sec.fixes);
          if (sec.actions !== null && so.actions !== null && sec.actions !== so.actions) await setActions(repo.owner, nm, token, sec.actions);
        }
      }
      onClose();
    } catch (e) {
      const msg = stage === 'topics' ? topicErr(e) : stage === 'security' ? adminErr(e, T2('A biztonsági beállításokat nem sikerült frissíteni.', 'Could not update the security settings.')) : errText(e, T2('Nem sikerült menteni.', 'Could not save.'));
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

  const doTransfer = () => {
    const to = newOwner.trim().replace(/^@/, '');
    if (!to || busy) return;
    appAlert(
      T2('Átruházod a repót?', 'Transfer the repo?'),
      T2(`A(z) ${curRef.current} repó átkerül ide: ${to}. Ezután már nem te leszel a tulajdonosa.`, `${curRef.current} will be transferred to ${to}. You will no longer be its owner.`),
      [
        { text: tr('Mégse'), style: 'cancel' },
        {
          text: T2('Átruházás', 'Transfer'),
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            setError('');
            try {
              await transferRepo(repo.owner, curRef.current, token, to);
              onDeleted({ owner: repo.owner, name: curRef.current });
              onClose();
            } catch (e) {
              setError(adminErr(e, T2('Nem sikerült átruházni a repót.', 'Could not transfer the repo.')));
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const off = busy || loading || !canAdmin;
  const flag = (g) =>
    FLAGS.filter((f) => f[3] === g).map(([k, , label]) => (
      <React.Fragment key={k}>{swRow(label(), !!x[k], (v) => setX((c) => ({ ...c, [k]: v })))}</React.Fragment>
    ));
  const secRow = (label, value, on) => swRow(label, value, on);
  const live = !!token && !loading && canAdmin;
  const subRepo = { owner: repo.owner, name: curRef.current };
  const NAV = [
    ['collab', 'people-outline', T2('Munkatársak', 'Collaborators')],
    ['protect', 'shield-checkmark-outline', T2('Ágvédelem', 'Branch protection')],
    ['pages', 'globe-outline', 'GitHub Pages'],
    ['hooks', 'link-outline', 'Webhooks'],
    ['keys', 'key-outline', T2('Deploy kulcsok', 'Deploy keys')],
    ['vars', 'code-slash-outline', T2('Actions változók', 'Actions variables')],
    ['labels', 'pricetag-outline', T2('Címkék', 'Labels')],
  ];
  const closeSub = () => setSub(null);
  const swRow = (label, value, onChange) => (
    <View style={sharedStyles.setRow}>
      <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{label}</Text>
      <FluidSwitch value={value} onValueChange={onChange} disabled={off} />
    </View>
  );

  return (
    <>
    <SetShell
      title={T2('Repó beállításai', 'Repo settings')}
      onClose={onClose}
      right={
        <View style={[sharedStyles.setTopBtn, { minWidth: 92, alignItems: 'flex-end', height: headHeight() }]}>
          <HeadTextBtn style={styles.saveBtn} off={off} onPress={save} activeOpacity={0.8}>
            {busy ? (
              <ActivityIndicator size="small" color={C.accent} />
            ) : (
              <Text style={styles.saveBtnText}>{T2('Mentés', 'Save')}</Text>
            )}
          </HeadTextBtn>
        </View>
      }
    >
      <View style={sharedStyles.setGroupWrap}>
        <GlassCard as={View} style={[sharedStyles.setGroup, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }]}>
          <View style={sharedStyles.cardIcon}>
            <RepoIcon owner={repo.owner} name={curRef.current} isPrivate={isPrivate} size={20} fill />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.cardOwner} numberOfLines={1}>{repo.owner}</Text>
            <Text style={{ color: C.text, fontSize: 20, fontWeight: '800', marginTop: 2 }} numberOfLines={1}>{curRef.current}</Text>
          </View>
        </GlassCard>
      </View>
      {loading && <ActivityIndicator style={{ marginVertical: 16 }} color={C.soft} />}
      {!!loadErr && <Text style={[sharedStyles.formError, { paddingHorizontal: 30, marginBottom: 12 }]}>{loadErr}</Text>}
      {!loading && !canAdmin && (
        <Text style={[sharedStyles.setFooter, { marginHorizontal: 30, marginBottom: 12 }]}>
          {T2('Ehhez a repóhoz nincs adminisztrátori jogosultságod, ezért nem módosíthatod.', 'You do not have admin access to this repo, so you cannot change it.')}
        </Text>
      )}
      {!orig.current.isPrivate && (
      <SetGroup
        title={T2('Ikon', 'Icon')}
        footer={T2('Automatikus módban a repóban talált icon nevű képfájl jelenik meg. A választás azonnal érvénybe lép, csak ezen a telefonon látszik, a GitHubra nem töltődik fel.', 'In automatic mode the image file named icon found in the repo is shown. The choice applies right away, only on this phone, and is not uploaded to GitHub.')}
      >
        {[
          ['auto', T2('Automatikus (a repóból)', 'Automatic (from the repo)'), () => setRepoIconAuto(repo.owner, curRef.current)],
          ['custom', T2('Saját kép a galériából', 'My picture from the gallery'), () => chooseIcon(pickRepoIcon)],
          ['file', T2('Saját kép fájlból', 'My picture from a file'), () => chooseIcon(pickRepoIconFile)],
          ['none', T2('Alapértelmezett ikon', 'Default icon'), () => setRepoIconNone(repo.owner, curRef.current)],
        ].map(([mode, label, onPress]) => (
          <Btn key={mode} style={sharedStyles.setRow} onPress={onPress} activeOpacity={0.6} accessibilityState={{ selected: icon.mode === mode }}>
            <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{label}</Text>
            {icon.mode === mode && <Ionicons name="checkmark" size={20} color={C.green} />}
          </Btn>
        ))}
      </SetGroup>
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
        {flag('feat')}
      </SetGroup>
      {live && branches.length > 1 && (
        <SetGroup title={T2('Alapértelmezett ág', 'Default branch')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingVertical: 10 }}>
            {branches.map((b) => (
              <Btn key={b} style={[styles.topicAddBtn, defBranch === b && { backgroundColor: 'rgba(56,139,253,0.25)' }, { maxWidth: 220 }]} onPress={() => setDefBranch(b)} disabled={off} activeOpacity={0.7}>
                <Text style={sharedStyles.linkBtnText} numberOfLines={1}>{b}</Text>
              </Btn>
            ))}
          </ScrollView>
        </SetGroup>
      )}
      {live && <SetGroup title={T2('Pull request egyesítés', 'Pull request merging')}>{flag('merge')}</SetGroup>}
      {live && (sec || ss) && (
        <SetGroup
          title={T2('Biztonság és Actions', 'Security and Actions')}
          footer={T2('Egyes funkciók (pl. secret scanning) csak publikus repónál vagy fizetős csomaggal érhetők el.', 'Some features (e.g. secret scanning) are only available for public repos or on a paid plan.')}
        >
          {sec && sec.alertsKnown && secRow(T2('Dependabot riasztások', 'Dependabot alerts'), sec.alerts, (v) => setSec((c) => ({ ...c, alerts: v })))}
          {sec && sec.fixesKnown && secRow(T2('Automatikus biztonsági javítások', 'Dependabot security updates'), sec.fixes, (v) => setSec((c) => ({ ...c, fixes: v })))}
          {ss && ss.has.secret && secRow('Secret scanning', ss.secret, (v) => setSs((c) => ({ ...c, secret: v })))}
          {ss && ss.has.push && secRow(T2('Push védelem (secret scanning)', 'Secret scanning push protection'), ss.push, (v) => setSs((c) => ({ ...c, push: v })))}
          {sec && sec.actions !== null && secRow('GitHub Actions', sec.actions, (v) => setSec((c) => ({ ...c, actions: v })))}
        </SetGroup>
      )}
      {live && (
        <SetGroup title={T2('További beállítások', 'More settings')} footer={T2('Ezek a módosítások azonnal életbe lépnek, nem kell hozzájuk a Mentés.', 'These changes apply immediately; no need to press Save.')}>
          {NAV.map(([k, icon, label]) => (
            <Btn key={k} style={sharedStyles.setRow} activeOpacity={0.6} onPress={() => setSub(k)} disabled={busy}>
              <Ionicons name={icon} size={19} color={ic(icon)} />
              <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{label}</Text>
              <Ionicons name="chevron-forward" size={16} color={C.muted} />
            </Btn>
          ))}
        </SetGroup>
      )}
      {!!error && <Text style={[sharedStyles.formError, { paddingHorizontal: 30, marginTop: -4, marginBottom: 16 }]}>{error}</Text>}
      <SetGroup
        title={T2('Veszélyzóna', 'Danger zone')}
        footer={T2('A törlés végleges: a repó, a kódja, az issue-k és a pull requestek is elvesznek. A megerősítéshez írd be a repó nevét.', 'Deleting is permanent: the repo, its code, issues and pull requests are lost. Type the repo name to confirm.')}
      >
        {!!token && (
          <SetField label={T2('Új tulajdonos', 'New owner')} value={newOwner} onChangeText={setNewOwner} placeholder={T2('Felhasználó vagy szervezet', 'User or organization')} autoCapitalize="none" editable={!off} />
        )}
        {!!token && (
          <Btn
            style={[sharedStyles.setRow, { justifyContent: 'center', opacity: newOwner.trim() && !off ? 1 : 0.4 }]}
            onPress={doTransfer}
            activeOpacity={0.6}
            disabled={!newOwner.trim() || off}
          >
            <Ionicons name="swap-horizontal-outline" size={18} color={C.red} />
            <Text style={{ color: C.red, fontSize: 15, fontWeight: '700' }}>{T2('Repó átruházása', 'Transfer repo')}</Text>
          </Btn>
        )}
        <SetField label={T2('Megerősítés', 'Confirm')} value={confirm} onChangeText={setConfirm} placeholder={curRef.current} autoCapitalize="none" editable={!off} />
        <Btn
          style={[sharedStyles.setRow, { justifyContent: 'center', opacity: confirm.trim() === curRef.current && !off ? 1 : 0.4 }]}
          onPress={doDelete}
          activeOpacity={0.6}
          disabled={confirm.trim() !== curRef.current || off}
        >
          <Ionicons name="trash-outline" size={18} color={C.red} />
          <Text style={{ color: C.red, fontSize: 15, fontWeight: '700' }}>{T2('Repó törlése', 'Delete repo')}</Text>
        </Btn>
      </SetGroup>
    </SetShell>
    {sub === 'collab' && <CollaboratorsScreen repo={subRepo} token={token} onClose={closeSub} />}
    {sub === 'hooks' && <WebhooksScreen repo={subRepo} token={token} onClose={closeSub} />}
    {sub === 'keys' && <KeysScreen repo={subRepo} token={token} onClose={closeSub} />}
    {sub === 'vars' && <VariablesScreen repo={subRepo} token={token} onClose={closeSub} />}
    {sub === 'labels' && <LabelsScreen repo={subRepo} token={token} onClose={closeSub} />}
    {sub === 'protect' && <ProtectionScreen repo={subRepo} token={token} branches={branches} defaultBranch={defBranch} onClose={closeSub} />}
    {sub === 'pages' && <PagesScreen repo={subRepo} token={token} branches={branches} defaultBranch={defBranch} onClose={closeSub} />}
    </>
  );
}

const styles = themedStyles(() => ({
  saveBtn: {
    backgroundColor: C.btn,
    ...GLASS,
    borderRadius: SQ,
    paddingHorizontal: 16,
    height: 40,
    minWidth: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { color: C.green, fontSize: 15, lineHeight: 18, fontWeight: '700', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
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
}));
