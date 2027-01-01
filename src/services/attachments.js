import { T2 } from '../i18n/index';
import { UPLOAD_FILE_MAX } from '../config/constants';
import { ghGet, ghSend } from './githubApi';
import { readBase64 } from './pickers';
import { encPath } from '../utils/path';

// A GitHub saját issue-csatolmány feltöltőjének nincs nyilvános API-ja, ezért a fájlok egy külön ágra kerülnek:
// írási joggal a cél repóba, egyébként a felhasználó saját, nyilvános „octogit-attachments” repójába.
export const ATTACH_BRANCH = 'octogit-attachments';
const OWN_REPO = 'octogit-attachments';
const IMAGE_RE = /\.(png|jpe?g|gif|webp|svg|avif|heic|heif|bmp)$/i;

// Egyszerre csak egy feltöltés fut: a párhuzamos commitok ütköznének ugyanazon az ágon.
let chain = Promise.resolve();
const queued = (fn) => {
  const p = chain.then(fn);
  chain = p.catch(() => {});
  return p;
};

const safeName = (n) =>
  String(n || 'file')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[-.]+/, '') || 'file';

const ownRepo = async (token) => {
  const me = await ghGet('/user', token);
  const full = `${me.login}/${OWN_REPO}`;
  try {
    await ghGet(`/repos/${full}`, token);
  } catch (e) {
    if (!e || e.status !== 404) throw e;
    await ghSend('POST', '/user/repos', token, {
      name: OWN_REPO,
      description: 'Files attached to issues and pull requests from OctoGit',
      private: false,
      auto_init: true,
    });
  }
  return full;
};

// Az ág előzmény nélkül jön létre, így a repó kódját nem érinti.
const ensureBranch = async (full, token) => {
  const base = `/repos/${full}/git`;
  try {
    await ghGet(`${base}/ref/heads/${ATTACH_BRANCH}`, token);
    return;
  } catch (e) {
    if (!e || e.status !== 404) throw e;
  }
  const tree = await ghSend('POST', `${base}/trees`, token, {
    tree: [{ path: 'README.md', mode: '100644', type: 'blob', content: 'Attachments uploaded from OctoGit.\n' }],
  });
  const commit = await ghSend('POST', `${base}/commits`, token, { message: 'Create attachments branch [skip ci]', tree: tree.sha, parents: [] });
  await ghSend('POST', `${base}/refs`, token, { ref: `refs/heads/${ATTACH_BRANCH}`, sha: commit.sha });
};

// Feltölti a fájlt, és a szövegbe illeszthető markdownt adja vissza.
export function uploadAttachment({ owner, name, token, canPush }, file) {
  return queued(async () => {
    if (file.size > UPLOAD_FILE_MAX) throw new Error(T2('A fájl nagyobb, mint 25 MB.', 'The file is larger than 25 MB.'));
    const full = canPush ? `${owner}/${name}` : await ownRepo(token);
    await ensureBranch(full, token);
    const fname = safeName(file.name);
    const path = `files/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}/${fname}`;
    await ghSend('PUT', `/repos/${full}/contents/${encPath(path)}`, token, {
      message: `Attach ${fname} [skip ci]`,
      content: await readBase64(file.uri),
      branch: ATTACH_BRANCH,
    });
    const url = `https://github.com/${full}/blob/${ATTACH_BRANCH}/${path}?raw=true`;
    const label = String(file.name || fname).replace(/[[\]\n]/g, ' ');
    return { name: label, url, md: `${IMAGE_RE.test(fname) ? '!' : ''}[${label}](${url})` };
  });
}
