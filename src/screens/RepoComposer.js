import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, Platform, ActivityIndicator, KeyboardAvoidingView, Image } from 'react-native';
import { SlideModal, withSlide } from '../components/PageModal';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from '../components/AppAlert';
import { applyMdFormat, HistoryBtns, MdDock, useTextHistory } from '../components/editor/MdEditor';
import { Btn } from '../components/ui/Btn';
import { FluidSwitch } from '../components/ui/FluidSwitch';
import { RELEASE_FILE_MAX, UPLOAD_FILE_MAX, UPLOAD_FILES_MAX } from '../config/constants';
import { T2, tr } from '../i18n/index';
import { MiniMd } from '../markdown/renderBlocks';
import { ghGet, ghSend } from '../services/githubApi';
import { commitFiles, ghDelete, putNew, uploadAsset } from '../services/githubWrite';
import { pickFiles, pickImages } from '../services/pickers';
import { sharedStyles } from '../styles/shared';
import { C, SQ } from '../theme/colors';
import { ic } from '../theme/icons';
import { toBase64 } from '../utils/base64';
import { commitErr, NO_WRITE } from '../utils/errors';
import { fmtSize } from '../utils/format';
import { joinPath, validPath } from '../utils/path';
import { fixRelImgs, localRelImgs, relImgUrl } from '../utils/releaseImages';
import { isM3, themedStyles } from '../theme/theme';
import { ListInput } from '../components/editor/ListInput';
import { Wallpaper } from '../components/Wallpaper';
import { GlassCard } from '../components/glass/GlassCard';
import { BounceScroll } from '../components/glass/BounceScroll';

function RepoComposerBase({ kind, rel, isLatest, ctx, owner, name, token, branch, dir, onClose, onDone, onReleased }) {
  const isEdit = kind === 'release' && !!rel;
  const [fname, setFname] = useState('');
  const [content, setContent] = useState('');
  const [msg, setMsg] = useState('');
  const [desc, setDesc] = useState('');
  const [files, setFiles] = useState([]);
  const [tag, setTag] = useState(isEdit ? rel.tag_name || '' : '');
  const [title, setTitle] = useState(isEdit ? rel.name || '' : '');
  const [notes, setNotes] = useState(isEdit ? rel.body || '' : '');
  const [pre, setPre] = useState(isEdit ? !!rel.prerelease : false);
  const [latest, setLatest] = useState(isEdit ? !!isLatest : true);
  const [assets, setAssets] = useState(isEdit ? rel.assets || [] : []);
  const [mode, setMode] = useState('write');
  const [sel, setSel] = useState({ start: 0, end: 0 });
  const [forceSel, setForceSel] = useState(null);
  const notesRef = useRef(null);
  const histNotes = useTextHistory(notes, setNotes);
  const histContent = useTextHistory(content, setContent);
  const hist = kind === 'release' ? histNotes : kind === 'file' ? histContent : null;
  const assetsChanged = useRef(false);
  const [tags, setTags] = useState([]);
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState('');
  const [err, setErr] = useState('');
  const [tplBusy, setTplBusy] = useState(false);
  const created = useRef(null);
  const uploaded = useRef(new Set());
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const autosave = kind === 'release' && (!isEdit || !!rel.draft);
  const [draftId, setDraftId] = useState(isEdit && rel.draft ? rel.id : null);
  const [saveSt, setSaveSt] = useState('');
  const [fstate, setFstate] = useState({});
  const jobs = useRef({});
  const gate = useRef({ n: 0, q: [] });
  const saveSeq = useRef(Promise.resolve());
  const touched = useRef(false);
  const lastSaved = useRef(isEdit && rel.draft ? JSON.stringify([rel.tag_name || '', rel.name || '', rel.body || '', !!rel.prerelease]) : '');
  const formRef = useRef({});
  formRef.current = { tag, title, notes, pre };
  const filesRef = useRef([]);
  filesRef.current = files;
  const busyRef = useRef('');
  busyRef.current = busy;

  const acquire = () =>
    new Promise((res) => {
      const g = gate.current;
      if (g.n < 3) {
        g.n++;
        res();
      } else g.q.push(res);
    });
  const releaseSlot = () => {
    const g = gate.current;
    const nx = g.q.shift();
    if (nx) nx();
    else g.n--;
  };
  const enqueue = (fn) => {
    const p = saveSeq.current.then(() => fn());
    saveSeq.current = p.catch(() => {});
    return p;
  };

  const syncDraft = () =>
    enqueue(async () => {
      const f = formRef.current;
      const t = f.tag.trim();
      if (!t || /\s/.test(t)) return;
      const sig = JSON.stringify([t, f.title, f.notes, f.pre]);
      const cur = isEdit ? rel : created.current;
      if (cur && sig === lastSaved.current) return;
      if (alive.current) setSaveSt('saving');
      try {
        const body = { tag_name: t, name: f.title.trim() || t, body: fixRelImgs(f.notes, owner, name, t, filesRef.current), prerelease: f.pre, draft: true };
        if (!cur) {
          const r = await ghSend('POST', `/repos/${owner}/${name}/releases`, token, {
            ...body,
            ...(branch ? { target_commitish: branch } : {}),
          });
          created.current = r;
          if (alive.current) setDraftId(r.id);
        } else {
          await ghSend('PATCH', `/repos/${owner}/${name}/releases/${cur.id}`, token, body);
        }
        lastSaved.current = sig;
        touched.current = true;
        if (alive.current) setSaveSt('saved');
      } catch (e) {
        if (alive.current) setSaveSt(e && e.status === 422 ? 'dup' : 'err');
        throw e;
      }
    });

  useEffect(() => {
    if (!autosave) return undefined;
    const h = setTimeout(() => {
      if (!busyRef.current) syncDraft().catch(() => {});
    }, 1200);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tag, title, notes, pre]);

  const uploadOne = (f, relId) => {
    const key = f.uri;
    const ex = jobs.current[key];
    if (ex) return ex.promise;
    const job = { task: null, assetId: null, removed: false, running: false, last: 0, promise: null };
    jobs.current[key] = job;
    const upd = (p) => {
      if (alive.current && jobs.current[key] === job) setFstate((st) => ({ ...st, [key]: { ...(st[key] || {}), ...p } }));
    };
    job.promise = (async () => {
      await acquire();
      try {
        if (job.removed) return;
        job.running = true;
        upd({ st: 'up', pct: 0 });
        const a = await uploadAsset(
          owner,
          name,
          token,
          relId,
          f,
          (p) => {
            if (p - job.last >= 0.02 || p >= 1) {
              job.last = p;
              upd({ pct: p });
            }
          },
          (t) => {
            job.task = t;
          }
        );
        job.assetId = a && a.id;
        if (job.removed) {
          if (job.assetId) ghDelete(`/repos/${owner}/${name}/releases/assets/${job.assetId}`, token).catch(() => {});
          return;
        }
        uploaded.current.add(key);
        touched.current = true;
        upd({ st: 'done', pct: 1 });
        if (alive.current) setProgress(`${tr('Feltöltés')} ${uploaded.current.size}/${filesRef.current.length}…`);
      } catch (e) {
        if (jobs.current[key] === job) delete jobs.current[key];
        if (e && e.cancelled) {
          upd({ st: 'wait', pct: 0 });
          return;
        }
        upd({ st: 'err', pct: 0 });
        throw e;
      } finally {
        job.running = false;
        releaseSlot();
      }
    })();
    return job.promise;
  };

  const startUploads = () => {
    const t = isEdit ? rel : created.current;
    if (!t) return Promise.resolve();
    return Promise.all(filesRef.current.filter((f) => !uploaded.current.has(f.uri)).map((f) => uploadOne(f, t.id)));
  };

  useEffect(() => {
    if (!autosave || !draftId) return;
    startUploads().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, draftId]);

  const dropJob = (f) => {
    const j = jobs.current[f.uri];
    if (j) {
      j.removed = true;
      if (j.task && j.task.cancelAsync) Promise.resolve(j.task.cancelAsync()).catch(() => {});
      if (j.assetId) ghDelete(`/repos/${owner}/${name}/releases/assets/${j.assetId}`, token).catch(() => {});
      delete jobs.current[f.uri];
    }
    uploaded.current.delete(f.uri);
    setFstate((st) => {
      const n = { ...st };
      delete n[f.uri];
      return n;
    });
  };
  const removeFile = (f) => {
    dropJob(f);
    setFiles((x) => x.filter((y) => y !== f));
  };

  useEffect(() => {
    if (kind !== 'release') return;
    ghGet(`/repos/${owner}/${name}/tags?per_page=12`, token)
      .then((d) => alive.current && setTags(Array.isArray(d) ? d.map((t) => t.name) : []))
      .catch(() => {});
  }, [kind, owner, name, token]);

  const dirty = isEdit
    ? tag !== (rel.tag_name || '') ||
      title !== (rel.name || '') ||
      notes !== (rel.body || '') ||
      pre !== !!rel.prerelease ||
      files.length > 0
    : !!(fname || content || msg || desc || files.length || tag || title || notes);
  const finish = () => {
    if (kind === 'release' && !isEdit && created.current) return onReleased(created.current);
    if (isEdit && (assetsChanged.current || touched.current)) return onReleased(rel);
    return onClose();
  };
  const askDiscard = () =>
    appAlert(tr('Elveted a módosításokat?'), tr('A nem mentett változtatások elvesznek.'), [
      { text: tr('Mégse'), style: 'cancel' },
      { text: tr('Elvetés'), style: 'destructive', onPress: finish },
    ]);
  const close = async () => {
    if (busy) return;
    const t = tag.trim();
    if (autosave && t && !/\s/.test(t)) {
      const leave = async () => {
        setBusy('close');
        Object.values(jobs.current).forEach((j) => {
          if (j.running && j.task && j.task.cancelAsync) Promise.resolve(j.task.cancelAsync()).catch(() => {});
        });
        try {
          await syncDraft();
        } catch (e) {}
        if (alive.current) setBusy('');
        if (!isEdit && !created.current && dirty) askDiscard();
        else finish();
      };
      if (Object.values(jobs.current).some((j) => j.running)) {
        appAlert(tr('Feltöltés folyamatban'), tr('Ha most kilépsz, a még fel nem töltött fájlokat később újra ki kell választanod. A piszkozat megmarad.'), [
          { text: tr('Maradok'), style: 'cancel' },
          { text: tr('Kilépek'), onPress: leave },
        ]);
      } else await leave();
      return;
    }
    if (dirty) askDiscard();
    else finish();
  };

  const pick = (images) => async () => {
    setErr('');
    try {
      const picked = images === true ? await pickImages() : await pickFiles();
      if (!picked.length) return;
      const max = kind === 'release' ? RELEASE_FILE_MAX : UPLOAD_FILE_MAX;
      let skipped = false;
      let dup = false;
      let next = files.slice();
      picked.forEach((p) => {
        if (p.size > max) {
          skipped = true;
          return;
        }
        if (isEdit && assets.some((a) => a.name === p.name)) {
          dup = true;
          return;
        }
        const i = next.findIndex((x) => x.name === p.name);
        if (i >= 0) {
          dropJob(next[i]);
          next[i] = p;
        } else next.push(p);
      });
      if (kind === 'upload' && next.length > UPLOAD_FILES_MAX) {
        next = next.slice(0, UPLOAD_FILES_MAX);
        skipped = true;
      }
      setFiles(next);
      if (images === true && kind === 'release') {
        const ok = picked.filter((p) => p.size <= max && !(isEdit && assets.some((a) => a.name === p.name)));
        if (ok.length) {
          const md = ok.map((p) => `![${p.name.replace(/\.[^.]+$/, '')}](${relImgUrl(owner, name, tag.trim(), p.name)})`).join('\n\n');
          const at = Math.min(notes.length, Math.max(0, sel.end || 0));
          const pre1 = notes.slice(0, at);
          const post1 = notes.slice(at);
          const ins = `${pre1 && !pre1.endsWith('\n\n') ? (pre1.endsWith('\n') ? '\n' : '\n\n') : ''}${md}${post1 && !post1.startsWith('\n') ? '\n\n' : ''}`;
          const nt = pre1 + ins + post1;
          const caret = pre1.length + ins.length;
          histNotes.mark();
          setNotes(nt);
          setSel({ start: caret, end: caret });
          setForceSel({ start: caret, end: caret });
          setTimeout(() => alive.current && setForceSel(null), 200);
        }
      }
      if (skipped) setErr('Egy vagy több fájl túl nagy (vagy túl sok a fájl), ezeket kihagytam.');
      else if (dup) setErr('Ilyen nevű fájl már csatolva van a kiadáshoz. Töröld előbb a régit.');
    } catch (e) {
      setErr(
        e && e.message === 'nopicker'
          ? 'Fájlok kiválasztásához telepítsd az expo-document-picker csomagot.'
          : e && e.message === 'noimgpicker'
          ? 'Képek kiválasztásához telepítsd az expo-image-picker csomagot.'
          : e && e.message === 'noperm'
          ? 'Nincs engedély a fotókhoz. Engedélyezd a beállításokban.'
          : images === true
          ? 'Nem sikerült a képek kiválasztása.'
          : 'Nem sikerült a fájlok kiválasztása.'
      );
    }
  };

  const defMsg =
    kind === 'file'
      ? `Create ${fname.trim() || 'new file'}`
      : kind === 'folder'
      ? `Create ${fname.trim() || 'new'} folder`
      : 'Add files via upload';

  const commit = async () => {
    if (busy) return;
    setErr('');
    const message = (msg.trim() || defMsg) + (desc.trim() ? `\n\n${desc.trim()}` : '');
    const n = fname.trim();
    if (kind === 'upload' && !files.length) {
      setErr('Válassz ki legalább egy fájlt.');
      return;
    }
    if (kind !== 'upload') {
      if (!n) {
        setErr(kind === 'file' ? 'Adj meg egy fájlnevet.' : 'Adj meg egy mappanevet.');
        return;
      }
      if (!validPath(n)) {
        setErr('Érvénytelen név (nem lehet üres, . vagy .. rész, és nem kezdődhet vagy végződhet /-rel).');
        return;
      }
    }
    setBusy('commit');
    try {
      if (kind === 'upload') {
        await commitFiles(
          owner,
          name,
          token,
          branch,
          files.map((f) => ({ path: joinPath(dir, f.name), uri: f.uri })),
          message,
          (i, t) => alive.current && setProgress(`${tr('Feltöltés')} ${i}/${t}…`)
        );
      } else if (kind === 'folder') {
        await putNew(owner, name, token, branch, joinPath(dir, `${n}/.gitkeep`), '', message);
      } else {
        await putNew(owner, name, token, branch, joinPath(dir, n), toBase64(content), message);
      }
      if (alive.current) setBusy('');
      onDone();
    } catch (e) {
      if (alive.current) {
        setErr(commitErr(e));
        setBusy('');
        setProgress('');
      }
    }
  };

  const genNotes = async () => {
    if (busy) return;
    const t = tag.trim();
    if (!t) {
      setErr('Adj meg egy taget.');
      return;
    }
    setErr('');
    setBusy('notes');
    try {
      const r = await ghSend('POST', `/repos/${owner}/${name}/releases/generate-notes`, token, {
        tag_name: t,
        ...(branch ? { target_commitish: branch } : {}),
      });
      if (!alive.current) return;
      if (r && r.name && !title.trim()) setTitle(r.name);
      if (r && r.body) {
        histNotes.mark();
        setNotes(r.body);
      }
    } catch (e) {
      if (alive.current) setErr('Nem sikerült a jegyzetek generálása.');
    } finally {
      if (alive.current) setBusy('');
    }
  };

  const release = async (asDraft) => {
    if (busy) return;
    const t = tag.trim();
    if (!t) {
      setErr('Adj meg egy taget.');
      return;
    }
    if (/\s/.test(t)) {
      setErr('A tag nem tartalmazhat szóközt.');
      return;
    }
    setErr('');
    setBusy(asDraft ? 'draft' : 'publish');
    const makeLatest = latest && !pre ? 'true' : 'false';
    let stage = 'save';
    try {
      await syncDraft();
      let r = created.current;
      stage = 'upload';
      await startUploads();
      if (!asDraft) {
        stage = 'publish';
        r = await ghSend('PATCH', `/repos/${owner}/${name}/releases/${r.id}`, token, {
          draft: false,
          prerelease: pre,
          make_latest: makeLatest,
        });
      }
      if (alive.current) setBusy('');
      onReleased(r);
    } catch (e) {
      if (alive.current) {
        const code = e && e.status ? 'HTTP ' + e.status : (e && e.message) || 'ismeretlen hiba';
        setErr(
          stage === 'upload'
            ? `A kiadás piszkozatként létrejött, de egy fájl feltöltése nem sikerült (${code}). Próbáld újra.`
            : stage === 'publish'
            ? e && e.status === 422
              ? 'Ilyen tagű kiadás már létezik, vagy érvénytelen a tag. A piszkozat megmaradt.'
              : `Nem sikerült közzétenni (${code}). A piszkozat megmaradt.`
            : e && e.status === 422
            ? 'Ilyen tagű kiadás már létezik, vagy érvénytelen a tag.'
            : e && (e.status === 403 || e.status === 404)
            ? NO_WRITE
            : 'Nem sikerült menteni. Ellenőrizd az internetkapcsolatot.'
        );
        setBusy('');
        setProgress('');
      }
    }
  };

  // Az előző (közzétett) kiadás keresése. Az előzetes kiadás is számít, a piszkozat nem.
  // Közzétett kiadás szerkesztésekor csak a nála régebbiek jöhetnek szóba.
  const findPrevRelease = async () => {
    const list = await ghGet(`/repos/${owner}/${name}/releases?per_page=30`, token);
    const time = (r) => Date.parse(r.published_at || r.created_at) || 0;
    const selfId = isEdit ? rel.id : created.current && created.current.id;
    const before = isEdit && !rel.draft ? time(rel) : Infinity;
    return (Array.isArray(list) ? list : [])
      .filter((r) => !r.draft && r.id !== selfId && time(r) < before)
      .sort((a, b) => time(b) - time(a))[0];
  };

  const applyTemplate = (text) => {
    if (!alive.current) return;
    histNotes.mark();
    setNotes(text);
    setSel({ start: text.length, end: text.length });
    setMode('write');
  };

  const usePrevNotes = async () => {
    if (busy || tplBusy) return;
    setTplBusy(true);
    try {
      const prev = await findPrevRelease();
      if (!alive.current) return;
      const title1 = T2('Előző kiadás', 'Previous release');
      if (!prev) {
        appAlert(title1, T2('Még nincs előző kiadás, amit mintának lehetne használni.', 'There is no previous release to use as a template yet.'));
        return;
      }
      const text = String(prev.body || '').replace(/\r\n/g, '\n');
      const tagName = prev.tag_name || prev.name || '';
      if (!text.trim()) {
        appAlert(title1, T2(`A(z) ${tagName} kiadásnak nincs leírása.`, `Release ${tagName} has no description.`));
        return;
      }
      const current = formRef.current.notes;
      if (!current.trim() || current === text) {
        applyTemplate(text);
        return;
      }
      appAlert(
        T2('Lecseréled a leírást?', 'Replace the description?'),
        T2(`A mostani szöveg helyére a(z) ${tagName} kiadás leírása kerül.`, `Your current text will be replaced with the description of ${tagName}.`),
        [
          { text: tr('Mégse'), style: 'cancel' },
          { text: T2('Lecserélés', 'Replace'), onPress: () => applyTemplate(text) },
        ]
      );
    } catch (e) {
      if (alive.current) appAlert(T2('Előző kiadás', 'Previous release'), T2('Nem sikerült betölteni az előző kiadást.', 'Could not load the previous release.'));
    } finally {
      if (alive.current) setTplBusy(false);
    }
  };

  // Orion Store: egyelőre csak helyőrző, a tényleges működés később kerül ide.
  const sendToOrion = () => {
    appAlert('Orion Store', T2('Ez a funkció hamarosan érkezik.', 'This feature is coming soon.'));
  };

  const applyFormat = (k) => {
    histNotes.mark();
    const r = applyMdFormat(notes, sel, k);
    setNotes(r.text);
    setSel({ start: r.start, end: r.end });
    setForceSel({ start: r.start, end: r.end });
    setTimeout(() => alive.current && setForceSel(null), 200);
    if (notesRef.current && notesRef.current.focus) notesRef.current.focus();
  };

  const saveEdit = async (publish) => {
    if (busy) return;
    const t = tag.trim();
    if (!t) {
      setErr('Adj meg egy taget.');
      return;
    }
    if (/\s/.test(t)) {
      setErr('A tag nem tartalmazhat szóközt.');
      return;
    }
    if (files.some((f) => assets.some((a) => a.name === f.name))) {
      setErr('Ilyen nevű fájl már csatolva van a kiadáshoz. Töröld előbb a régit.');
      return;
    }
    setErr('');
    setBusy(publish ? 'publish' : 'draft');
    const wasDraft = !!rel.draft;
    const makeLatest = latest && !pre ? 'true' : 'false';
    const relPath = `/repos/${owner}/${name}/releases/${rel.id}`;
    let patched = false;
    try {
      let cur = await ghSend('PATCH', relPath, token, {
        tag_name: t,
        name: title.trim() || t,
        body: fixRelImgs(notes, owner, name, t, filesRef.current),
        prerelease: pre,
        ...(wasDraft ? { draft: true } : { make_latest: makeLatest }),
      });
      patched = true;
      lastSaved.current = JSON.stringify([t, title, notes, pre]);
      await startUploads();
      if (wasDraft && publish) {
        cur = await ghSend('PATCH', relPath, token, { draft: false, prerelease: pre, make_latest: makeLatest });
      }
      if (alive.current) setBusy('');
      onReleased(cur);
    } catch (e) {
      if (alive.current) {
        setErr(
          patched
            ? `A módosítások mentve, de egy fájl feltöltése nem sikerült (${e && e.status ? 'HTTP ' + e.status : (e && e.message) || 'ismeretlen hiba'}). Próbáld újra.`
            : e && e.status === 422
            ? 'Ilyen tagű kiadás már létezik, vagy érvénytelen a tag.'
            : commitErr(e)
        );
        setBusy('');
        setProgress('');
      }
    }
  };

  const delAsset = (a) => {
    if (busy) return;
    appAlert(tr('Fájl törlése?'), a.name, [
      { text: tr('Mégse'), style: 'cancel' },
      {
        text: tr('Törlés'),
        style: 'destructive',
        onPress: async () => {
          try {
            await ghDelete(`/repos/${owner}/${name}/releases/assets/${a.id}`, token);
            assetsChanged.current = true;
            if (alive.current) setAssets((x) => x.filter((y) => y.id !== a.id));
          } catch (e) {
            if (alive.current) setErr(commitErr(e));
          }
        },
      },
    ]);
  };

  const delRelease = () => {
    if (busy) return;
    appAlert(tr('Kiadás törlése?'), tr('A kiadás véglegesen törlődik. A tag megmarad.'), [
      { text: tr('Mégse'), style: 'cancel' },
      {
        text: tr('Törlés'),
        style: 'destructive',
        onPress: async () => {
          setErr('');
          setBusy('delete');
          try {
            await ghDelete(`/repos/${owner}/${name}/releases/${rel.id}`, token);
            if (alive.current) setBusy('');
            onReleased(null);
          } catch (e) {
            if (alive.current) {
              setErr(commitErr(e));
              setBusy('');
            }
          }
        },
      },
    ]);
  };

  const heading = {
    file: 'Új fájl',
    folder: 'Új mappa',
    upload: 'Fájlok feltöltése',
    release: isEdit ? 'Kiadás szerkesztése' : 'Új kiadás',
  }[kind];

  const fileRows = files.map((f) => {
    const fs = fstate[f.uri];
    return (
      <View key={f.uri} style={styles.cmpFile}>
        {f.isImage || /^image\//.test(f.mime || '') ? (
          <Image source={{ uri: f.uri }} style={styles.cmpThumb} />
        ) : (
          <Ionicons name="document-outline" size={18} color={ic('document-outline')} />
        )}
        <Text style={sharedStyles.fileName} numberOfLines={1}>{f.name}</Text>
        {!!fs && fs.st === 'up' && <Text style={[sharedStyles.relAssetSize, { color: C.green }]}>{`${Math.round((fs.pct || 0) * 100)}%`}</Text>}
        {!!fs && fs.st === 'done' && <Ionicons name="checkmark-circle" size={16} color={C.green} />}
        {!!fs && fs.st === 'err' && <Text style={[sharedStyles.relAssetSize, { color: C.red }]}>{tr('hiba')}</Text>}
        {!!f.size && <Text style={sharedStyles.relAssetSize}>{fmtSize(f.size)}</Text>}
        <Btn style={sharedStyles.miniBtn} onPress={() => removeFile(f)}>
          <Ionicons name="close" size={16} color={ic('close')} />
        </Btn>
      </View>
    );
  });

  const dropBox = (label, hint) => (
    <Btn style={sharedStyles.cmpDrop} onPress={pick(false)}>
      <Ionicons name="cloud-upload-outline" size={30} color={ic('cloud-upload-outline')} />
      <Text style={sharedStyles.cmpDropText}>{tr(label)}</Text>
      {!!hint && <Text style={sharedStyles.cmpDropHint}>{tr(hint)}</Text>}
    </Btn>
  );

  const relPickRow = (
    <View style={styles.cmpPickRow}>
      <Btn style={[sharedStyles.cmpDrop, styles.cmpPickBtn]} onPress={pick(false)}>
        <Ionicons name="document-attach-outline" size={28} color={ic('document-attach-outline')} />
        <Text style={sharedStyles.cmpDropText}>{tr('Fájlok')}</Text>
      </Btn>
      <Btn style={[sharedStyles.cmpDrop, styles.cmpPickBtn]} onPress={pick(true)}>
        <Ionicons name="image-outline" size={28} color={ic('image-outline')} />
        <Text style={sharedStyles.cmpDropText}>{tr('Képek')}</Text>
      </Btn>
    </View>
  );

  const orionBtn = (
    <Btn style={[sharedStyles.cmpGhost, styles.cmpOrion, !!busy && { opacity: 0.6 }]} onPress={() => !busy && sendToOrion()}>
      <Ionicons name="storefront-outline" size={18} color={C.text} />
      <Text style={sharedStyles.cmpGhostText}>Send to Orion Store</Text>
    </Btn>
  );

  const commitBox = (
    <GlassCard as={View} style={styles.cmpCommit}>
      <Text style={styles.cmpCommitTitle}>{tr('Commit változtatások')}</Text>
      <TextInput
        style={sharedStyles.commitInput}
        value={msg}
        onChangeText={setMsg}
        placeholder={defMsg}
        placeholderTextColor={C.dim}
      />
      <ListInput
        style={[sharedStyles.commitInput, { minHeight: 74, textAlignVertical: 'top' }]}
        value={desc}
        onChangeText={setDesc}
        placeholder={tr('Bővebb leírás (nem kötelező)')}
        placeholderTextColor={C.dim}
        multiline
      />
      <View style={styles.cmpBranch}>
        <Ionicons name="git-branch-outline" size={15} color={ic('git-branch-outline')} />
        <Text style={styles.cmpBranchText} numberOfLines={1}>
          {tr('Commit közvetlenül ide:')} {branch}
        </Text>
      </View>
      <Btn style={[sharedStyles.cmpGreen, !!busy && { opacity: 0.6 }]} onPress={commit}>
        {busy === 'commit' ? (
          <View style={sharedStyles.rowCenter}>
            <ActivityIndicator size="small" color="#fff" />
            {!!progress && <Text style={[sharedStyles.cmpGreenText, { marginLeft: 8 }]}>{progress}</Text>}
          </View>
        ) : (
          <Text style={sharedStyles.cmpGreenText}>{tr('Commit változtatások')}</Text>
        )}
      </Btn>
    </GlassCard>
  );

  return (
    <SlideModal animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={sharedStyles.repoWrap}>
        <Wallpaper />
        <View style={sharedStyles.repoHead}>
          <Btn style={sharedStyles.roundBtn} onPress={close}>
            <Ionicons name="close" size={21} color={ic('close')} />
          </Btn>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.repoOver} numberOfLines={1}>{`${owner}/${name}${dir ? `/${dir}` : ''}`}</Text>
            <Text style={sharedStyles.repoTitle} numberOfLines={1}>{tr(heading)}</Text>
          </View>
          {hist && <HistoryBtns h={hist} />}
        </View>
        {kind === 'release' && mode === 'write' && <MdDock onFmt={applyFormat} />}
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <BounceScroll contentContainerStyle={sharedStyles.repoBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {(kind === 'file' || kind === 'folder') && (
              <View>
                <Text style={sharedStyles.editLabel}>{tr(kind === 'file' ? 'Fájl neve' : 'Mappa neve')}</Text>
                <View style={styles.cmpPathRow}>
                  <Text style={styles.cmpPathPrefix} numberOfLines={1}>{`${name}/${dir ? `${dir}/` : ''}`}</Text>
                  <TextInput
                    style={styles.cmpPathInput}
                    value={fname}
                    onChangeText={setFname}
                    placeholder={kind === 'file' ? 'index.js' : 'src'}
                    placeholderTextColor={C.dim}
                    autoCapitalize="none"
                    autoCorrect={false}
                    spellCheck={false}
                    autoFocus
                  />
                </View>
                {kind === 'folder' && (
                  <Text style={sharedStyles.cmpHint}>{tr('A GitHub nem tárol üres mappát, ezért egy .gitkeep fájl kerül bele.')}</Text>
                )}
                {kind === 'file' && (
                  <View>
                    <Text style={sharedStyles.editLabel}>{tr('Tartalom')}</Text>
                    <ListInput
                      style={[sharedStyles.editInput, { minHeight: 240 }]}
                      value={content}
                      onChangeText={setContent}
                      multiline
                      scrollEnabled={false}
                      autoCapitalize="none"
                      autoCorrect={false}
                      spellCheck={false}
                      textAlignVertical="top"
                    />
                  </View>
                )}
              </View>
            )}

            {kind === 'upload' && (
              <View>
                {dropBox('Koppints a fájlok kiválasztásához', 'Legfeljebb 100 fájl, egyenként legfeljebb 25 MB.')}
                {files.length > 0 && <GlassCard as={View} style={sharedStyles.fileList}>{fileRows}</GlassCard>}
              </View>
            )}

            {kind === 'release' ? (
              <View>
                <Text style={sharedStyles.editLabel}>{tr('Tag')}</Text>
                <TextInput
                  style={sharedStyles.commitInput}
                  value={tag}
                  onChangeText={setTag}
                  placeholder="v1.0.0"
                  placeholderTextColor={C.dim}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  autoFocus={!isEdit}
                />
                {tags.length > 0 && (
                  <View style={sharedStyles.cmpChips}>
                    {tags.map((t) => (
                      <Btn key={t} style={[sharedStyles.seg, tag === t && sharedStyles.segOn]} onPress={() => setTag(t)}>
                        <Text style={sharedStyles.segText}>{t}</Text>
                      </Btn>
                    ))}
                  </View>
                )}
                <Text style={sharedStyles.cmpHint}>
                  {tr('Ha a tag még nem létezik, közzétételkor létrejön ezen az ágon:')} {branch}
                </Text>

                <Text style={[sharedStyles.editLabel, { marginTop: 14 }]}>{tr('Kiadás címe')}</Text>
                <TextInput
                  style={sharedStyles.commitInput}
                  value={title}
                  onChangeText={setTitle}
                  placeholder={tag.trim() || tr('Kiadás címe')}
                  placeholderTextColor={C.dim}
                />

                <View style={styles.cmpLabelRow}>
                  <Text style={[sharedStyles.editLabel, { flex: 1, marginBottom: 0 }]}>{tr('Leírás')}</Text>
                  <Btn style={[styles.cmpLink, busy === 'notes' && { opacity: 0.5 }]} onPress={genNotes}>
                    {busy === 'notes' ? (
                      <ActivityIndicator size="small" color={C.muted} />
                    ) : (
                      <Text style={styles.cmpLinkText}>{tr('Kiadási jegyzetek generálása')}</Text>
                    )}
                  </Btn>
                </View>
                <Btn style={[styles.cmpTpl, tplBusy && { opacity: 0.6 }]} onPress={usePrevNotes}>
                  {tplBusy ? (
                    <ActivityIndicator size="small" color={C.muted} />
                  ) : (
                    <Ionicons name="copy-outline" size={16} color={C.blue} />
                  )}
                  <Text style={styles.cmpLinkText}>{T2('Előző kiadás leírása mintának', 'Use previous release as template')}</Text>
                </Btn>
                <View style={sharedStyles.mdTabRow}>
                  <Btn style={[sharedStyles.seg, mode === 'write' && sharedStyles.segOn]} onPress={() => setMode('write')}>
                    <Text style={sharedStyles.segText}>{tr('Írás')}</Text>
                  </Btn>
                  <Btn
                    style={[sharedStyles.seg, mode === 'preview' && sharedStyles.segOn]}
                    onPress={() => {
                      setSel({ start: notes.length, end: notes.length });
                      setMode('preview');
                    }}
                  >
                    <Text style={sharedStyles.segText}>{tr('Előnézet')}</Text>
                  </Btn>
                </View>
                {mode === 'write' ? (
                  <View>
                    <ListInput
                      ref={notesRef}
                      style={[sharedStyles.editInput, { minHeight: 160, marginTop: 6 }]}
                      value={notes}
                      onChangeText={setNotes}
                      selection={forceSel || undefined}
                      onSelectionChange={(e) => setSel(e.nativeEvent.selection)}
                      placeholder={tr('Mi változott ebben a kiadásban?')}
                      placeholderTextColor={C.dim}
                      multiline
                      scrollEnabled={false}
                      textAlignVertical="top"
                    />
                  </View>
                ) : (
                  <View style={[sharedStyles.relNotes, { minHeight: 160, marginTop: 6 }]}>
                    {notes.trim() ? (
                      <MiniMd text={localRelImgs(notes, owner, name, files)} ctx={ctx} />
                    ) : (
                      <Text style={sharedStyles.repoNote}>{tr('Nincs mit előnézni.')}</Text>
                    )}
                  </View>
                )}

                {isEdit && assets.length > 0 && (
                  <View>
                    <Text style={[sharedStyles.editLabel, { marginTop: 14 }]}>{tr('Csatolt fájlok')}</Text>
                    <GlassCard as={View} style={sharedStyles.fileList}>
                      {assets.map((a) => (
                        <View key={`a${a.id}`} style={styles.cmpFile}>
                          <Ionicons name="cube-outline" size={18} color={ic('cube-outline')} />
                          <Text style={sharedStyles.fileName} numberOfLines={1}>{a.name}</Text>
                          <Text style={sharedStyles.relAssetSize}>{fmtSize(a.size || 0)}</Text>
                          <Btn style={sharedStyles.miniBtn} onPress={() => delAsset(a)}>
                            <Ionicons name="trash-outline" size={16} color={ic('trash-outline')} />
                          </Btn>
                        </View>
                      ))}
                    </GlassCard>
                  </View>
                )}
                <Text style={[sharedStyles.editLabel, { marginTop: 14 }]}>{tr('Fájlok csatolása')}</Text>
                {relPickRow}
                {files.length > 0 && <GlassCard as={View} style={sharedStyles.fileList}>{fileRows}</GlassCard>}
                {autosave && (
                  <Text style={sharedStyles.cmpHint}>
                    {tr(
                      saveSt === 'saving'
                        ? 'Piszkozat mentése…'
                        : saveSt === 'dup'
                        ? 'Ilyen tagű kiadás már létezik, a piszkozat nem mentődött.'
                        : saveSt === 'err'
                        ? 'A piszkozat automatikus mentése nem sikerült.'
                        : saveSt === 'saved' || draftId
                        ? 'Piszkozat automatikusan mentve'
                        : 'A piszkozat automatikusan mentődik, amint megadsz egy taget.'
                    )}
                  </Text>
                )}

                <View style={sharedStyles.switchRow}>
                  <Text style={sharedStyles.switchLabel}>{tr('Előzetes kiadás')}</Text>
                  <FluidSwitch
                    value={pre}
                    onValueChange={(v) => {
                      setPre(v);
                      if (v) setLatest(false);
                    }}
                    trackColor={{ false: C.grayHi, true: C.green }}
                    thumbColor={C.thumb}
                  />
                </View>
                <View style={sharedStyles.switchRow}>
                  <Text style={[sharedStyles.switchLabel, pre && { opacity: 0.4 }]}>{tr('Legújabb kiadás')}</Text>
                  <FluidSwitch
                    value={latest && !pre}
                    disabled={pre}
                    onValueChange={setLatest}
                    trackColor={{ false: C.grayHi, true: C.green }}
                    thumbColor={C.thumb}
                  />
                </View>

                {!!err && <Text style={sharedStyles.formError}>{tr(err)}</Text>}
                {isEdit ? (
                  <View>
                    <Btn style={[sharedStyles.cmpGreen, { marginTop: 20 }, !!busy && { opacity: 0.6 }]} onPress={() => saveEdit(true)}>
                      {busy === 'publish' ? (
                        <View style={sharedStyles.rowCenter}>
                          <ActivityIndicator size="small" color="#fff" />
                          {!!progress && <Text style={[sharedStyles.cmpGreenText, { marginLeft: 8 }]}>{progress}</Text>}
                        </View>
                      ) : (
                        <Text style={sharedStyles.cmpGreenText}>{tr(rel.draft ? 'Kiadás közzététele' : 'Módosítások mentése')}</Text>
                      )}
                    </Btn>
                    {!!rel.draft && (
                      <Btn style={[sharedStyles.cmpGhost, !!busy && { opacity: 0.6 }]} onPress={() => saveEdit(false)}>
                        {busy === 'draft' ? (
                          <ActivityIndicator size="small" color={C.muted} />
                        ) : (
                          <Text style={sharedStyles.cmpGhostText}>{tr('Piszkozat mentése')}</Text>
                        )}
                      </Btn>
                    )}
                    {orionBtn}
                    <Btn style={[styles.cmpDanger, !!busy && { opacity: 0.6 }]} onPress={delRelease}>
                      {busy === 'delete' ? (
                        <ActivityIndicator size="small" color={C.red} />
                      ) : (
                        <Text style={styles.cmpDangerText}>{tr('Kiadás törlése')}</Text>
                      )}
                    </Btn>
                  </View>
                ) : (
                  <View>
                    <Btn style={[sharedStyles.cmpGreen, { marginTop: 20 }, !!busy && { opacity: 0.6 }]} onPress={() => release(false)}>
                      {busy === 'publish' ? (
                        <View style={sharedStyles.rowCenter}>
                          <ActivityIndicator size="small" color="#fff" />
                          {!!progress && <Text style={[sharedStyles.cmpGreenText, { marginLeft: 8 }]}>{progress}</Text>}
                        </View>
                      ) : (
                        <Text style={sharedStyles.cmpGreenText}>{tr('Kiadás közzététele')}</Text>
                      )}
                    </Btn>
                    <Btn style={[sharedStyles.cmpGhost, !!busy && { opacity: 0.6 }]} onPress={() => release(true)}>
                      {busy === 'draft' ? (
                        <ActivityIndicator size="small" color={C.muted} />
                      ) : (
                        <Text style={sharedStyles.cmpGhostText}>{tr('Piszkozat mentése')}</Text>
                      )}
                    </Btn>
                    {orionBtn}
                  </View>
                )}
              </View>
            ) : (
              <View>
                {!!err && <Text style={sharedStyles.formError}>{tr(err)}</Text>}
                {commitBox}
              </View>
            )}
          </BounceScroll>
        </KeyboardAvoidingView>
      </View>
    </SlideModal>
  );
}

const styles = themedStyles(() => ({
  cmpPathRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  cmpPathPrefix: { color: C.muted, fontSize: 14, maxWidth: '55%' },
  cmpPathInput: { flex: 1, color: C.text, fontSize: 14, paddingVertical: 11 },
  cmpPickRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  cmpPickBtn: { flex: 1, marginBottom: 0, paddingVertical: 22 },
  cmpThumb: { width: 36, height: 36, borderRadius: 8, backgroundColor: C.grayHi },
  cmpFile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderColor: C.gray,
  },
  cmpCommit: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 18,
    padding: 14,
    marginTop: 16,
  },
  cmpCommitTitle: { color: C.text, fontSize: 15, fontWeight: '800', marginBottom: 12 },
  cmpBranch: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
  cmpBranchText: { color: C.soft, fontSize: 13, flex: 1 },
  cmpLabelRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  cmpLink: { paddingVertical: 4, paddingHorizontal: 4 },
  cmpLinkText: { color: C.blue, fontSize: 13, fontWeight: '700' },
  cmpTpl: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: SQ,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 8,
    marginBottom: 10,
  },
  cmpOrion: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  cmpDanger: { borderWidth: 1, borderColor: isM3('btn') ? C.mdBorder : '#7a2a2a', borderRadius: SQ, ...(isM3('btn') ? { minHeight: 40, paddingVertical: 10, paddingHorizontal: 24, justifyContent: 'center' } : { padding: 14 }), alignItems: 'center', marginTop: 10 },
  cmpDangerText: { color: C.red, fontWeight: isM3('btn') ? '500' : '700', fontSize: isM3('btn') ? 14 : 15, letterSpacing: isM3('btn') ? 0.1 : 0 },
}));

export const RepoComposer = withSlide(RepoComposerBase);
