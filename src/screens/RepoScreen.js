import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { View, Text, TextInput, ScrollView, Platform, ActivityIndicator, Keyboard, Dimensions, Animated, Easing, StatusBar } from 'react-native';
import { RepoPagesContext, SlideModal, withSlide } from '../components/PageModal';
import { Ionicons } from '@expo/vector-icons';
import { starRepo, unstarRepo } from '../../github';
import { AddMenu } from '../components/AddMenu';
import { MorphIcon, OpenMenuContext } from '../components/ui/MorphIcon';
import { FileMenu } from '../components/FileMenu';
import { MoveDialog } from '../components/MoveDialog';
import { deleteFile, moveFile, listDirs } from '../services/fileOps';
import { RepoSettingsScreen } from './RepoSettingsScreen';
import { useMe } from './thread/shared';
import { onDataChanged, refreshSoon } from '../utils/dataEvents';
import { appAlert } from '../components/AppAlert';
import { isDemoImg } from '../components/DemoBanner';
import { PullScroll } from '../components/PullScroll';
import { NetImage } from '../components/ui/NetImage';
import { ORION_PURPLE, OrionSheet } from '../components/OrionSheet';
import { CommitList } from '../components/CommitList';
import { ReleaseDetail, ReleaseRow, ReleasesBox } from '../components/ReleaseParts';
import { StarButton } from '../components/StarButton';
import { WatchSwipe } from '../components/WatchSwipe';
import { applyMdFormat, HistoryBtns, MdDock, useTextHistory } from '../components/editor/MdEditor';
import { Btn } from '../components/ui/Btn';
import {
  FILE_MAX_BYTES,
  FILE_MAX_CHARS,
  FILES_PREVIEW,
  GH_API,
  IMG_EXT,
  MD_EXT,
  MONO,
} from '../config/constants';
import { AText } from '../i18n/hooks';
import { T2, tr } from '../i18n/index';
import { FileImage } from '../markdown/FileImage';
import { loadRepoImage } from '../markdown/images';
import { GhReadme } from '../markdown/renderBlocks';
import { GhLinkContext, parseGhUrl } from '../navigation/ghLinkContext';
import { useGhLinks } from '../navigation/ghLinks';
import { OwnerScreen } from './OwnerScreen';
import { lazyScreen } from '../utils/lazyScreen';
import { RepoComposer } from './RepoComposer';
import { getIssueTemplates } from '../services/issueTemplates';
import { ThreadComposer } from './thread/ThreadComposer';
import { ThreadList } from './thread/ThreadList';
import { ThreadScreen } from './thread/ThreadScreen';
import { isDemoRepo } from '../services/demo/demoData';
import { ghGet, ghSend, unwatchRepo, watchRepo } from '../services/githubApi';
import { trackRepoView } from '../storage/views';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { fromBase64, toBase64 } from '../utils/base64';
import { errText } from '../utils/errors';
import { fmt } from '../utils/format';
import { openExternal } from '../utils/links';
import { encPath, parentDir, resolveRepoPath } from '../utils/path';
import { escRe } from '../utils/text';
import { noBorders, themedStyles } from '../theme/theme';
import { ListInput } from '../components/editor/ListInput';
import { GhNavContext, makeGo } from '../navigation/ghNav';
import { Wallpaper } from '../components/Wallpaper';
import { GlassCard } from '../components/glass/GlassCard';
import { FlatRimContext } from '../components/glass/LiquidShine';
import { GlassTop, HeadBtn, glassTopHeight, liquidHead, useBackdropName } from '../components/glass/GlassTop';
import { ListBackdrop } from '../components/glass/ListBackdrop';

// Lusta betöltés: a csillagozók listája maga is repó- és profilképernyőket nyit, így nincs körkörös import.
const ProfileListScreen = lazyScreen(() => require('./ProfileListScreen').ProfileListScreen);

function RepoScreenBase({ repo, token, onClose, starredSet, onToggleStar, fromOwner, onRepoSaved, onRepoDeleted }) {
  const { owner, name } = repo || {};
  const me = useMe();
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Az issue sablonokat előre letöltjük, hogy az „új issue” gombnál ne kelljen rájuk várni.
  useEffect(() => {
    if (owner && name) getIssueTemplates(owner, name, token);
  }, [owner, name, token]);
  useEffect(() => {
    trackRepoView(owner, name);
  }, [owner, name]);
  const gh = useGhLinks();
  const go = useMemo(() => makeGo(gh.open), [gh.open]);
  const [info, setInfo] = useState(null);
  const [path, setPath] = useState('');
  const [entries, setEntries] = useState([]);
  const [readme, setReadme] = useState(null);
  const [releases, setReleases] = useState([]);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rawView, setRawView] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const draftHist = useTextHistory(draft, setDraft);
  const [commitMsg, setCommitMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState('');
  const [relView, setRelView] = useState(null);
  const [filesView, setFilesView] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [fileMenu, setFileMenu] = useState(null); // { entry, anchor }
  const [moving, setMoving] = useState(null); // az áthelyezendő fájl
  const [busyPath, setBusyPath] = useState('');
  const [composer, setComposer] = useState(null);
  const [orionOpen, setOrionOpen] = useState(false);
  const [thread, setThread] = useState(null);
  const [listView, setListView] = useState(null);
  const [cnt, setCnt] = useState({ issue: null, pr: null });
  const [commitsOpen, setCommitsOpen] = useState(false);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [starsOpen, setStarsOpen] = useState(false);
  const [forksOpen, setForksOpen] = useState(false);
  const [branchesOpen, setBranchesOpen] = useState(false);
  const [branches, setBranches] = useState(null);
  const [branchesLoading, setBranchesLoading] = useState(false);
  const [branchesErr, setBranchesErr] = useState('');
  const brSeq = useRef(0);
  const [brMounted, setBrMounted] = useState(false);
  // 0 = csukva, 1 = nyitva: ez hajtja a nyíl forgását és a sorok beúszását.
  const brProg = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(brProg, {
      toValue: branchesOpen ? 1 : 0,
      duration: branchesOpen ? 520 : 220,
      easing: branchesOpen ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [branchesOpen, brProg]);
  const [starLocal, setStarLocal] = useState(null);
  const [starBase, setStarBase] = useState(null);
  const { watchedSet: ctxWatched, onToggleWatch: ctxToggleWatch } = React.useContext(GhLinkContext);
  const [watchApi, setWatchApi] = useState(null);
  const [watchLocal, setWatchLocal] = useState(null);
  const [watchSwiping, setWatchSwiping] = useState(false);
  const initialStarred = useRef(!!(starredSet && starredSet.has(`${owner}/${name}`)));
  useEffect(() => {
    if (!token || !owner || !name) return undefined;
    let ok = true;
    ghGet(`/repos/${owner}/${name}/subscription`, token)
      .then((d) => {
        if (ok) setWatchApi(!!(d && d.subscribed && !d.ignored));
      })
      .catch((e) => {
        if (ok && e && e.status === 404) setWatchApi(false);
      });
    return () => {
      ok = false;
    };
  }, [token, owner, name]);
  const plusRef = useRef(null);
  const relPos = useRef({});
  const segY = useRef({});
  const seq = useRef(0);
  const rseq = useRef(0);
  const actions = useRef({});
  const scrollRef = useRef(null);
  const [editMode, setEditMode] = useState('write');
  // A kijelölés csak a formázó gombok megnyomásakor kell, ezért ref: a kurzor mozgatása nem rajzolja újra a képernyőt.
  const editSelRef = useRef({ start: 0, end: 0 });
  const setEditSel = (v) => {
    editSelRef.current = v;
  };
  const [editForceSel, setEditForceSel] = useState(null);
  const editRef = useRef(null);
  const editAlive = useRef(true);
  useEffect(() => {
    editAlive.current = true;
    return () => {
      editAlive.current = false;
    };
  }, []);
  const [kbPad, setKbPad] = useState(0);
  const wrapRef = useRef(null);
  // Liquid Glass módban nincs fejlécsáv: a tartalom a lebegő üvegelemek mögött görög.
  const liquid = liquidHead();
  const backdrop = useBackdropName();
  const headTop = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 52;
  const topInsetRef = useRef(0);
  const scrollYRef = useRef(0);
  const viewHRef = useRef(0);
  const editBlockY = useRef(0);
  const editInputY = useRef(0);
  const editWrapY = useRef(0);
  const editInputW = useRef(0);
  const kbTopRef = useRef(null);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const timers = [];
    const measure = () => {
      const w = wrapRef.current;
      const top = kbTopRef.current;
      if (!w || !w.measureInWindow) return;
      if (top == null) {
        setKbPad(0);
        return;
      }
      w.measureInWindow((x, y, wd, h) => {
        if (kbTopRef.current == null) return;
        setKbPad(Math.max(0, Math.round(y + h - kbTopRef.current)));
      });
    };
    const clear = () => {
      while (timers.length) clearTimeout(timers.pop());
    };
    const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      const c = e.endCoordinates || {};
      kbTopRef.current = c.screenY != null ? c.screenY : Dimensions.get('screen').height - (c.height || 0);
      clear();
      [0, 150, 400].forEach((ms) => timers.push(setTimeout(measure, ms)));
    });
    const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      kbTopRef.current = null;
      clear();
      setKbPad(0);
    });
    return () => {
      clear();
      a.remove();
      b.remove();
    };
  }, []);

  const ensureCaretVisible = useCallback((text, caret) => {
    const sc = scrollRef.current;
    const vh = viewHRef.current;
    if (!sc || !vh) return;
    const charW = 12.5 * 0.6;
    const cpl = Math.max(10, Math.floor(((editInputW.current || 300) - 24) / charW));
    const before = String(text).slice(0, Math.max(0, caret)).split('\n');
    let lines = 0;
    for (let i = 0; i < before.length; i++) {
      lines += i === before.length - 1 ? Math.floor(before[i].length / cpl) + 1 : Math.max(1, Math.ceil(before[i].length / cpl));
    }
    const caretY = editBlockY.current + editWrapY.current + editInputY.current + 12 + (lines - 1) * 18;
    const y = scrollYRef.current;
    if (caretY + 18 + 28 > y + vh) sc.scrollTo({ y: Math.max(0, caretY + 18 + 28 - vh), animated: false });
    else if (caretY - 28 < y + topInsetRef.current) sc.scrollTo({ y: Math.max(0, caretY - 28 - topInsetRef.current), animated: false });
  }, []);

  const loadDir = useCallback(
    async (p) => {
      const id = ++seq.current;
      setLoading(true);
      setError('');
      setFile(null);
      setEditing(false);
      setRelView(null);
      setFilesView(false);
      // A README a fájllistával egyszerre töltődik. A tartalma már az első válaszban benne van (1 MB-ig).
      if (p === '') {
        const rid = ++rseq.current;
        ghGet(`/repos/${owner}/${name}/readme`, token)
          .then(async (meta) => {
            const t =
              meta.encoding === 'base64' && meta.content
                ? fromBase64(meta.content)
                : String(await ghGet(`/repos/${owner}/${name}/contents/${encPath(meta.path)}`, token, true));
            if (rid === rseq.current)
              setReadme({ name: meta.name, path: meta.path, text: t.slice(0, FILE_MAX_CHARS), full: t.length <= FILE_MAX_CHARS });
          })
          .catch(() => rid === rseq.current && setReadme(null));
      }
      try {
        const list = await ghGet(`/repos/${owner}/${name}/contents/${encPath(p)}`, token);
        if (id !== seq.current) return;
        const arr = (Array.isArray(list) ? list : []).slice().sort((a, b) => {
          if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
        setEntries(arr);
        setPath(p);
      } catch (e) {
        if (id === seq.current) setError(errText(e));
      } finally {
        if (id === seq.current) setLoading(false);
      }
    },
    [owner, name, token]
  );

  useEffect(() => {
    if (!repo) return undefined;
    setInfo(null);
    setBranchesOpen(false);
    setBrMounted(false);
    brProg.setValue(0);
    setBranches(null);
    setBranchesErr('');
    brSeq.current += 1;
    setPath('');
    setEntries([]);
    setReadme(null);
    // A már egyszer látott kiadások azonnal megjelennek, a friss lista a háttérben jön.
    const relKey = `${token}|${owner}/${name}`;
    const cachedRel = relCache.get(relKey);
    setReleases(cachedRel || []);
    setRelView(null);
    setOrionOpen(false);
    setFile(null);
    setEditing(false);
    loadDir('');
    let alive = true;
    ghGet(`/repos/${owner}/${name}`, token)
      .then((d) => alive && setInfo(d))
      .catch(() => {});
    let fullRel = false;
    if (!cachedRel) {
      // Gyors előzetes kérés: a legfrissebb kiadás hamarabb látszik, mint a teljes lista.
      ghGet(`/repos/${owner}/${name}/releases?per_page=1`, token)
        .then((d) => alive && !fullRel && Array.isArray(d) && setReleases(d))
        .catch(() => {});
    }
    ghGet(`/repos/${owner}/${name}/releases?per_page=20`, token)
      .then((d) => {
        if (!alive) return;
        const l = Array.isArray(d) ? d : [];
        fullRel = true;
        relCache.set(relKey, l);
        setReleases(l);
        if (repo.relId && l.some((r) => r.id === repo.relId)) setRelView({ all: true, id: repo.relId });
        else if (repo.relTag && l.some((r) => r.tag_name === repo.relTag)) {
          const hit = l.find((r) => r.tag_name === repo.relTag);
          setRelView({ all: true, id: hit.id });
        } else if (repo.relAll) {
          setRelView({ all: true });
        } else if (repo.relLatest) {
          const lr = l.find((r) => !r.prerelease && !r.draft) || l[0];
          if (lr) setRelView({ all: true, id: lr.id });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
      seq.current++;
      rseq.current++;
    };
  }, [repo, owner, name, token, loadDir]);

  useEffect(() => {
    if (!token || !owner || !name) return undefined;
    let ok = true;
    fetch(`${GH_API}/user/starred/${owner}/${name}`, {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
    })
      .then((r) => {
        if (!ok) return;
        if (r.status === 204) setStarBase(true);
        else if (r.status === 404) setStarBase(false);
      })
      .catch(() => {});
    return () => {
      ok = false;
    };
  }, [token, owner, name]);

  const loadCounts = useCallback(() => {
    if (!owner || !name) return;
    ['issue', 'pr'].forEach((k) => {
      ghGet(`/search/issues?q=${encodeURIComponent(`repo:${owner}/${name} is:${k} is:open`)}&per_page=1`, token)
        .then((d) => setCnt((c) => ({ ...c, [k]: d && d.total_count != null ? d.total_count : null })))
        .catch(() => {});
    });
  }, [owner, name, token]);

  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  const openFile = async (entry) => {
    const id = ++seq.current;
    setEditing(false);
    setRelView(null);
    setSaveErr('');
    setRawView(false);
    const base = { name: entry.name, path: entry.path };
    setLoading(true);
    setError('');
    const show = (f) => {
      setFile(f);
      return f;
    };
    try {
      if (IMG_EXT.test(entry.name)) {
        const uri = await loadRepoImage(owner, name, entry.path, token);
        return id === seq.current ? show({ ...base, kind: 'image', uri }) : null;
      }
      if (entry.size > FILE_MAX_BYTES) {
        return id === seq.current ? show({ ...base, kind: 'other', msg: 'A fájl túl nagy az előnézethez.' }) : null;
      }
      const t = String(await ghGet(`/repos/${owner}/${name}/contents/${encPath(entry.path)}`, token, true));
      if (id !== seq.current) return null;
      if (t.indexOf('\u0000') !== -1) {
        return show({ ...base, kind: 'other', msg: 'Ez a fájl nem szöveges, nem jeleníthető meg.' });
      } else {
        return show({
          ...base,
          kind: 'text',
          text: t.slice(0, FILE_MAX_CHARS),
          full: t.length <= FILE_MAX_CHARS,
          msg: t.length > FILE_MAX_CHARS ? 'A fájl eleje látszik.' : '',
        });
      }
    } catch (e) {
      if (id === seq.current) setError(errText(e));
    } finally {
      if (id === seq.current) setLoading(false);
    }
    return null;
  };

  const openPath = async (p) => {
    if (!p) {
      loadDir('');
      return;
    }
    const id = ++seq.current;
    setLoading(true);
    setError('');
    try {
      const j = await ghGet(`/repos/${owner}/${name}/contents/${encPath(p)}`, token);
      if (id !== seq.current) return;
      if (Array.isArray(j)) loadDir(p);
      else openFile({ name: j.name, path: j.path, size: j.size });
    } catch (e) {
      if (id === seq.current) {
        setError(errText(e));
        setLoading(false);
      }
    }
  };

  const handleLink = (href, dir) => {
    const h = String(href || '').trim();
    if (!h || h.startsWith('#')) return;
    const im = h.match(new RegExp(`^https?://github\\.com/${escRe(owner)}/${escRe(name)}/(?:issues|pull)/(\\d+)`, 'i'));
    if (im) {
      setThread({ number: Number(im[1]) });
      return;
    }
    let rel = null;
    const m = h.match(new RegExp(`^https?://github\\.com/${escRe(owner)}/${escRe(name)}/(?:blob|tree)/[^/]+/(.+)$`, 'i'));
    if (m) rel = resolveRepoPath(m[1], '');
    else if (!/^[a-z][a-z0-9+.-]*:/i.test(h) && !h.startsWith('//')) rel = resolveRepoPath(h, dir);
    if (rel === null) {
      const pt = parseGhUrl(h.startsWith('//') ? `https:${h}` : h);
      if (pt && pt.type === 'repo' && !pt.extra && pt.owner.toLowerCase() === String(owner).toLowerCase() && pt.name.toLowerCase() === String(name).toLowerCase()) return;
      gh.open(h).catch(() => {});
    } else actions.current.openPath(rel);
  };
  actions.current = { openPath };

  // Linkből érkezve rögtön a kért fájlra / mappára vagy az issue-listára ugrunk.
  useEffect(() => {
    if (!repo) return;
    if (repo.initialPath) actions.current.openPath(repo.initialPath);
    if (repo.list) setListView(repo.list);
  }, [repo]);

  const demoWrite = !token && isDemoRepo(owner, name);
  const canPush = !!(info && info.permissions && info.permissions.push && (token || demoWrite));
  const showPlus = (!!token || demoWrite) && (relView ? canPush : true);
  // Beállítások: csak a repó tulajdonosának. A GitHub a személyes repón csak a tulajdonosnak ad admin jogot
  // (szervezeti repónál az adminnak), ezért ez nem függ attól, hogy a saját felhasználónk már betöltődött-e.
  const isOwner =
    !!token &&
    !!info &&
    (!!(info.permissions && info.permissions.admin) ||
      (!!me && String(owner).toLowerCase() === String(me).toLowerCase()));
  // Csak a repó főoldalán (nem mappában, fájlban, a Fájlok vagy a kiadások nézetben).
  const showSettings = isOwner && !relView && !file && !filesView && !path;

  const applyEditFormat = (k) => {
    draftHist.mark();
    const r = applyMdFormat(draft, editSelRef.current, k);
    setDraft(r.text);
    setEditSel({ start: r.start, end: r.end });
    setEditForceSel({ start: r.start, end: r.end });
    setTimeout(() => editAlive.current && setEditForceSel(null), 200);
    if (editRef.current && editRef.current.focus) editRef.current.focus();
  };

  const beginEdit = (f) => {
    draftHist.reset(f.text || '');
    setDraft(f.text || '');
    setEditSel({ start: 0, end: 0 });
    setCommitMsg(`Update ${f.name}`);
    setSaveErr('');
    setEditMode('write');
    setEditing(true);
  };

  const openReadme = (edit) => {
    if (!readme) return;
    const f = { name: readme.name, path: readme.path, kind: 'text', text: readme.text, full: readme.full, msg: '' };
    seq.current++;
    setFile(f);
    setRawView(false);
    if (edit) beginEdit(f);
    else setEditing(false);
  };

  // Mentés előtt mindig rákérdezünk, hogy véletlenül ne kerüljön commit a repóba.
  const save = () => {
    if (!file || saving) return;
    appAlert(T2('Biztosan mented?', 'Save changes?'), T2(`A(z) ${file.path} módosítása commitként felkerül a GitHubra.`, `Changes to ${file.path} will be committed to GitHub.`), [
      { text: T2('Mégse', 'Cancel'), style: 'cancel' },
      { text: T2('Mentés', 'Save'), onPress: commitEdit },
    ]);
  };

  const commitEdit = async () => {
    if (!file || saving) return;
    setSaving(true);
    setSaveErr('');
    try {
      const cur = await ghGet(`/repos/${owner}/${name}/contents/${encPath(file.path)}`, token);
      const body = {
        message: commitMsg.trim() || `Update ${file.name}`,
        content: toBase64(draft),
        sha: cur.sha,
      };
      if (info && info.default_branch) body.branch = info.default_branch;
      await ghSend('PUT', `/repos/${owner}/${name}/contents/${encPath(file.path)}`, token, body);
      setFile({ ...file, text: draft });
      if (readme && readme.path === file.path) setReadme({ ...readme, text: draft.slice(0, FILE_MAX_CHARS) });
      setEditing(false);
      refreshSoon();
    } catch (e) {
      setSaveErr(
        e && (e.status === 409 || e.status === 422)
          ? 'A fájl közben megváltozott a GitHubon. Lépj ki, nyisd meg újra, és szerkeszd újra.'
          : e && (e.status === 403 || e.status === 404)
          ? 'Nincs írási jogod ehhez a repóhoz (vagy a belépési token nem engedi a módosítást).'
          : 'Nem sikerült menteni. Ellenőrizd az internetkapcsolatot.'
      );
    } finally {
      setSaving(false);
    }
  };

  const openFilesView = () => {
    setFilesView(true);
    if (scrollRef.current) scrollRef.current.scrollTo({ y: 0, animated: false });
  };

  const openMenu = () => {
    const show = (a) => {
      setMenuAnchor(a);
      setMenuOpen(true);
    };
    if (plusRef.current && plusRef.current.measureInWindow) {
      plusRef.current.measureInWindow((x, y, w, h) => show({ x, y, w, h }));
    } else show(null);
  };

  const pickKind = (k) => {
    setMenuOpen(false);
    if (k === 'issue' || k === 'pr') setComposer({ kind: k });
    else setComposer({ kind: k, dir: file ? parentDir(file.path) : path });
  };

  const refreshRepo = async () => {
    if (editing) return;
    const tasks = [];
    if (file) tasks.push(openFile({ name: file.name, path: file.path }));
    else if (!relView && !filesView) tasks.push(loadDir(path));
    tasks.push(
      ghGet(`/repos/${owner}/${name}`, token)
        .then((d) => setInfo(d))
        .catch(() => {})
    );
    tasks.push(
      ghGet(`/repos/${owner}/${name}/releases?per_page=20`, token)
        .then((d) => setReleases(Array.isArray(d) ? d : []))
        .catch(() => {})
    );
    loadCounts();
    await Promise.all(tasks);
  };

  const pendingRel = useRef(null);
  const pathNow = useRef('');
  pathNow.current = path;
  const quietRef = useRef(null);
  // Csendes (jelző nélküli) frissítés: a megnyitott nézetet nem zárja be, és nem villantja fel a töltésjelzőt.
  quietRef.current = () => {
    if (!owner || !name) return;
    ghGet(`/repos/${owner}/${name}`, token)
      .then((d) => setInfo(d))
      .catch(() => {});
    ghGet(`/repos/${owner}/${name}/releases?per_page=20`, token)
      .then((d) => {
        const l = Array.isArray(d) ? d : [];
        setReleases(l);
        const pr = pendingRel.current;
        if (pr && l.some((r) => r.id === pr.id)) {
          pendingRel.current = null;
          setFile(null);
          setEditing(false);
          setRelView({ all: true, id: pr.id });
        }
      })
      .catch(() => {});
    loadCounts();
    if (!file && !editing && !relView && !filesView) {
      const p = path;
      ghGet(`/repos/${owner}/${name}/contents/${encPath(p)}`, token)
        .then((list) => {
          if (!Array.isArray(list) || pathNow.current !== p) return;
          setEntries(
            list.slice().sort((a, b) => {
              if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
              return a.name.localeCompare(b.name);
            })
          );
        })
        .catch(() => {});
    }
  };
  useEffect(() => onDataChanged(() => quietRef.current && quietRef.current()), []);

  const afterCommit = () => {
    const d = composer ? composer.dir : path;
    setComposer(null);
    loadDir(d);
    refreshSoon();
  };

  // Új vagy módosított kiadás után: a lista párszor egymás után újratöltődik, mert a GitHub néha csak másodpercek múlva
  // mutatja; amint a kiadás megjelenik, megnyílik.
  const afterRelease = (rel) => {
    setComposer(null);
    pendingRel.current = rel || null;
    refreshSoon();
  };

  const openRelFromBox = (id) => {
    setRelView({ all: true, id });
    setTimeout(() => {
      if (scrollRef.current) scrollRef.current.scrollTo({ y: Math.max(0, (segY.current[id] || 0) + (relPos.current[id] || 0) + 8 - topInsetRef.current), animated: false });
    }, 80);
  };

  // --- Fájlműveletek (hárompontos menü) ---
  const opError = (title, e) => {
    appAlert(
      title,
      e && e.exists
        ? T2('Ezen az útvonalon már van fájl vagy mappa.', 'There is already a file or folder at that path.')
        : e && (e.status === 409 || e.status === 422)
        ? T2('A repó közben megváltozott, vagy az ág védett. Frissíts, és próbáld újra.', 'The repo changed meanwhile, or the branch is protected. Refresh and try again.')
        : e && (e.status === 403 || e.status === 404)
        ? T2('Nincs írási jogod, vagy a fájl már nem létezik.', 'You have no write access, or the file no longer exists.')
        : T2('Nem sikerült. Ellenőrizd az internetkapcsolatot.', 'It failed. Check your internet connection.')
    );
  };

  // A lista azonnal frissül (a GitHub néha csak pár másodperc múlva adja vissza az új állapotot).
  const applyListChange = (from, to) => {
    if (readme && readme.path === from) setReadme(null);
    // Ha közben másik mappába léptél, az a lista már friss: nem írjuk felül a régivel.
    if (pathNow.current !== path) return;
    let next = entries.filter((en) => en.path !== from);
    const pre = path ? `${path}/` : '';
    if (to && to.startsWith(pre)) {
      const tail = to.slice(pre.length);
      const first = tail.split('/')[0];
      const isDir = tail.includes('/');
      if (!next.some((en) => en.name === first)) {
        next = next
          .concat({ name: first, path: pre + first, type: isDir ? 'dir' : 'file', size: 0 })
          .sort((a, b) => (a.type !== b.type ? (a.type === 'dir' ? -1 : 1) : a.name.localeCompare(b.name)));
      }
    }
    // Az üressé vált mappa a Gitben megszűnik: egy szinttel feljebb lépünk.
    if (!next.length && path) loadDir(path.split('/').slice(0, -1).join('/'));
    else setEntries(next);
  };

  const runFileOp = async (entry, title, op, to) => {
    setBusyPath(entry.path);
    try {
      await op();
      if (!editAlive.current) return;
      applyListChange(entry.path, to);
      refreshSoon([2500, 6000]);
    } catch (e) {
      if (editAlive.current) opError(title, e);
    } finally {
      if (editAlive.current) setBusyPath('');
    }
  };

  const target = (extra) => ({ owner, name, token, branch: info && info.default_branch, ...extra });

  const confirmDelete = (entry) => {
    appAlert(T2('Biztosan törlöd?', 'Delete this file?'), entry.path, [
      { text: T2('Mégse', 'Cancel'), style: 'cancel' },
      {
        text: T2('Törlés', 'Delete'),
        style: 'destructive',
        onPress: () => runFileOp(entry, T2('Törlés', 'Delete'), () => deleteFile(target({ path: entry.path }))),
      },
    ]);
  };

  const confirmMove = (entry, to) => {
    appAlert(T2('Biztosan áthelyezed?', 'Move this file?'), `${entry.path}\n→ ${to}`, [
      { text: T2('Mégse', 'Cancel'), style: 'cancel' },
      {
        text: T2('Áthelyezés', 'Move'),
        onPress: () => {
          setMoving(null);
          runFileOp(entry, T2('Áthelyezés', 'Move'), () => moveFile(target({ from: entry.path, to })), to);
        },
      },
    ]);
  };

  const editEntry = async (entry) => {
    const f = await openFile(entry);
    if (!f || !editAlive.current) return;
    if (f.kind === 'text' && f.full) beginEdit(f);
    else appAlert(T2('Nem szerkeszthető', 'Cannot edit'), T2('Ezt a fájlt az appban nem lehet szerkeszteni (nem szöveges, vagy túl nagy).', 'This file cannot be edited in the app (not text, or too large).'));
  };

  const pickFileAction = (k) => {
    const entry = fileMenu && fileMenu.entry;
    setFileMenu(null);
    if (!entry) return;
    if (k === 'edit') editEntry(entry);
    else if (k === 'move') setMoving(entry);
    else confirmDelete(entry);
  };

  const goBack = () => {
    if (fileMenu) {
      setFileMenu(null);
      return;
    }
    if (relView) {
      setRelView(null);
      return;
    }
    if (editing) {
      if (file && draft !== file.text) {
        appAlert(tr('Elveted a módosításokat?'), tr('A nem mentett változtatások elvesznek.'), [
          { text: tr('Mégse'), style: 'cancel' },
          { text: tr('Elvetés'), style: 'destructive', onPress: () => setEditing(false) },
        ]);
      } else setEditing(false);
      return;
    }
    if (file) {
      setFile(null);
      return;
    }
    if (filesView) {
      setFilesView(false);
      return;
    }
    if (path) {
      loadDir(path.split('/').slice(0, -1).join('/'));
      return;
    }
    onClose();
  };

  const mdPath = file ? file.path : readme ? readme.path : '';
  const dir = mdPath.includes('/') ? mdPath.split('/').slice(0, -1).join('/') : '';
  const ctx = useMemo(
    () => ({ owner, name, token, dir, onLink: (h) => handleLink(h, dir) }),
    [owner, name, token, dir]
  );

  // A fájllista sorai csak akkor rajzolódnak újra, ha a lista változik (nem minden gépelésnél / görgetésnél): ehhez stabil nyitó függvény kell.
  const latestFns = useRef({});
  latestFns.current = { loadDir, openFile };
  const openEntry = useRef((en) => (en.type === 'dir' ? latestFns.current.loadDir(en.path) : latestFns.current.openFile(en))).current;

  const openFileMenu = useRef((entry, anchor) => setFileMenu({ entry, anchor })).current;

  if (!repo) return null;
  const url = (info && info.html_url) || repo.url || `https://github.com/${owner}/${name}`;
  const desc = (info && info.description) || repo.desc;
  // Az ágak listája a statisztika-kapszulán belül nyílik le; először nyitáskor töltjük be.
  const loadBranches = async () => {
    const id = ++brSeq.current;
    const def = info && info.default_branch;
    setBranchesLoading(true);
    setBranchesErr('');
    try {
      let list;
      if (!token) {
        // Bemutató mód: minta ágak.
        list = [def || 'main', 'dev'].filter((n, i, a) => a.indexOf(n) === i).map((n) => ({ name: n, isProtected: false }));
      } else {
        const data = await ghGet(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/branches?per_page=100`, token);
        list = (Array.isArray(data) ? data : []).map((b) => ({ name: b.name, isProtected: !!b.protected }));
      }
      // Az alapértelmezett ág legyen legelöl.
      list.sort((a, b) => (a.name === def ? -1 : b.name === def ? 1 : 0));
      if (id !== brSeq.current) return;
      setBranches(list);
    } catch (e) {
      if (id === brSeq.current) setBranchesErr(errText(e));
    } finally {
      if (id === brSeq.current) setBranchesLoading(false);
    }
  };
  const toggleBranches = () => {
    const next = !branchesOpen;
    if (next) setBrMounted(true);
    setBranchesOpen(next);
    if (next && branches == null && !branchesLoading) loadBranches();
  };

  const lang = (info && info.language) || repo.lang;
  const stars = info ? info.stargazers_count : repo.stars;
  const forks = info ? info.forks_count : repo.forks;
  const isPrivate = info ? info.private : repo.isPrivate;
  const avUrl = info && info.owner && info.owner.avatar_url;
  const avatar = avUrl && !isDemoImg(avUrl) ? avUrl : '';
  const title = relView
    ? tr('Kiadások')
    : editing
    ? tr('Szerkesztés')
    : file ? file.name : filesView ? tr('Fájlok') : path ? path.split('/').pop() : name;
  const isMd = !!file && MD_EXT.test(file.name);
  const latestRel = releases.find((r) => !r.prerelease && !r.draft) || null;
  const canEditFile = !!file && file.kind === 'text' && !!file.full && canPush && !editing;

  const baseStar = starBase === null ? initialStarred.current : starBase;
  const starred = starLocal === null ? baseStar : starLocal;
  const starDelta = starred === baseStar ? 0 : starred ? 1 : -1;
  const isRoot = !relView && !file && !filesView && !path;
  const fullName = `${owner}/${name}`;

  const toggleStarHere = () => {
    const want = !starred;
    setStarLocal(want);
    const item = {
      id: (info && info.id) || repo.id || fullName,
      owner,
      name,
      desc: desc || '',
      lang: lang || '–',
      stars: stars || 0,
      forks: forks || 0,
      url,
    };
    if (onToggleStar && !!(starredSet && starredSet.has(fullName)) !== want) onToggleStar(item);
    else if (token) {
      (want ? starRepo : unstarRepo)(token, owner, name).catch(() => setStarLocal(!want));
    }
  };

  const watching = watchLocal !== null ? watchLocal : watchApi !== null ? watchApi : !!(ctxWatched && ctxWatched.has(fullName));
  const toggleWatchHere = () => {
    const want = !watching;
    setWatchLocal(want);
    const item = {
      id: (info && info.id) || repo.id || fullName,
      owner,
      name,
      desc: desc || '',
      lang: lang || '–',
      stars: stars || 0,
      forks: forks || 0,
      url,
    };
    if (ctxToggleWatch && !!(ctxWatched && ctxWatched.has(fullName)) !== want) ctxToggleWatch(item);
    else if (token) {
      (want ? watchRepo(token, owner, name) : unwatchRepo(token, owner, name)).catch((e) => {
        setWatchLocal(!want);
        appAlert(
          tr('Figyelés'),
          `${tr('Nem sikerült módosítani a figyelést.')} (${e && e.status ? e.status : e && e.message ? e.message : '?'})\n${tr('Ehhez a GitHub-bejelentkezésnek kell a „notifications” vagy a „repo” jogosultság.')}`
        );
      });
    }
  };

  const openOwner = () => {
    if (fromOwner && String(fromOwner).toLowerCase() === String(owner).toLowerCase()) onClose();
    else setOwnerOpen(true);
  };

  const overPath = (
    <>
        <Text onPress={editing ? undefined : openOwner}>{owner}</Text>
        {!isRoot && (
          <>
            /
            <Text onPress={editing ? undefined : () => loadDir('')}>{name}</Text>
            {file ? `/${file.path}` : !relView && !filesView && path ? `/${path}` : ''}
          </>
        )}
    </>
  );
  const headRight = editing ? (
            <>
              <HistoryBtns h={draftHist} Button={HeadBtn} />
              <HeadBtn style={[sharedStyles.roundBtn, saving && { opacity: 0.5 }]} onPress={save}>
                {saving ? (
                  <ActivityIndicator size="small" color={C.muted} />
                ) : (
                  <Ionicons name="checkmark" size={21} color={ic('checkmark')} />
                )}
              </HeadBtn>
            </>
          ) : (
            <>
              {canEditFile && (
                <HeadBtn style={sharedStyles.roundBtn} onPress={() => beginEdit(file)}>
                  <Ionicons name="create-outline" size={19} color={ic('create-outline')} />
                </HeadBtn>
              )}
              {showPlus && (
                <View ref={plusRef} collapsable={false}>
                  <HeadBtn style={sharedStyles.roundBtn} onPress={relView ? () => setComposer({ kind: 'release', dir: '' }) : openMenu}>
                    <MorphIcon name="add" open={menuOpen} size={22} color={ic('add')} />
                  </HeadBtn>
                </View>
              )}
              {showSettings && (
                <HeadBtn style={sharedStyles.roundBtn} onPress={() => setSettingsOpen(true)}>
                  <Ionicons name="settings-outline" size={19} color={ic('settings-outline')} />
                </HeadBtn>
              )}
              <HeadBtn style={sharedStyles.roundBtn} onPress={() => openExternal(relView ? `${url}/releases` : url)}>
                <Ionicons name="open-outline" size={19} color={ic('open-outline')} />
              </HeadBtn>
            </>
          );
  // Szerkesztéskor a formázó sáv a fejléc alatt áll, ilyenkor a lista alatta kezdődik.
  const dockShown = editing && isMd && editMode === 'write';
  topInsetRef.current = liquid && !dockShown ? glassTopHeight(headTop) : 0;
  const wrapBody = (body) => (liquid ? <ListBackdrop name={backdrop}>{body}</ListBackdrop> : body);

  return (
    <SlideModal animationType="slide" onRequestClose={goBack} statusBarTranslucent>
      <RepoPagesContext.Provider value={true}>
      <GhNavContext.Provider value={go}>
      <View style={[sharedStyles.repoWrap, liquid && { paddingTop: 0 }]}>
        <Wallpaper />
        {!liquid && (
          <View style={sharedStyles.repoHead}>
            <Btn style={sharedStyles.roundBtn} onPress={goBack}>
              <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
            </Btn>
            <View style={{ flex: 1 }}>
              <Text style={sharedStyles.repoOver} numberOfLines={1}>
                {overPath}
              </Text>
              <Text style={sharedStyles.repoTitle} numberOfLines={1}>{title}</Text>
            </View>
            {headRight}
          </View>
        )}

        <FlatRimContext.Provider value={true}>
        {wrapBody(
          <>
            {dockShown && (
              <View style={liquid && { paddingTop: glassTopHeight(headTop) }}>
                <MdDock onFmt={applyEditFormat} />
              </View>
            )}

            <View
              ref={wrapRef}
              collapsable={false}
              style={{ flex: 1, paddingBottom: kbPad }}
              onLayout={(e) => {
                viewHRef.current = e.nativeEvent.layout.height;
              }}
            >
              <PullScroll
                ref={scrollRef}
                scrollEnabled={!watchSwiping}
                contentContainerStyle={sharedStyles.repoBody}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                onScroll={(e) => {
                  scrollYRef.current = e.nativeEvent.contentOffset.y;
                }}
                scrollEventThrottle={Platform.OS === 'ios' ? 16 : undefined}
                onRefresh={refreshRepo}
                pullDisabled={editing}
                chipInset={16}
                topInset={topInsetRef.current}
              >
                {!file && !path && !relView && !filesView && (
                  <WatchSwipe item={repo} watched={watching} onToggleWatch={toggleWatchHere} onSwipeLock={setWatchSwiping} capBottom={16}>
                    <GlassCard noShine as={View} style={styles.repoInfo}>
                      <View style={sharedStyles.rowCenter}>
                        <Btn style={[sharedStyles.rowCenter, { flexShrink: 1, marginRight: 12 }]} onPress={openOwner}>
                          {avatar ? (
                            <NetImage uri={avatar} size={24} style={styles.repoAvatar} />
                          ) : (
                            <View style={[sharedStyles.ownerAvatar, { width: 22, height: 22, borderRadius: 11 }]}>
                              <Text style={sharedStyles.ownerAvatarText}>{String(owner || '?')[0].toUpperCase()}</Text>
                            </View>
                          )}
                          <Text style={styles.repoOwnerLink} numberOfLines={1}>{owner}</Text>
                        </Btn>
                        {!!isPrivate && <Text style={styles.repoVis}>{tr('Privát')}</Text>}
                        <View style={{ flex: 1 }} />
                        <StarButton starred={!!starred} onPress={toggleStarHere} style={styles.repoStarBtn} />
                      </View>
                      {!!desc && <AText style={styles.repoDesc}>{desc}</AText>}
                      <View style={styles.repoStats}>
                        {(!!lang || stars != null || forks != null || !!(info && info.default_branch)) && (
                          // Kapszula: a koppintható statisztikák egy csoportban, rövid elválasztókkal.
                          <GlassCard noShine as={View} style={styles.repoCapsule}>
                            <View style={styles.repoCapsuleRow}>
                            {[
                              !!lang && (
                                // A kódnyelv csak információ, nem koppintható.
                                <View key="lang" style={styles.repoSeg}>
                                  <Text style={styles.repoSegNum} numberOfLines={1}>
                                    {lang}
                                  </Text>
                                </View>
                              ),
                              stars != null && (
                                // A csillagok számára koppintva megnyílik, hogy ki csillagozta a repót.
                                <Btn key="stars" style={[styles.repoSeg, styles.repoSegSm]} onPress={() => setStarsOpen(true)} activeOpacity={0.55}>
                                  <Ionicons name="star" size={14} color={ic('star')} />
                                  <Text style={styles.repoSegNum}>{fmt(stars + starDelta)}</Text>
                                </Btn>
                              ),
                              forks != null && (
                                // A forkok számára koppintva megnyílik, hogy ki forkolta a repót.
                                <Btn key="forks" style={[styles.repoSeg, styles.repoSegSm]} onPress={() => setForksOpen(true)} activeOpacity={0.55}>
                                  <Ionicons name="git-network-outline" size={14} color={ic('git-network-outline')} />
                                  <Text style={styles.repoSegNum}>{fmt(forks)}</Text>
                                </Btn>
                              ),
                              !!(info && info.default_branch) && (
                                // Az ágra koppintva lefelé kinyílik az ágak listája a kapszulán belül.
                                <Btn key="branch" style={[styles.repoSeg]} onPress={toggleBranches} activeOpacity={0.55}>
                                  <Ionicons name="git-branch-outline" size={14} color={ic('git-branch-outline')} />
                                  <Text style={styles.repoSegNum} numberOfLines={1}>
                                    {info.default_branch}
                                  </Text>
                                  <Animated.View style={{ transform: [{ rotate: brProg.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
                                    <Ionicons name="chevron-down" size={11} color={C.muted} />
                                  </Animated.View>
                                </Btn>
                              ),
                            ]
                              .filter(Boolean)
                              .map((seg, i) =>
                                i === 0 ? (
                                  seg
                                ) : (
                                  <React.Fragment key={seg.key}>
                                    <View style={styles.repoSegSep} />
                                    {seg}
                                  </React.Fragment>
                                ),
                              )}
                            </View>
                            {brMounted && (
                              <BranchPanel
                                open={branchesOpen}
                                prog={brProg}
                                onClosed={() => setBrMounted(false)}
                                list={branches}
                                loading={branchesLoading}
                                err={branchesErr}
                                defaultBranch={info && info.default_branch}
                                owner={owner}
                                name={name}
                                onRetry={loadBranches}
                              />
                            )}
                          </GlassCard>
                        )}
                      </View>
                    </GlassCard>
                  </WatchSwipe>
                )}

                {loading && <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />}
                {!!error && (
                  <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                    <Text style={sharedStyles.errorBanner}>{tr(error)}</Text>
                    <Btn style={sharedStyles.primaryBtn} onPress={() => openExternal(url)}>
                      <Text style={sharedStyles.primaryBtnText}>{tr('Megnyitás GitHubon')}</Text>
                    </Btn>
                  </View>
                )}

                {!!relView && !error && (
                  <View>
                    <Btn style={styles.orionBtn} onPress={() => setOrionOpen(true)}>
                      <Ionicons name="storefront-outline" size={18} color="#fff" />
                      <Text style={styles.orionText}>{T2('Küldés az Orion Store-ba', 'Send to Orion Store')}</Text>
                    </Btn>
                    {releases.length === 0 && (
                      <GlassCard noShine rimInside as={View} style={sharedStyles.relBox}>
                        <Text style={sharedStyles.repoNote}>{tr('Még nincs kiadás.')}</Text>
                      </GlassCard>
                    )}
                    {(() => {
                      const segs = [];
                      releases.forEach((r) => {
                        const open = relView.id === r.id;
                        const last = segs[segs.length - 1];
                        if (!open && last && !last.open) last.items.push(r);
                        else segs.push({ open, items: [r] });
                      });
                      return segs.map((sg) => (
                        <GlassCard noShine rimInside as={View}
                          key={sg.items[0].id}
                          style={sharedStyles.relBox}
                          onLayout={(e) => {
                            sg.items.forEach((r) => {
                              segY.current[r.id] = e.nativeEvent.layout.y;
                            });
                          }}
                        >
                          {sg.items.map((r, k) => (
                            <View
                              key={r.id}
                              onLayout={(e) => {
                                relPos.current[r.id] = e.nativeEvent.layout.y;
                              }}
                            >
                              <ReleaseRow
                                r={r}
                                latest={!!latestRel && latestRel.id === r.id}
                                first={k === 0}
                                open={sg.open}
                                onPress={() => setRelView({ all: true, id: sg.open ? null : r.id })}
                              />
                              {sg.open && (
                                <View style={styles.relOpenBody}>
                                  <ReleaseDetail
                                    hideHead
                                    r={r}
                                    latest={!!latestRel && latestRel.id === r.id}
                                    repoUrl={url}
                                    ctx={ctx}
                                    onEdit={
                                      canPush
                                        ? () => setComposer({ kind: 'release', rel: r, isLatest: !!latestRel && latestRel.id === r.id })
                                        : undefined
                                    }
                                  />
                                </View>
                              )}
                            </View>
                          ))}
                        </GlassCard>
                      ));
                    })()}
                  </View>
                )}

                {!!file && editing && (
                  <View onLayout={(e) => { editBlockY.current = e.nativeEvent.layout.y; }}>
                    <Text style={sharedStyles.editLabel}>{tr('Commit üzenet')}</Text>
                    <TextInput
                      style={sharedStyles.commitInput}
                      value={commitMsg}
                      onChangeText={setCommitMsg}
                      placeholder={`Update ${file.name}`}
                      placeholderTextColor={C.dim}
                    />
                    <Text style={sharedStyles.editLabel}>{tr('Tartalom')}</Text>
                    {isMd && (
                      <View style={[sharedStyles.segRow, { marginTop: 0 }]}>
                        <Btn style={[sharedStyles.seg, editMode === 'write' && sharedStyles.segOn]} onPress={() => setEditMode('write')}>
                          <Text style={sharedStyles.segText}>{tr('Írás')}</Text>
                        </Btn>
                        <Btn
                          style={[sharedStyles.seg, editMode === 'preview' && sharedStyles.segOn]}
                          onPress={() => {
                            Keyboard.dismiss();
                            setEditMode('preview');
                          }}
                        >
                          <Text style={sharedStyles.segText}>{tr('Előnézet')}</Text>
                        </Btn>
                      </View>
                    )}
                    {isMd && editMode === 'preview' ? (
                      <GlassCard noShine as={View} style={[styles.ghBox, { minHeight: 200 }]}>
                        {draft.trim() ? (
                          <GhReadme
                            owner={owner}
                            name={name}
                            path={file.path}
                            token={token}
                            isPrivate={!!isPrivate}
                            branch={info && info.default_branch}
                            text={draft}
                            ctx={ctx}
                            scrollRef={scrollRef}
                          />
                        ) : (
                          <Text style={sharedStyles.repoNote}>{tr('Nincs mit előnézni.')}</Text>
                        )}
                      </GlassCard>
                    ) : (
                      <View onLayout={(e) => { editWrapY.current = e.nativeEvent.layout.y; }}>
                        <ListInput
                          ref={editRef}
                          style={[sharedStyles.editInput, isMd && { marginTop: 6 }]}
                          value={draft}
                          onChangeText={setDraft}
                          selection={editForceSel || undefined}
                          onLayout={(e) => {
                            editInputY.current = e.nativeEvent.layout.y;
                            editInputW.current = e.nativeEvent.layout.width;
                          }}
                          onSelectionChange={(e) => {
                            setEditSel(e.nativeEvent.selection);
                            ensureCaretVisible(draft, e.nativeEvent.selection.end);
                          }}
                          multiline
                          scrollEnabled={false}
                          autoCapitalize="none"
                          autoCorrect={false}
                          spellCheck={false}
                          textAlignVertical="top"
                        />
                      </View>
                    )}
                    {!!saveErr && <Text style={sharedStyles.errorBanner}>{tr(saveErr)}</Text>}
                    <Btn style={[sharedStyles.primaryBtn, saving && { opacity: 0.6 }]} onPress={save}>
                      <Text style={sharedStyles.primaryBtnText}>{tr(saving ? 'Mentés…' : 'Mentés a GitHubra')}</Text>
                    </Btn>
                  </View>
                )}

                {!!file && !editing && !loading && !error && (
                  <View>
                    {!!file.msg && <Text style={sharedStyles.repoNote}>{tr(file.msg)}</Text>}
                    {file.kind === 'image' && <FileImage uri={file.uri} />}
                    {file.kind === 'text' && (
                      <View>
                        {isMd && (
                          <View style={sharedStyles.segRow}>
                            <Btn style={[sharedStyles.seg, !rawView && sharedStyles.segOn]} onPress={() => setRawView(false)}>
                              <Text style={sharedStyles.segText}>{tr('Előnézet')}</Text>
                            </Btn>
                            <Btn style={[sharedStyles.seg, rawView && sharedStyles.segOn]} onPress={() => setRawView(true)}>
                              <Text style={sharedStyles.segText}>{tr('Forrás')}</Text>
                            </Btn>
                          </View>
                        )}
                        {isMd && !rawView ? (
                          <GlassCard noShine rimInside as={View} style={styles.ghBox}>
                            <GhReadme
                              owner={owner}
                              name={name}
                              path={file.path}
                              token={token}
                              isPrivate={!!isPrivate}
                              branch={info && info.default_branch}
                              text={file.text}
                              ctx={ctx}
                              scrollRef={scrollRef}
                            />
                          </GlassCard>
                        ) : isMd ? (
                          <GlassCard noShine as={View} style={styles.fileBox}>
                            <Text style={styles.fileText} selectable>{file.text}</Text>
                          </GlassCard>
                        ) : (
                          !!file.text && (
                            <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} style={styles.fileBox}>
                              <Text style={styles.fileText} selectable>{file.text}</Text>
                            </ScrollView>
                          )
                        )}
                        {canPush && !file.full && (
                          <Text style={sharedStyles.repoNote}>{tr('Ez a fájl túl hosszú az appban való szerkesztéshez.')}</Text>
                        )}
                      </View>
                    )}
                  </View>
                )}

                {!file && !relView && !error && (
                  <View>
                    {!path && !filesView && (releases.length > 0 || canPush) && (
                      <ReleasesBox
                        releases={releases}
                        latest={latestRel}
                        onAll={() => setRelView({ all: true })}
                        onOpen={openRelFromBox}
                        style={styles.relGap}
                      />
                    )}
                    {!path && !filesView && (
                      <View>
                        <View style={styles.relPair}>
                          {(!info || info.has_issues !== false) && (
                            <GlassCard noShine rimInside as={Btn} style={[sharedStyles.relBox, sharedStyles.relHead, styles.relHalf]} onPress={() => setListView('issue')}>
                              <Ionicons name="alert-circle-outline" size={17} color={ic('alert-circle-outline')} />
                              <Text style={sharedStyles.relTitle} numberOfLines={1}>Issues</Text>
                              {cnt.issue != null && (
                                <View style={sharedStyles.relCount}>
                                  <Text style={sharedStyles.relCountText}>{cnt.issue}</Text>
                                </View>
                              )}
                            </GlassCard>
                          )}
                          <GlassCard noShine rimInside as={Btn} style={[sharedStyles.relBox, sharedStyles.relHead, styles.relHalf]} onPress={() => setListView('pr')}>
                            <Ionicons name="git-pull-request-outline" size={17} color={ic('git-pull-request-outline')} />
                            <Text style={sharedStyles.relTitle} numberOfLines={1}>Pull requests</Text>
                            {cnt.pr != null && (
                              <View style={sharedStyles.relCount}>
                                <Text style={sharedStyles.relCountText}>{cnt.pr}</Text>
                              </View>
                            )}
                          </GlassCard>
                        </View>
                        {/* Ugyanaz a magasság, mint az Issues gombé; alatta ugyanaz a térköz, mint fölötte. */}
                        <GlassCard noShine rimInside as={Btn} style={[sharedStyles.relBox, sharedStyles.relHead, styles.relGap]} onPress={() => setCommitsOpen(true)}>
                          <Ionicons name="git-commit-outline" size={17} color={ic('git-commit-outline')} />
                          <Text style={sharedStyles.relTitle} numberOfLines={1}>Commits</Text>
                          <View style={{ flex: 1 }} />
                          <Ionicons name="chevron-forward" size={16} color={C.muted} />
                        </GlassCard>
                      </View>
                    )}
                    <OpenMenuContext.Provider value={fileMenu ? fileMenu.entry.path : null}>
                    {entries.length > 0 &&
                      (() => {
                        const limited = !path && !filesView;
                        if (!limited) return <FileRows entries={entries} limit={0} onOpen={openEntry} onMore={canPush ? openFileMenu : null} busyPath={busyPath} />;
                        // Egyetlen doboz: a fejléc és az első fájlok egy kerettel, a kettő között csak egy vonal (mint a Kiadásoknál).
                        return (
                          <GlassCard noShine rimInside as={View} style={sharedStyles.relBox}>
                            <Btn style={sharedStyles.relHead} onPress={openFilesView}>
                              <Text style={sharedStyles.relTitle}>{tr('Fájlok')}</Text>
                              <View style={sharedStyles.relCount}>
                                <Text style={sharedStyles.relCountText}>{entries.length}</Text>
                              </View>
                              <View style={{ flex: 1 }} />
                              <Ionicons name="chevron-forward" size={16} color={C.muted} />
                            </Btn>
                            <View style={styles.filesDivider} />
                            <FileRows entries={entries} limit={FILES_PREVIEW} onOpen={openEntry} onMore={canPush ? openFileMenu : null} busyPath={busyPath} bare />
                          </GlassCard>
                        );
                      })()}
                    </OpenMenuContext.Provider>
                    {!loading && entries.length === 0 && <Text style={sharedStyles.repoNote}>{tr('Ez a mappa üres.')}</Text>}
                    {!!readme && !path && !filesView && (
                      <GlassCard noShine rimInside as={View} style={styles.ghBox}>
                        <Btn style={styles.ghHead} onPress={() => openReadme(false)}>
                          <Ionicons name="book-outline" size={16} color={ic('book-outline')} />
                          <Text style={styles.ghHeadText} numberOfLines={1}>{readme.name}</Text>
                          {canPush && readme.full && (
                            <Btn style={sharedStyles.miniBtn} onPress={() => openReadme(true)}>
                              <Ionicons name="create-outline" size={16} color={ic('create-outline')} />
                            </Btn>
                          )}
                          <Ionicons name="expand-outline" size={16} color={C.muted} />
                        </Btn>
                        <GhReadme
                          owner={owner}
                          name={name}
                          path={readme.path}
                          token={token}
                          isPrivate={!!isPrivate}
                          branch={info && info.default_branch}
                          text={readme.text}
                          ctx={ctx}
                          scrollRef={scrollRef}
                        />
                      </GlassCard>
                    )}
                  </View>
                )}
              </PullScroll>
            </View>
          </>
        )}
        </FlatRimContext.Provider>
        {liquid && <GlassTop source={backdrop} top={headTop} over={overPath} title={title} onBack={goBack} right={headRight} />}
        {settingsOpen && (
          <RepoSettingsScreen
            repo={{ owner, name, desc: (info && info.description) || '', isPrivate: !!(info && info.private) }}
            token={token}
            onClose={() => setSettingsOpen(false)}
            onSaved={(old, upd) => {
              if (onRepoSaved) onRepoSaved(old, upd);
              refreshSoon();
              // Átnevezés után a megnyitott repó címe elavult, ezért bezárjuk; egyébként frissítjük az adatokat.
              if (upd.name !== old.name) onClose();
              else refreshRepo();
            }}
            onDeleted={(old) => {
              if (onRepoDeleted) onRepoDeleted(old);
              onClose();
            }}
          />
        )}
        {menuOpen && <AddMenu anchor={menuAnchor} onClose={() => setMenuOpen(false)} onPick={pickKind} canPush={canPush} />}
        {!!fileMenu && <FileMenu anchor={fileMenu.anchor} onClose={() => setFileMenu(null)} onPick={pickFileAction} />}
        {!!moving && <MoveDialog path={moving.path} loadDirs={(d) => listDirs(target(), d)} onClose={() => setMoving(null)} onSubmit={(to) => confirmMove(moving, to)} />}
        {starsOpen && <ProfileListScreen kind="stargazers" repo={{ owner, name }} onClose={() => setStarsOpen(false)} />}
        {forksOpen && <ProfileListScreen kind="forks" repo={{ owner, name }} onClose={() => setForksOpen(false)} />}
        {ownerOpen && (
          <OwnerScreen
            login={owner}
            token={token}
            starredSet={starredSet}
            onToggleStar={onToggleStar}
            onClose={() => setOwnerOpen(false)}
          />
        )}
        {!!composer && (composer.kind === 'issue' || composer.kind === 'pr') && (
          <ThreadComposer
            kind={composer.kind}
            owner={owner}
            name={name}
            token={token}
            info={info}
            canPush={canPush}
            ctx={ctx}
            onClose={() => setComposer(null)}
            onDone={(res) => {
              setComposer(null);
              loadCounts();
              refreshSoon();
              if (res && res.number) setThread({ number: res.number });
            }}
          />
        )}
        {gh.layer}
        {!!thread && (
          <ThreadScreen
            target={{ owner, name, number: thread.number }}
            token={token}
            onClose={() => setThread(null)}
            onChanged={() => {
              loadCounts();
              refreshSoon([1500, 5000]);
            }}
          />
        )}
        {!!listView && (
          <ThreadList
            owner={owner}
            name={name}
            token={token}
            kind={listView}
            onClose={() => {
              setListView(null);
              loadCounts();
            }}
            onNew={() => {
              const k = listView;
              setListView(null);
              setTimeout(() => setComposer({ kind: k }), 350);
            }}
          />
        )}
        {commitsOpen && <CommitList owner={owner} name={name} token={token} onClose={() => setCommitsOpen(false)} />}
        {orionOpen && <OrionSheet owner={owner} name={name} token={token} onClose={() => setOrionOpen(false)} />}
        {!!composer && composer.kind !== 'issue' && composer.kind !== 'pr' && (
          <RepoComposer
            kind={composer.kind}
            rel={composer.rel}
            isLatest={composer.isLatest}
            ctx={ctx}
            owner={owner}
            name={name}
            token={token}
            branch={(info && info.default_branch) || ''}
            dir={composer.dir}
            onClose={() => setComposer(null)}
            onDone={afterCommit}
            onReleased={afterRelease}
          />
        )}
      </View>
      </GhNavContext.Provider>
      </RepoPagesContext.Provider>
    </SlideModal>
  );
}

// A fájllista sorai külön, memoizált komponensben: a képernyő többi állapota (szerkesztő, görgetés, számlálók) nem rajzolja újra.
const FileRows = React.memo(function FileRows({ entries, limit, onOpen, onMore, busyPath, bare }) {
  const shown = limit ? entries.slice(0, limit) : entries;
  // "bare": már egy kártyán belül van, nem kap saját keretet.
  const Box = bare ? View : GlassCard;
  return (
    <Box noShine={bare ? undefined : true} style={bare ? undefined : sharedStyles.fileList}>
      {shown.map((en, i) => {
        const dirE = en.type === 'dir';
        const icon = dirE ? 'folder-outline' : IMG_EXT.test(en.name) ? 'image-outline' : 'document-text-outline';
        return (
          <Btn
            key={en.path}
            style={[sharedStyles.fileRow, i === shown.length - 1 && { borderBottomWidth: 0 }]}
            onPress={() => onOpen(en)}
          >
            <Ionicons name={icon} size={19} color={ic(icon)} />
            <Text style={sharedStyles.fileName} numberOfLines={1}>{en.name}</Text>
            {dirE && <Ionicons name="chevron-forward" size={16} color={C.muted} />}
            {en.type === 'file' && !!onMore && <FileMore entry={en} busy={busyPath === en.path} disabled={!!busyPath} onMore={onMore} />}
          </Btn>
        );
      })}
    </Box>
  );
});

// A fájlsor végén lévő ⋯ gomb (csak írási joggal látszik).
function FileMore({ entry, busy, disabled, onMore }) {
  const ref = useRef(null);
  const menuOpen = React.useContext(OpenMenuContext) === entry.path;
  const open = () => {
    if (ref.current) ref.current.measureInWindow((x, y, w, h) => onMore(entry, { x, y, w, h }));
  };
  return (
    <View ref={ref} collapsable={false} style={styles.fileMoreWrap}>
      {busy ? (
        <ActivityIndicator size="small" color={C.muted} />
      ) : (
        <Btn style={styles.fileMore} onPress={open} disabled={disabled} hitSlop={8} accessibilityLabel={T2('Fájlműveletek', 'File actions')}>
          <MorphIcon name="ellipsis-horizontal" open={menuOpen} size={18} color={C.muted} />
        </Btn>
      )}
    </View>
  );
}

// A kinyíló ágak-panel: a statisztika-kapszula alsó része.
// A magasság a tartalom mért méretére nyílik/zárul (a lista betöltődésekor is simán nő), a sorok egymás után úsznak be.
function BranchPanel({ open, prog, onClosed, list, loading, err, defaultBranch, owner, name, onRetry }) {
  const [h, setH] = useState(0);
  const height = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(height, {
      toValue: open ? h : 0,
      duration: open ? 400 : 240,
      easing: open ? Easing.bezier(0.22, 1, 0.36, 1) : Easing.bezier(0.4, 0, 0.2, 1),
      useNativeDriver: false,
    });
    a.start(({ finished }) => {
      if (finished && !open) onClosed();
    });
    return () => a.stop();
  }, [open, h]); // eslint-disable-line react-hooks/exhaustive-deps

  const treeUrl = (b) => `https://github.com/${owner}/${name}/tree/${b.split('/').map(encodeURIComponent).join('/')}`;
  const stagger = (i) => {
    const d = Math.min(i, 8) * 0.05;
    const range = { inputRange: [d, d + 0.5], extrapolate: 'clamp' };
    return {
      opacity: prog.interpolate({ ...range, outputRange: [0, 1] }),
      transform: [{ translateX: prog.interpolate({ ...range, outputRange: [-12, 0] }) }],
    };
  };

  return (
    <Animated.View style={{ height, overflow: 'hidden' }}>
      <Animated.View
        onLayout={(e) => setH(Math.ceil(e.nativeEvent.layout.height))}
        style={[
          styles.brPanel,
          {
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            opacity: prog.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [{ translateY: prog.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }],
          },
        ]}
      >
        {loading && !list && <ActivityIndicator size="small" color={C.muted} style={{ marginVertical: 14 }} />}
        {!!err && !list && (
          <Btn style={styles.brRow} onPress={onRetry}>
            <Text style={[styles.brName, { color: C.muted }]} numberOfLines={2}>{tr(err)}</Text>
            <Text style={styles.brTag}>{T2('Újra', 'Retry')}</Text>
          </Btn>
        )}
        {!!list && list.length === 0 && (
          <View style={styles.brRow}>
            <Text style={[styles.brName, { color: C.muted }]}>{tr('Nincs találat.')}</Text>
          </View>
        )}
        {!!list && list.length > 0 && (
          <ScrollView style={styles.brScroll} nestedScrollEnabled showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {list.map((b, i) => (
              <Animated.View key={b.name} style={stagger(i)}>
                <Btn style={styles.brRow} onPress={() => openExternal(treeUrl(b.name))} activeOpacity={0.55}>
                  <Ionicons name="git-branch-outline" size={14} color={ic('git-branch-outline')} />
                  <Text style={styles.brName} numberOfLines={1}>{b.name}</Text>
                  {b.name === defaultBranch && <Text style={styles.brTag}>{T2('alapértelmezett', 'default')}</Text>}
                  {b.isProtected && <Ionicons name="lock-closed-outline" size={13} color={ic('lock-closed-outline')} />}
                </Btn>
              </Animated.View>
            ))}
            {list.length >= 100 && (
              <Btn style={styles.brRow} onPress={() => openExternal(`https://github.com/${owner}/${name}/branches`)} activeOpacity={0.55}>
                <Text style={[styles.brName, { color: C.muted }]}>{T2('Az összes ág GitHubon…', 'All branches on GitHub…')}</Text>
                <Ionicons name="open-outline" size={13} color={C.muted} />
              </Btn>
            )}
          </ScrollView>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = themedStyles(() => ({
  fileMoreWrap: { width: 36, height: 28, marginVertical: -5, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
  fileMore: { width: 36, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  repoStarBtn: { marginLeft: 8, minWidth: 120, justifyContent: 'center', flexShrink: 0 },
  repoOwnerLink: { color: C.blue, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  repoInfo: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
  },
  repoVis: { color: C.soft, fontSize: 13, fontWeight: '600', marginLeft: 6 },
  repoDesc: { color: C.soft, fontSize: 14, lineHeight: 20, marginTop: 10 },
  // A statisztika-kapszula szinte tapad a nagy kapszula szélére: a 16-os belső margóból 13-at "visszaveszünk", így csak 3 px marad.
  repoStats: { flexDirection: 'row', alignItems: 'center', marginTop: 14, marginHorizontal: -13, marginBottom: -13 },
  repoStat: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  repoCapsule: {
    flex: 1,
    borderWidth: 1,
    borderColor: C.gray,
    backgroundColor: C.card,
    borderRadius: 15,
  },
  repoCapsuleRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2 },
  brPanel: { borderTopWidth: 1, borderColor: C.gray },
  brScroll: { maxHeight: 220 },
  brRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  brName: { flex: 1, color: C.text, fontSize: 13, fontWeight: '600' },
  brTag: { color: C.muted, fontSize: 11, fontWeight: '700' },
  repoSeg: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7 },
  repoSegSm: { flexGrow: 0, flexShrink: 0 },
  repoSegNum: { color: C.text, fontSize: 13, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  repoSegSep: { width: 1, height: 14, backgroundColor: C.gray },
  repoStatText: { color: C.text, fontSize: 13, fontWeight: '600' },
  // A fejléc és a fájlsorok közti elválasztó; Material 3-ban (keret nélkül) behúzott vonal, mint a kiadásoknál.
  filesDivider: { height: 1, backgroundColor: noBorders() ? C.mdBorder : C.gray, marginHorizontal: noBorders() ? 14 : 0 },
  // A kiadások és az issue/PR sor, valamint az issue/PR sor és a fájlok közti térköz egyforma (8).
  relGap: { marginBottom: 8 },
  relPair: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  relHalf: { flex: 1, minWidth: 0, marginBottom: 0, paddingHorizontal: 10, gap: 6 },
  fileBox: { backgroundColor: C.card, borderRadius: 14, padding: 14 },
  fileText: { color: C.soft, fontSize: 12.5, lineHeight: 18, fontFamily: MONO },
  ghBox: { backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 18, overflow: 'hidden', marginTop: 16 },
  ghHead: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 16,
    backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.gray,
  },
  ghHeadText: { flex: 1, color: C.text, fontSize: 15, fontWeight: '800' },
  repoAvatar: { width: 22, height: 22, borderRadius: 11, marginRight: 8, backgroundColor: C.gray },
  relOpenBody: { borderTopWidth: 1, borderColor: C.gray },
  orionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: ORION_PURPLE, borderRadius: 14, padding: 14, marginBottom: 10 },
  orionText: { color: '#fff', fontWeight: '700', fontSize: 15 },
}));

const relCache = new Map(); // repónként a legutóbb látott kiadások

export const RepoScreen = withSlide(RepoScreenBase, (p) => !!p.repo);
