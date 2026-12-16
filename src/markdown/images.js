import { MIME } from '../config/constants';
import { ghGet } from '../services/githubApi';
import { encPath } from '../utils/path';

const imgCache = new Map();

export function loadRepoImage(owner, name, path, token, ref) {
  const key = `${owner}/${name}/${ref || ''}/${path}`;
  if (imgCache.has(key)) return imgCache.get(key);
  const p = (async () => {
    const j = await ghGet(`/repos/${owner}/${name}/contents/${encPath(path)}${ref ? `?ref=${encodeURIComponent(ref)}` : ''}`, token);
    let b64 = j && j.encoding === 'base64' ? String(j.content || '').replace(/\s/g, '') : '';
    if (!b64 && j && j.sha) {
      const b = await ghGet(`/repos/${owner}/${name}/git/blobs/${j.sha}`, token);
      b64 = String(b.content || '').replace(/\s/g, '');
    }
    if (!b64) throw new Error('empty');
    const ext = (path.split('.').pop() || '').toLowerCase();
    return `data:${MIME[ext] || 'image/png'};base64,${b64}`;
  })();
  imgCache.set(key, p);
  if (imgCache.size > 40) imgCache.delete(imgCache.keys().next().value);
  p.catch(() => imgCache.delete(key));
  return p;
}

export const BADGE_RE =
  /img\.shields\.io|badgen\.net|badge\.fury\.io|badges?\.|\/badge(\.svg|\/|\?)|travis-ci|codecov\.io|coveralls\.io|github\.com\/[^/]+\/[^/]+\/(actions|workflows)/i;
