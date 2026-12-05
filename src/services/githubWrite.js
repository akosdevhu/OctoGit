import { GH_API } from '../config/constants';
import { FS } from '../lib/optional';
import { isDemoRepo } from './demo/demoData';
import { demoRoute, demoUploadAsset } from './demo/demoRoutes';
import { ghGet, ghSend } from './githubApi';
import { readBase64 } from './pickers';
import { encPath } from '../utils/path';

export async function putNew(owner, name, token, branch, path, b64, message) {
  const url = `/repos/${owner}/${name}/contents/${encPath(path)}`;
  try {
    await ghSend('PUT', url, token, { message, content: b64, ...(branch ? { branch } : {}) });
  } catch (e) {
    if (e && e.status === 404 && branch) await ghSend('PUT', url, token, { message, content: b64 });
    else throw e;
  }
}

export async function runPool(items, limit, worker) {
  let next = 0;
  const n = Math.min(limit, items.length);
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const k = next++;
        await worker(items[k], k);
      }
    })
  );
}

export async function commitFiles(owner, name, token, branch, files, message, onProgress) {
  const base = `/repos/${owner}/${name}`;
  let ref = null;
  try {
    ref = await ghGet(`${base}/git/ref/heads/${encPath(branch)}`, token);
  } catch (e) {
    if (!e || (e.status !== 404 && e.status !== 409)) throw e;
  }
  if (!ref) {
    for (let i = 0; i < files.length; i++) {
      onProgress && onProgress(i + 1, files.length);
      await ghSend('PUT', `${base}/contents/${encPath(files[i].path)}`, token, {
        message,
        content: await readBase64(files[i].uri),
      });
    }
    return;
  }
  const headSha = ref.object.sha;
  const head = await ghGet(`${base}/git/commits/${headSha}`, token);
  const tree = new Array(files.length);
  let doneBlobs = 0;
  onProgress && onProgress(0, files.length);
  await runPool(files, 3, async (f, i) => {
    const b = await ghSend('POST', `${base}/git/blobs`, token, { content: await readBase64(f.uri), encoding: 'base64' });
    tree[i] = { path: f.path, mode: '100644', type: 'blob', sha: b.sha };
    doneBlobs++;
    onProgress && onProgress(doneBlobs, files.length);
  });
  const t = await ghSend('POST', `${base}/git/trees`, token, { base_tree: head.tree.sha, tree });
  const c = await ghSend('POST', `${base}/git/commits`, token, { message, tree: t.sha, parents: [headSha] });
  await ghSend('PATCH', `${base}/git/refs/heads/${encPath(branch)}`, token, { sha: c.sha });
}

export async function ghDelete(path, token) {
  if (!token) {
    const d = demoRoute('DELETE', path, {}, false);
    if (d !== undefined) return;
  }
  const res = await fetch(GH_API + path, {
    method: 'DELETE',
    headers: {
      Accept: 'application/vnd.github+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const e = new Error(String(res.status));
    e.status = res.status;
    throw e;
  }
}

export async function uploadAsset(owner, name, token, relId, f, onProgress, onTask) {
  if (!token && isDemoRepo(owner, name)) return demoUploadAsset(owner, name, relId, f, onProgress);
  const url = `https://uploads.github.com/repos/${owner}/${name}/releases/${relId}/assets?name=${encodeURIComponent(f.name)}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    'Content-Type': f.mime || 'application/octet-stream',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  if (FS && (FS.createUploadTask || FS.uploadAsync)) {
    const opts = {
      httpMethod: 'POST',
      uploadType: FS.FileSystemUploadType ? FS.FileSystemUploadType.BINARY_CONTENT : 0,
      headers,
    };
    let r;
    if (FS.createUploadTask) {
      const task = FS.createUploadTask(url, f.uri, opts, (p) => {
        if (onProgress && p && p.totalBytesExpectedToSend > 0) onProgress(p.totalBytesSent / p.totalBytesExpectedToSend);
      });
      onTask && onTask(task);
      r = await task.uploadAsync();
      if (!r) {
        const e = new Error('cancelled');
        e.cancelled = true;
        throw e;
      }
    } else {
      r = await FS.uploadAsync(url, f.uri, opts);
    }
    if (r.status < 200 || r.status >= 300) {
      const e = new Error(String(r.status));
      e.status = r.status;
      throw e;
    }
    return JSON.parse(r.body);
  }
  const blob = await (await fetch(f.uri)).blob();
  const res = await fetch(url, { method: 'POST', headers, body: blob });
  if (!res.ok) {
    const e = new Error(String(res.status));
    e.status = res.status;
    throw e;
  }
  return res.json();
}
