import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, TextInput, ActivityIndicator, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SetShell } from './SettingsParts';
import { Btn } from './ui/Btn';
import { T2 } from '../i18n/index';
import { FS } from '../lib/optional';
import { ghGet } from '../services/githubApi';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { themedStyles } from '../theme/theme';
import { fmtSize } from '../utils/format';
import { encPath } from '../utils/path';
import { GlassCard } from './glass/GlassCard';

// Vágólap: npx expo install expo-clipboard (utána új build kell). Ha nincs a buildben, a megosztás ablak nyílik meg.
let ClipboardLib = null;

try {
  ClipboardLib = require('expo-clipboard');
} catch (e) {
  ClipboardLib = null;
}

export const ORION_PURPLE = '#8957e5';

// Az alapértelmezett képmappa a repón belül. A lapon repónként átírható, és az app megjegyzi.
const DEFAULT_DIR = 'screenshots';
const IMG_RE = /\.(png|jpe?g|webp|gif)$/i;
const ICON_RE = /^icon\.(png|jpe?g|webp)$/i;
const CATEGORIES = ['Utility', 'Productivity', 'Development', 'Media', 'Social', 'Music', 'Browsers', 'Health', 'Gaming'];

// Kategória-találgatás a repó témái (topics), neve és leírása alapján. A lap megnyitásakor ez lesz az alapérték, de bármikor átírható.
// Egyezés esetén a téma (topic) 3, a név 2, a leírás 1 pontot ér; a legtöbb pontot kapó kategória nyer, találat nélkül Utility.
const CATEGORY_HINTS = {
  Gaming: ['game', 'games', 'gaming', 'puzzle', 'arcade', 'emulator', 'chess', 'sudoku', 'platformer', 'roguelike', 'minecraft', 'játék'],
  Music: ['music', 'mp3', 'lyrics', 'spotify', 'playlist', 'synth', 'guitar', 'zene'],
  Media: ['video', 'movie', 'anime', 'photo', 'gallery', 'camera', 'wallpaper', 'manga', 'comic', 'podcast', 'streaming', 'media', 'film'],
  Browsers: ['browser', 'webview', 'adblock', 'böngésző'],
  Health: ['health', 'fitness', 'workout', 'sleep', 'meditation', 'calorie', 'diet', 'medical', 'yoga'],
  Social: ['social', 'messenger', 'messaging', 'chat', 'mastodon', 'fediverse', 'reddit', 'twitter', 'telegram', 'matrix', 'forum'],
  Development: ['github', 'gitlab', 'git', 'developer', 'devtools', 'editor', 'terminal', 'ssh', 'debug', 'json', 'regex', 'repository', 'programming'],
  Productivity: ['notes', 'notepad', 'todo', 'task', 'tasks', 'calendar', 'planner', 'writing', 'reminder', 'document', 'pdf', 'scanner', 'habit', 'timer', 'productivity', 'organizer'],
};

function guessCategory(repo) {
  const norm = (t) =>
    ` ${String(t || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z0-9áéíóöőúüű]+/g, ' ')} `;
  const sources = [
    [(repo.topics || []).map(norm).join(' '), 3],
    [norm(repo.name), 2],
    [norm(repo.description), 1],
  ];
  let best = 'Utility';
  let top = 0;
  Object.keys(CATEGORY_HINTS).forEach((cat) => {
    let score = 0;
    CATEGORY_HINTS[cat].forEach((kw) => {
      sources.forEach(([text, w]) => {
        if (text.includes(` ${kw} `)) score += w;
      });
    });
    if (score > top) {
      top = score;
      best = cat;
    }
  });
  return best;
}

const PREF_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_orion.json` : null;

async function loadDirs() {
  if (!PREF_FILE) return {};
  try {
    const info = await FS.getInfoAsync(PREF_FILE);
    if (!info.exists) return {};
    const v = JSON.parse(await FS.readAsStringAsync(PREF_FILE));
    return v && typeof v === 'object' ? v : {};
  } catch (e) {
    return {};
  }
}

async function saveDir(repoKey, dir) {
  if (!PREF_FILE) return;
  try {
    const all = await loadDirs();
    all[repoKey] = dir;
    await FS.writeAsStringAsync(PREF_FILE, JSON.stringify(all));
  } catch (e) {
    // a mentés nem létfontosságú
  }
}

const cleanDir = (d) => String(d || '').trim().replace(/^\/+|\/+$/g, '');

const slug = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const rawLink = (owner, name, branch, path) => `https://raw.githubusercontent.com/${owner}/${name}/${encPath(branch)}/${encPath(path)}`;

// Hiányzó fájl nem hiba, csak üres eredmény.
const readText = async (owner, name, token, path) => {
  try {
    const t = await ghGet(`/repos/${owner}/${name}/contents/${encPath(path)}`, token, true);
    return typeof t === 'string' ? t : '';
  } catch (e) {
    return '';
  }
};

// Appnév, csomagnév és ikon: Expo projektnél az app.json / app.config, natív projektnél a build.gradle.
async function readAppMeta(owner, name, token) {
  const meta = { appName: '', packageName: '', icon: '' };
  const json = await readText(owner, name, token, 'app.json');
  if (json) {
    try {
      const v = JSON.parse(json);
      const app = v.expo || v;
      meta.appName = app.name || app.displayName || '';
      meta.packageName = (app.android && app.android.package) || '';
      meta.icon = typeof app.icon === 'string' ? app.icon.replace(/^\.?\//, '') : '';
    } catch (e) {
      // hibás JSON: megyünk tovább a többi forrásra
    }
  }
  const sources = [
    ['app.config.js', /package\s*:\s*['"]([\w.]+)['"]/],
    ['app.config.ts', /package\s*:\s*['"]([\w.]+)['"]/],
    ['android/app/build.gradle', /applicationId\s*=?\s*['"]([\w.]+)['"]/],
    ['android/app/build.gradle.kts', /applicationId\s*=\s*"([\w.]+)"/],
    ['app/build.gradle', /applicationId\s*=?\s*['"]([\w.]+)['"]/],
    ['app/build.gradle.kts', /applicationId\s*=\s*"([\w.]+)"/],
  ];
  for (let i = 0; i < sources.length && !meta.packageName; i++) {
    const m = (await readText(owner, name, token, sources[i][0])).match(sources[i][1]);
    if (m) meta.packageName = m[1];
  }
  return meta;
}

async function collect(owner, name, token, dir) {
  const repo = await ghGet(`/repos/${owner}/${name}`, token);
  const branch = repo.default_branch || 'main';

  let folderMissing = false;
  let items = [];
  try {
    const list = await ghGet(`/repos/${owner}/${name}/contents/${encPath(dir)}?ref=${encodeURIComponent(branch)}`, token);
    if (Array.isArray(list)) items = list.filter((f) => f.type === 'file' && IMG_RE.test(f.name));
    else folderMissing = true;
  } catch (e) {
    if (e && e.status === 404) folderMissing = true;
    else throw e;
  }
  items.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const iconFile = items.find((f) => ICON_RE.test(f.name));
  const screenshots = items.filter((f) => f !== iconFile).map((f) => ({ name: f.name, url: rawLink(owner, name, branch, f.path) }));

  const all = await ghGet(`/repos/${owner}/${name}/releases?per_page=30`, token);
  const time = (r) => Date.parse(r.published_at || r.created_at) || 0;
  const published = (Array.isArray(all) ? all : []).filter((r) => !r.draft).sort((a, b) => time(b) - time(a));
  const rel = published.find((r) => !r.prerelease) || published[0] || null;
  const apks = rel ? (rel.assets || []).filter((a) => /\.apk$/i.test(a.name)) : [];
  const apk = apks.find((a) => /universal/i.test(a.name)) || apks[0] || null;

  const meta = await readAppMeta(owner, name, token);
  const icon = iconFile
    ? rawLink(owner, name, branch, iconFile.path)
    : meta.icon
    ? rawLink(owner, name, branch, meta.icon)
    : (repo.owner && repo.owner.avatar_url) || '';

  return {
    repo,
    branch,
    folderMissing,
    screenshots,
    rel,
    apks,
    apk,
    icon,
    iconIsAvatar: !iconFile && !meta.icon,
    appName: meta.appName || repo.name || name,
    packageName: meta.packageName,
    guessedCategory: guessCategory(repo),
  };
}

function CopyRow({ id, label, value, copied, onCopy, onChange, multiline, first }) {
  const done = copied === id;
  return (
    <View style={[styles.row, !first && styles.rowSep]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        {onChange ? (
          <TextInput
            style={styles.input}
            value={value}
            onChangeText={onChange}
            placeholder={T2('Írd be…', 'Type here…')}
            placeholderTextColor={C.dim}
            multiline={multiline}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
          />
        ) : (
          <Text style={styles.value} selectable>{value || '–'}</Text>
        )}
      </View>
      <Btn style={[sharedStyles.miniBtn, !value && { opacity: 0.35 }]} onPress={() => !!value && onCopy(id, value)}>
        <Ionicons name={done ? 'checkmark' : 'copy-outline'} size={17} color={done ? C.green : C.text} />
      </Btn>
    </View>
  );
}

function Group({ title, children }) {
  return (
    <View style={sharedStyles.setGroupWrap}>
      {!!title && <Text style={sharedStyles.setGroupTitle}>{title}</Text>}
      <GlassCard as={View} style={sharedStyles.setGroup}>{children}</GlassCard>
    </View>
  );
}

export function OrionSheet({ owner, name, token, onClose }) {
  const repoKey = `${owner}/${name}`;
  const [dir, setDir] = useState(DEFAULT_DIR);
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const alive = useRef(true);
  const seq = useRef(0);
  const timer = useRef(null);

  const load = useCallback(
    async (folder) => {
      const my = ++seq.current;
      const d = cleanDir(folder) || DEFAULT_DIR;
      setDir(d);
      setLoading(true);
      setError('');
      try {
        const res = await collect(owner, name, token, d);
        if (!alive.current || my !== seq.current) return;
        setData(res);
        // Frissítéskor a kézzel átírt mezők megmaradnak.
        setForm(
          (prev) =>
            prev || {
              name: res.appName,
              id: slug(res.appName),
              description: res.repo.description || '',
              packageName: res.packageName,
              category: res.guessedCategory,
              releaseKeyword: res.apk && /universal/i.test(res.apk.name) ? 'universal' : 'apk',
              author: (res.repo.owner && res.repo.owner.login) || owner,
            }
        );
      } catch (e) {
        if (!alive.current || my !== seq.current) return;
        setData(null);
        setError(
          e && e.status
            ? T2(`Nem sikerült lekérni az adatokat (HTTP ${e.status}).`, `Could not load the data (HTTP ${e.status}).`)
            : T2('Nem sikerült lekérni az adatokat. Ellenőrizd az internetkapcsolatot.', 'Could not load the data. Check your internet connection.')
        );
      } finally {
        if (alive.current && my === seq.current) setLoading(false);
      }
    },
    [owner, name, token]
  );

  useEffect(() => {
    alive.current = true;
    loadDirs().then((all) => alive.current && load(all[repoKey] || DEFAULT_DIR));
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
    };
  }, [load, repoKey]);

  const reload = () => {
    saveDir(repoKey, cleanDir(dir) || DEFAULT_DIR);
    load(dir);
  };

  const copy = async (id, text) => {
    try {
      if (ClipboardLib && ClipboardLib.setStringAsync) {
        await ClipboardLib.setStringAsync(text);
        if (!alive.current) return;
        setCopied(id);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => alive.current && setCopied(''), 1500);
        return;
      }
    } catch (e) {
      // ha a vágólap nem megy, marad a megosztás
    }
    Share.share({ message: text }).catch(() => {});
  };

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const repoUrl = (data && data.repo.html_url) || `https://github.com/${owner}/${name}`;
  const shotUrls = data ? data.screenshots.map((s) => s.url) : [];

  // Pontosan az Orion Store beküldési formátuma.
  const json =
    data && form
      ? JSON.stringify(
          [
            {
              name: form.name,
              id: form.id,
              description: form.description,
              icon: data.icon,
              repoUrl,
              githubRepo: repoKey,
              gitlabRepo: '',
              gitlabDomain: '',
              codebergRepo: '',
              releaseKeyword: form.releaseKeyword,
              packageName: form.packageName,
              category: form.category,
              author: form.author,
              downloadUrl: '',
              screenshots: shotUrls,
              platform: 'Android',
            },
          ],
          null,
          2
        )
      : '';

  const warnings = [];
  if (data) {
    if (data.repo.private) warnings.push(T2('A repó privát: a linkek mások számára nem működnek. Beküldés előtt tedd nyilvánossá.', 'The repo is private: the links will not work for others. Make it public before submitting.'));
    if (data.folderMissing) warnings.push(T2(`Nincs „${dir}” mappa a(z) ${data.branch} ágon.`, `There is no “${dir}” folder on the ${data.branch} branch.`));
    else if (!data.screenshots.length) warnings.push(T2(`A(z) „${dir}” mappában nincs képernyőkép.`, `There are no screenshots in “${dir}”.`));
    if (!data.rel) warnings.push(T2('Még nincs közzétett kiadás.', 'There is no published release yet.'));
    else if (!data.apk) warnings.push(T2(`A(z) ${data.rel.tag_name} kiadásban nincs APK fájl.`, `Release ${data.rel.tag_name} has no APK file.`));
    else if (data.rel.prerelease) warnings.push(T2('Csak előzetes kiadás van, ennek az APK-ja látszik.', 'There is only a pre-release, so its APK is shown.'));
    if (data.apks.length > 1) warnings.push(T2('Több APK van a kiadásban. Ellenőrizd, hogy a kulcsszó a megfelelőre illik-e.', 'The release has several APKs. Check that the keyword matches the right one.'));
    if (form && !form.packageName) warnings.push(T2('A csomagnevet nem találtam, írd be kézzel.', 'Package name not found, type it in.'));
    if (data.iconIsAvatar) warnings.push(T2(`Nincs app ikon, a profilképed látszik helyette. Tegyél egy icon.png fájlt a(z) „${dir}” mappába.`, `No app icon, your avatar is used instead. Put an icon.png into “${dir}”.`));
  }

  const rowProps = { copied, onCopy: copy };

  return (
    <SetShell title="Orion Store" onClose={onClose}>
      <Group title={T2('Képek mappája a repóban', 'Image folder in the repo')}>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={dir}
            onChangeText={setDir}
            onSubmitEditing={reload}
            placeholder={DEFAULT_DIR}
            placeholderTextColor={C.dim}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            returnKeyType="done"
          />
          <Btn style={styles.loadBtn} onPress={reload}>
            <Text style={styles.loadText}>{T2('Betöltés', 'Load')}</Text>
          </Btn>
        </View>
      </Group>
      <Text style={styles.hint}>
        {T2('Ide tedd az app képernyőképeit. Az icon.png nevű fájl lesz az ikon.', 'Put the app screenshots here. A file named icon.png becomes the icon.')}
      </Text>

      {loading && <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />}
      {!!error && <Text style={[sharedStyles.formError, styles.pad]}>{error}</Text>}

      {!loading && !!data && !!form && (
        <View>
          {warnings.length > 0 && (
            <View style={styles.warnBox}>
              {warnings.map((w) => (
                <View key={w} style={styles.warnRow}>
                  <Ionicons name="warning-outline" size={16} color="#d29922" />
                  <Text style={styles.warnText}>{w}</Text>
                </View>
              ))}
            </View>
          )}

          <Group title={T2('Legújabb verzió', 'Latest version')}>
            <CopyRow {...rowProps} first id="ver" label={T2('Verzió', 'Version')} value={(data.rel && data.rel.tag_name) || ''} />
            {data.apks.map((a) => (
              <View key={a.id}>
                <CopyRow {...rowProps} id={`apk${a.id}`} label={`${a.name}  ·  ${fmtSize(a.size || 0)}`} value={a.browser_download_url || ''} />
                {!!a.digest && <CopyRow {...rowProps} id={`sha${a.id}`} label="SHA-256" value={String(a.digest).replace(/^sha256:/, '')} />}
              </View>
            ))}
            <CopyRow {...rowProps} id="relurl" label={T2('Kiadás oldala', 'Release page')} value={(data.rel && data.rel.html_url) || ''} />
          </Group>

          <Group title={T2('App adatai', 'App details')}>
            <CopyRow {...rowProps} first id="name" label={T2('Név', 'Name')} value={form.name} onChange={set('name')} />
            <CopyRow {...rowProps} id="id" label={T2('Azonosító (id)', 'ID')} value={form.id} onChange={set('id')} />
            <CopyRow {...rowProps} id="desc" label={T2('Leírás (angolul ajánlott)', 'Description (English recommended)')} value={form.description} onChange={set('description')} multiline />
            <CopyRow {...rowProps} id="pkg" label={T2('Csomagnév', 'Package name')} value={form.packageName} onChange={set('packageName')} />
            <CopyRow {...rowProps} id="cat" label={T2('Kategória (automatikus, átírható)', 'Category (auto-detected, editable)')} value={form.category} onChange={set('category')} />
            <View style={styles.chips}>
              {CATEGORIES.map((c) => (
                <Btn key={c} style={[sharedStyles.seg, form.category === c && sharedStyles.segOn]} onPress={() => set('category')(c)}>
                  <Text style={sharedStyles.segText}>{c}</Text>
                </Btn>
              ))}
            </View>
            {form.category === data.guessedCategory ? (
              <Text style={styles.catHint}>
                {T2('Automatikusan kitalálva a repó témái, neve és leírása alapján. Bármikor átállíthatod.', 'Auto-detected from the repo topics, name and description. You can change it any time.')}
              </Text>
            ) : (
              <Btn onPress={() => set('category')(data.guessedCategory)}>
                <Text style={styles.catHint}>
                  {T2(`Vissza az automatikusra: ${data.guessedCategory}`, `Reset to auto: ${data.guessedCategory}`)}
                </Text>
              </Btn>
            )}
            <CopyRow {...rowProps} id="author" label={T2('Szerző', 'Author')} value={form.author} onChange={set('author')} />
            <CopyRow {...rowProps} id="kw" label={T2('APK kulcsszó', 'Release keyword')} value={form.releaseKeyword} onChange={set('releaseKeyword')} />
            <CopyRow {...rowProps} id="repo" label={T2('Repó linkje', 'Repository URL')} value={repoUrl} />
            <CopyRow {...rowProps} id="full" label={T2('GitHub repó', 'GitHub repo')} value={repoKey} />
            <CopyRow {...rowProps} id="platform" label={T2('Platform', 'Platform')} value="Android" />
          </Group>

          <Group title={T2('Képek', 'Images')}>
            <CopyRow {...rowProps} first id="icon" label={T2('Ikon', 'Icon')} value={data.icon} />
            {data.screenshots.map((s) => (
              <CopyRow {...rowProps} key={s.url} id={s.url} label={s.name} value={s.url} />
            ))}
          </Group>

          <View style={styles.pad}>
            {shotUrls.length > 1 && (
              <Btn style={sharedStyles.cmpGhost} onPress={() => copy('allshots', shotUrls.join('\n'))}>
                <Text style={sharedStyles.cmpGhostText}>
                  {copied === 'allshots' ? T2('Kimásolva', 'Copied') : T2('Összes képlink másolása', 'Copy all image links')}
                </Text>
              </Btn>
            )}
            <Btn style={styles.jsonBtn} onPress={() => copy('json', json)}>
              <Ionicons name={copied === 'json' ? 'checkmark' : 'copy-outline'} size={18} color="#fff" />
              <Text style={styles.jsonText}>
                {copied === 'json' ? T2('Kimásolva', 'Copied') : T2('Teljes beküldési JSON másolása', 'Copy full submission JSON')}
              </Text>
            </Btn>
            <Text style={styles.footer}>
              {T2('A beküldést az Orion Store app beküldő űrlapján add le, oda másold be az adatokat.', 'Submit through the form in the Orion Store app and paste these details there.')}
            </Text>
          </View>
        </View>
      )}
    </SetShell>
  );
}

const styles = themedStyles(() => ({
  pad: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  rowSep: { borderTopWidth: 1, borderColor: C.gray },
  label: { color: C.muted, fontSize: 12, marginBottom: 3 },
  value: { color: C.text, fontSize: 13.5, lineHeight: 19 },
  input: { color: C.text, fontSize: 14, padding: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 14, paddingBottom: 10 },
  catHint: { color: C.muted, fontSize: 12, paddingHorizontal: 14, paddingBottom: 10, marginTop: -2 },
  loadBtn: { backgroundColor: ORION_PURPLE, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14 },
  loadText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  hint: { color: C.muted, fontSize: 12.5, paddingHorizontal: 30, marginTop: -14, marginBottom: 18 },
  warnBox: { marginHorizontal: 16, marginBottom: 18, padding: 12, gap: 8, borderRadius: 14, borderWidth: 1, borderColor: '#d29922' },
  warnRow: { flexDirection: 'row', gap: 8 },
  warnText: { flex: 1, color: C.text, fontSize: 13, lineHeight: 18 },
  jsonBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: ORION_PURPLE, borderRadius: 14, padding: 14, marginTop: 10 },
  jsonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  footer: { color: C.muted, fontSize: 12.5, marginTop: 10, textAlign: 'center' },
}));