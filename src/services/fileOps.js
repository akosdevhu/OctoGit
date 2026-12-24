import { isDemoRepo } from './demo/demoData';
import { ghGet, ghSend } from './githubApi';
import { encPath } from '../utils/path';

const repoUrl = (owner, name) => `/repos/${owner}/${name}`;
const contentsUrl = (owner, name, path) => `${repoUrl(owner, name)}/contents/${encPath(path)}`;
const refQuery = (branch) => (branch ? `?ref=${encodeURIComponent(branch)}` : '');

export async function deleteFile({ owner, name, token, branch, path }) {
  const cur = await ghGet(`${contentsUrl(owner, name, path)}${refQuery(branch)}`, token);
  await ghSend('DELETE', contentsUrl(owner, name, path), token, {
    message: `Delete ${path}`,
    sha: cur.sha,
    ...(branch ? { branch } : {}),
  });
}

const existsError = () => {
  const e = new Error('exists');
  e.exists = true;
  return e;
};

// A fastruktúrában szintenként lépkedve megkeresi a bejegyzést (nagy repónál is megbízható).
async function findEntry(base, token, treeSha, path) {
  const parts = path.split('/');
  let sha = treeSha;
  for (let i = 0; i < parts.length; i++) {
    const t = await ghGet(`${base}/git/trees/${sha}`, token);
    const hit = (t.tree || []).find((x) => x.path === parts[i]);
    if (!hit) return null;
    if (i === parts.length - 1) return hit;
    // Ha egy köztes elem fájl, abból nem lehet mappa: a cél foglalt.
    if (hit.type !== 'tree') throw existsError();
    sha = hit.sha;
  }
  return null;
}

// Egy mappa almappáinak neve (az áthelyezés mappaválasztójához).
export async function listDirs({ owner, name, token, branch }, dir) {
  const url = contentsUrl(owner, name, dir).replace(/\/$/, '');
  const list = await ghGet(`${url}${refQuery(branch)}`, token);
  return (Array.isArray(list) ? list : [])
    .filter((x) => x.type === 'dir')
    .map((x) => x.name)
    .sort((a, b) => a.localeCompare(b));
}

// Áthelyezés / átnevezés EGYETLEN commitban (a fájl tartalma nem töltődik le és fel újra).
export async function moveFile({ owner, name, token, branch, from, to }) {
  const message = `Move ${from} to ${to}`;
  // Bemutató mód: nincs Git Data API, ezért új fájl + a régi törlése.
  if (!token && isDemoRepo(owner, name)) {
    let taken = false;
    try {
      await ghGet(contentsUrl(owner, name, to), token);
      taken = true;
    } catch (e) {
      if (!e || e.status !== 404) throw e;
    }
    if (taken) throw existsError();
    const cur = await ghGet(contentsUrl(owner, name, from), token);
    await ghSend('PUT', contentsUrl(owner, name, to), token, { message, content: cur.content });
    await ghSend('DELETE', contentsUrl(owner, name, from), token, { message, sha: cur.sha });
    return;
  }
  const base = repoUrl(owner, name);
  const ref = await ghGet(`${base}/git/ref/heads/${encPath(branch)}`, token);
  const headSha = ref.object.sha;
  const head = await ghGet(`${base}/git/commits/${headSha}`, token);
  const source = await findEntry(base, token, head.tree.sha, from);
  if (!source) {
    const e = new Error('404');
    e.status = 404;
    throw e;
  }
  if (await findEntry(base, token, head.tree.sha, to)) throw existsError();
  const tree = await ghSend('POST', `${base}/git/trees`, token, {
    base_tree: head.tree.sha,
    tree: [
      { path: from, mode: source.mode, type: source.type, sha: null },
      { path: to, mode: source.mode, type: source.type, sha: source.sha },
    ],
  });
  const commit = await ghSend('POST', `${base}/git/commits`, token, { message, tree: tree.sha, parents: [headSha] });
  // force nélkül: ha közben valaki commitolt, a GitHub visszautasítja, és nem veszik el semmi.
  await ghSend('PATCH', `${base}/git/refs/heads/${encPath(branch)}`, token, { sha: commit.sha });
}
