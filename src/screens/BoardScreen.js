import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from '../components/AppAlert';
import { BoardComposeSheet } from '../components/BoardComposeSheet';
import { useMdEditor } from '../components/editor/MdEditor';
import { SetShell } from '../components/SettingsParts';
import { Btn } from '../components/ui/Btn';
import { T2, tr, useLang } from '../i18n/index';
import { FS } from '../lib/optional';
import { MiniMd } from '../markdown/renderBlocks';
import { REACTIONS } from './thread/shared';
import { ghGet, ghGetAll, ghSend } from '../services/githubApi';
import { ghDelete, runPool } from '../services/githubWrite';
import { pickFiles, pickImages, readBase64 } from '../services/pickers';
import { UPLOAD_FILE_MAX } from '../config/constants';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { fromBase64, toBase64 } from '../utils/base64';
import { agoStr } from '../utils/format';
import { encPath } from '../utils/path';
import { openExternal } from '../utils/links';
import { glassRound, liquidHead } from '../components/glass/GlassTop';
import { RoundBtn } from '../components/ui/RoundBtn';
import { GlassCard } from '../components/glass/GlassCard';

const BOARD_OWNER = 'akosdevhu';

const BOARD_REPO = 'OctoGit';

const BOARD_FILE = 'board.json';

const BOARD_BRANCH = 'board';

const BOARD_REPO_PATH = `/repos/${BOARD_OWNER}/${BOARD_REPO}`;

const BOARD_PATH = `${BOARD_REPO_PATH}/contents/${BOARD_FILE}?ref=${BOARD_BRANCH}`;

const BOARD_PUT = `${BOARD_REPO_PATH}/contents/${BOARD_FILE}`;

const BOARD_SEEN_FILE = FS && FS.documentDirectory ? `${FS.documentDirectory}octogit_board_seen.json` : null;

export async function loadBoardSeen() {
  if (!BOARD_SEEN_FILE) return 0;
  try {
    const info = await FS.getInfoAsync(BOARD_SEEN_FILE);
    if (!info.exists) return 0;
    const v = JSON.parse(await FS.readAsStringAsync(BOARD_SEEN_FILE));
    return typeof v === 'number' && isFinite(v) ? v : 0;
  } catch (e) {
    return 0;
  }
}

export function saveBoardSeen(ts) {
  if (!BOARD_SEEN_FILE) return;
  FS.writeAsStringAsync(BOARD_SEEN_FILE, JSON.stringify(Number(ts) || 0)).catch(() => {});
}

function boardNewestTs(list) {
  let m = 0;
  (list || []).forEach((p) => {
    if (!p || !p.title) return;
    const t = Date.parse(p.date);
    if (isFinite(t) && t > m) m = t;
  });
  return m;
}

export async function fetchBoardNewest(token) {
  try {
    const raw = await ghGet(BOARD_PATH, token, true);
    const j = JSON.parse(String(raw || '[]'));
    return boardNewestTs(Array.isArray(j) ? j : []);
  } catch (e) {
    if (e && e.status === 404) return 0;
    return null;
  }
}

let DEV_BOARD = [
  { id: 'dev-1', title: 'Üdv az üzenőfalon!', body: 'Ez egy **teszt** bejegyzés a fejlesztői módból.', date: new Date().toISOString() },
];

let DEV_REACTS = {};

async function boardHeadSha(token) {
  const r = await ghGet(`${BOARD_REPO_PATH}/git/ref/heads/${BOARD_BRANCH}`, token);
  return r && r.object && r.object.sha;
}

async function boardMakeAnchor(token, post, sha) {
  const h = sha || (await boardHeadSha(token));
  if (!h) throw new Error('nosha');
  const c = await ghSend('POST', `${BOARD_REPO_PATH}/commits/${h}/comments`, token, { body: String(post.title || 'Bejegyzés') });
  return { commit: h, comment: c.id };
}

const boardRxBase = (p) => `${BOARD_REPO_PATH}/comments/${p.rx.comment}`;

const e403 = (n) => (n > 1 ? 'Néhány fájlt nem sikerült feltölteni.' : 'Nem sikerült feltölteni a fájlt.');

function BoardReactions({ list, canReact, me, onToggle }) {
  const [pick, setPick] = useState(false);
  const counts = {};
  const mine = {};
  (list || []).forEach((r) => {
    counts[r.content] = (counts[r.content] || 0) + 1;
    if (me && r.login === me) mine[r.content] = true;
  });
  const shown = REACTIONS.filter((r) => counts[r.k] > 0);
  if (!shown.length && !canReact) return null;
  return (
    <View style={[sharedStyles.rxWrap, { marginTop: 12, paddingHorizontal: 0, paddingBottom: 0 }]}>
      {shown.map((r) => (
        <Btn key={r.k} style={[sharedStyles.rxPill, mine[r.k] && sharedStyles.rxPillOn]} onPress={canReact ? () => onToggle(r.k) : undefined}>
          <Text style={sharedStyles.rxEmoji}>{r.e}</Text>
          <Text style={sharedStyles.rxCount}>{counts[r.k]}</Text>
        </Btn>
      ))}
      {canReact && (
        <Btn style={sharedStyles.rxAdd} onPress={() => setPick((v) => !v)}>
          <Ionicons name="happy-outline" size={17} color={C.muted} />
        </Btn>
      )}
      {canReact &&
        pick &&
        REACTIONS.map((r) => (
          <Btn
            key={`p${r.k}`}
            style={sharedStyles.rxPick}
            onPress={() => {
              setPick(false);
              onToggle(r.k);
            }}
          >
            <Text style={sharedStyles.rxEmoji}>{r.e}</Text>
          </Btn>
        ))}
    </View>
  );
}

export function BoardScreen({ visible, onClose, token, user, onSeen }) {
  useLang();
  const devMode = __DEV__ && !token;
  const isOwner = devMode || (!!user && String(user.login || '').toLowerCase() === BOARD_OWNER);
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState('');
  const ed = useMdEditor('');
  const [attaching, setAttaching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [editId, setEditId] = useState(null);
  const editRef = useRef(null);
  const [reacts, setReacts] = useState({});
  const reactSeq = useRef(0);
  const ensuring = useRef(false);
  const pending = useRef(new Set());
  const alive = useRef(true);
  const me = devMode ? 'dev' : (user && user.login) || '';
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const ctx = useMemo(
    () => ({
      owner: BOARD_OWNER,
      name: BOARD_REPO,
      token,
      dir: '',
      ref: BOARD_BRANCH,
      onLink: (href) => {
        const h = String(href || '').trim();
        if (h && !h.startsWith('#')) openExternal(h).catch(() => {});
      },
    }),
    [token]
  );

  const loadReacts = useCallback(
    async (list) => {
      const id = ++reactSeq.current;
      const targets = list.filter((p) => p && p.rx && p.rx.commit && p.rx.comment).slice(0, 30);
      await runPool(targets, 4, async (p) => {
        try {
          const rs = await ghGetAll(`${boardRxBase(p)}/reactions`, token, 2);
          if (!alive.current || reactSeq.current !== id) return;
          const arr = rs.filter((r) => r && r.content).map((r) => ({ id: r.id, content: r.content, login: r.user && r.user.login }));
          setReacts((prev) => ({ ...prev, [p.id]: arr }));
        } catch (e) {}
      });
    },
    [token]
  );

  const load = useCallback(async () => {
    setError('');
    if (devMode) {
      setPosts(DEV_BOARD);
      setReacts(DEV_REACTS);
      return;
    }
    try {
      let list = [];
      try {
        const raw = await ghGet(BOARD_PATH, token, true);
        const j = JSON.parse(String(raw || '[]'));
        list = Array.isArray(j) ? j : [];
      } catch (e) {
        if (!(e && e.status === 404)) throw e;
      }
      const okList = list.filter((p) => p && p.title);
      setPosts(okList);
      loadReacts(okList);
    } catch (e) {
      setPosts((cur) => cur || []);
      setError(e && e.status === 403 ? 'Túl sok lekérés, próbáld újra később.' : 'Nem sikerült betölteni az üzenőfalat.');
    }
  }, [token, devMode, loadReacts]);

  const saveWith = async (change, message) => {
    if (devMode) {
      DEV_BOARD = change(DEV_BOARD);
      return DEV_BOARD;
    }
    let sha;
    let cur = [];
    let missing = false;
    try {
      const j = await ghGet(BOARD_PATH, token);
      sha = j.sha;
      const arr = JSON.parse(fromBase64(String(j.content || '').replace(/\s/g, '')) || '[]');
      cur = Array.isArray(arr) ? arr : [];
    } catch (e) {
      if (!(e && e.status === 404)) throw e;
      missing = true;
    }
    const next = change(cur);
    const text = JSON.stringify(next, null, 2) + '\n';
    if (missing) {
      try {
        const tree = await ghSend('POST', `${BOARD_REPO_PATH}/git/trees`, token, {
          tree: [{ path: BOARD_FILE, mode: '100644', type: 'blob', content: text }],
        });
        const commit = await ghSend('POST', `${BOARD_REPO_PATH}/git/commits`, token, { message, tree: tree.sha, parents: [] });
        await ghSend('POST', `${BOARD_REPO_PATH}/git/refs`, token, { ref: `refs/heads/${BOARD_BRANCH}`, sha: commit.sha });
        return next;
      } catch (e) {
        if (!(e && e.status === 422)) throw e;
      }
    }
    const body = { message, content: toBase64(text), branch: BOARD_BRANCH };
    if (sha) body.sha = sha;
    await ghSend('PUT', BOARD_PUT, token, body);
    return next;
  };

  useEffect(() => {
    if (!visible) return;
    setComposing(false);
    setFormErr('');
    if (editRef.current) {
      editRef.current = null;
      setEditId(null);
      setTitle('');
      setBody('');
    }
    load();
  }, [visible, load]);

  useEffect(() => {
    if (!visible || !posts || devMode || !onSeen) return;
    onSeen(boardNewestTs(posts));
  }, [visible, posts, devMode, onSeen]);

  useEffect(() => {
    if (!visible || !isOwner || devMode || !token || !posts || ensuring.current) return;
    const missing = posts.filter((p) => p && p.id && !(p.rx && p.rx.commit));
    if (!missing.length) return;
    ensuring.current = true;
    (async () => {
      try {
        const sha = await boardHeadSha(token);
        const map = {};
        for (const p of missing) map[p.id] = await boardMakeAnchor(token, p, sha);
        const next = await saveWith((cur) => cur.map((x) => (map[x.id] && !(x.rx && x.rx.commit) ? { ...x, rx: map[x.id] } : x)), 'Üzenőfal: reakciók');
        if (alive.current) setPosts(next.filter((p) => p && p.title));
        missing.forEach((p) => {
          if (p.rx && p.rx.issue && p.rx.comment) {
            ghDelete(`${BOARD_REPO_PATH}/issues/comments/${p.rx.comment}`, token).catch(() => {});
          }
        });
      } catch (e) {}
      ensuring.current = false;
    })();
  }, [visible, posts]); // eslint-disable-line react-hooks/exhaustive-deps

  const reactFail = (e) => {
    const st = e && e.status ? ` (${e.status})` : '';
    appAlert(
      T2('Nem sikerült a reakció', 'Could not react'),
      `${T2('Próbáld újra később.', 'Please try again later.')}${st}`
    );
  };

  const toggleReact = async (p, k) => {
    const key = `${p.id}|${k}`;
    if (pending.current.has(key)) return;
    pending.current.add(key);
    const cur = reacts[p.id] || [];
    const mineR = cur.find((r) => r.content === k && r.login === me);
    const setList = (fn) =>
      setReacts((prev) => {
        const nx = { ...prev, [p.id]: fn(prev[p.id] || []) };
        if (devMode) DEV_REACTS = nx;
        return nx;
      });
    try {
      if (mineR) {
        setList((l) => l.filter((r) => r !== mineR));
        if (!devMode) {
          try {
            await ghDelete(`${boardRxBase(p)}/reactions/${mineR.id}`, token);
          } catch (e) {
            setList((l) => l.concat(mineR));
            reactFail(e);
          }
        }
      } else {
        const tmp = { id: `tmp${Date.now()}`, content: k, login: me };
        setList((l) => l.concat(tmp));
        if (!devMode) {
          try {
            const res = await ghSend('POST', `${boardRxBase(p)}/reactions`, token, { content: k });
            setList((l) => l.map((r) => (r === tmp ? { ...tmp, id: res.id } : r)));
          } catch (e) {
            setList((l) => l.filter((r) => r !== tmp));
            reactFail(e);
          }
        }
      }
    } finally {
      pending.current.delete(key);
    }
  };

  const setBody = (v) => {
    ed.setText(v);
    ed.hist.reset(v);
    ed.setSel({ start: v.length, end: v.length });
  };

  // A mellékletek a board ág board-files/ mappájába kerülnek, a szövegbe pedig
  // markdown hivatkozás (kép: ![..](..), fájl: [..](..)) kerül a kurzorhoz.
  const ensureBoard = async () => {
    try {
      await ghGet(BOARD_PATH, token);
    } catch (e) {
      if (e && e.status === 404) await saveWith((cur) => cur, 'Üzenőfal létrehozása');
      else throw e;
    }
  };
  const attach = async (images) => {
    if (devMode) {
      setFormErr('Fejlesztői módban nincs feltöltés.');
      return;
    }
    setFormErr('');
    let picked = [];
    try {
      picked = images ? await pickImages() : await pickFiles();
    } catch (e) {
      setFormErr(e && e.message === 'noperm' ? 'Nincs engedély a képekhez.' : 'Nem sikerült megnyitni a választót.');
      return;
    }
    if (!picked.length) return;
    setAttaching(true);
    const snippets = [];
    let skipped = 0;
    let failed = 0;
    try {
      await ensureBoard();
      const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
      const base = `https://github.com/${BOARD_OWNER}/${BOARD_REPO}`;
      for (let i = 0; i < picked.length; i++) {
        const f = picked[i];
        if (f.size > UPLOAD_FILE_MAX) {
          skipped++;
          continue;
        }
        try {
          const safe = String(f.name || 'fajl').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'fajl';
          const path = `board-files/${stamp}-${i + 1}-${safe}`;
          const b64 = await readBase64(f.uri);
          await ghSend('PUT', `${BOARD_REPO_PATH}/contents/${encPath(path)}`, token, {
            message: `Üzenőfal melléklet: ${f.name}`,
            content: b64,
            branch: BOARD_BRANCH,
          });
          const label = String(f.name || 'fájl').replace(/[\[\]]/g, '');
          if (f.isImage || /^image\//i.test(f.mime || '')) snippets.push(`![${label.replace(/\.[^.]+$/, '')}](${base}/blob/${BOARD_BRANCH}/${encPath(path)})`);
          else snippets.push(`[${label}](${base}/raw/${BOARD_BRANCH}/${encPath(path)})`);
        } catch (e) {
          failed++;
        }
      }
    } catch (e) {
      failed = picked.length - skipped;
    }
    if (alive.current) {
      if (snippets.length) ed.insert(snippets.join('\n\n'));
      if (skipped) setFormErr('Egy fájl túl nagy (legfeljebb 25 MB).');
      else if (failed) setFormErr(e403(failed));
      setAttaching(false);
    }
  };

  const closeCompose = () => {
    if (editRef.current) {
      editRef.current = null;
      setEditId(null);
      setTitle('');
      setBody('');
    }
    setComposing(false);
    setFormErr('');
  };
  const startEdit = (p) => {
    if (!isOwner) return;
    editRef.current = p.id;
    setEditId(p.id);
    setTitle(String(p.title || ''));
    setBody(String(p.body || ''));
    setFormErr('');
    setComposing(true);
  };

  const publish = async () => {
    if (!isOwner) return;
    const t = title.trim();
    if (!t) {
      setFormErr('Adj címet a bejegyzésnek.');
      return;
    }
    setBusy(true);
    setFormErr('');
    if (editRef.current) {
      const id = editRef.current;
      try {
        const next = await saveWith(
          (cur) => {
            if (!cur.some((x) => x && x.id === id)) {
              const g = new Error('gone');
              g.gone = true;
              throw g;
            }
            return cur.map((x) => (x && x.id === id ? { ...x, title: t, body: ed.text.trim(), edited: new Date().toISOString() } : x));
          },
          `Üzenőfal szerkesztés: ${t}`
        );
        setPosts(next);
        editRef.current = null;
        setEditId(null);
        setTitle('');
        setBody('');
        setComposing(false);
      } catch (e) {
        setFormErr(
          e && e.gone
            ? 'Ez a bejegyzés már nem létezik.'
            : e && (e.status === 404 || e.status === 403)
            ? 'Nincs jogosultságod ide írni.'
            : 'Nem sikerült menteni.'
        );
      }
      setBusy(false);
      return;
    }
    try {
      const post = { id: String(Date.now()), title: t, body: ed.text.trim(), date: new Date().toISOString() };
      if (!devMode) {
        try {
          post.rx = await boardMakeAnchor(token, post);
        } catch (e) {}
      }
      const next = await saveWith((cur) => [post, ...cur], `Üzenőfal: ${t}`);
      setPosts(next);
      setTitle('');
      setBody('');
      setComposing(false);
    } catch (e) {
      setFormErr(e && (e.status === 404 || e.status === 403) ? 'Nincs jogosultságod ide írni.' : 'Nem sikerült közzétenni.');
    }
    setBusy(false);
  };

  const remove = (p) => {
    appAlert(T2('Bejegyzés törlése', 'Delete post'), p.title, [
      { text: T2('Mégse', 'Cancel'), style: 'cancel' },
      {
        text: T2('Törlés', 'Delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            const next = await saveWith((cur) => cur.filter((x) => x.id !== p.id), `Üzenőfal törlés: ${p.title}`);
            setPosts(next);
            if (!devMode && p.rx && p.rx.comment) ghDelete(p.rx.commit ? boardRxBase(p) : `${BOARD_REPO_PATH}/issues/comments/${p.rx.comment}`, token).catch(() => {});
          } catch (e) {
            appAlert(T2('Nem sikerült törölni.', 'Could not delete.'));
          }
        },
      },
    ]);
  };

  return (
    <SetShell
      page
      visible={visible}
      title={tr('Üzenőfal')}
      onClose={onClose}
      onRefresh={load}
      right={
        isOwner ? (
          liquidHead() ? (
            <RoundBtn icon="add" onPress={() => setComposing(true)} style={glassRound} glass />
          ) : (
          <View style={[sharedStyles.setTopBtn, { minWidth: 92, alignItems: 'flex-end' }]}>
            <Btn style={sharedStyles.roundBtn} onPress={() => setComposing(true)}>
              <Ionicons name="add" size={20} color={ic('add')} />
            </Btn>
          </View>
          )
        ) : undefined
      }
    >
      {posts === null && <ActivityIndicator style={{ marginTop: 40 }} color={C.soft} />}
      {!!error && <Text style={[sharedStyles.formError, { paddingHorizontal: 30, marginTop: 12 }]}>{tr(error)}</Text>}
      {posts !== null && posts.length === 0 && !error && (
        <Text style={[sharedStyles.repoNote, { textAlign: 'center', marginTop: 40 }]}>{T2('Még nincs bejegyzés.', 'No posts yet.')}</Text>
      )}
      {(posts || []).map((p) => (
        <View key={p.id || p.date} style={sharedStyles.setGroupWrap}>
          <GlassCard as={View} style={[sharedStyles.setGroup, { padding: 16 }]}>
            <View style={sharedStyles.rowCenter}>
              <Text style={[sharedStyles.sheetTitle, { flex: 1, marginTop: 0 }]}>{p.title}</Text>
              {isOwner && (
                <Btn style={[sharedStyles.miniBtn, { marginRight: 6 }]} onPress={() => startEdit(p)}>
                  <Ionicons name="create-outline" size={16} color={ic('create-outline')} />
                </Btn>
              )}
              {isOwner && (
                <Btn style={sharedStyles.miniBtn} onPress={() => remove(p)}>
                  <Ionicons name="close" size={16} color={ic('close')} />
                </Btn>
              )}
            </View>
            <Text style={sharedStyles.sheetMeta}>{tr(agoStr(p.date))}{p.edited ? ` · ${T2('szerkesztve', 'edited')}` : ''}</Text>
            {!!(p.body && p.body.trim()) && (
              <View style={{ marginTop: 10 }}>
                <MiniMd text={String(p.body).slice(0, 20000)} ctx={ctx} />
              </View>
            )}
            <BoardReactions
              list={reacts[p.id]}
              me={me}
              canReact={devMode || (!!token && !!(p.rx && p.rx.commit))}
              onToggle={(k) => toggleReact(p, k)}
            />
          </GlassCard>
        </View>
      ))}
      {isOwner && (
        <BoardComposeSheet
          visible={composing}
          editing={!!editId}
          title={title}
          ed={ed}
          ctx={ctx}
          attaching={attaching}
          onAttach={attach}
          onTitle={(v) => {
            setTitle(v);
            setFormErr('');
          }}
          busy={busy}
          error={formErr}
          onSubmit={publish}
          onClose={closeCompose}
        />
      )}
    </SetShell>
  );
}
