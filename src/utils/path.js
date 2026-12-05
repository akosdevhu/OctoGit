export const parentDir = (p) => (p.includes('/') ? p.split('/').slice(0, -1).join('/') : '');

export const joinPath = (d, n) => (d ? `${d}/${n}` : n);

export const validPath = (p) => p.split('/').every((s) => s && s !== '.' && s !== '..' && s.toLowerCase() !== '.git');

export const encPath = (p) => p.split('/').map(encodeURIComponent).join('/');

export function resolveRepoPath(rel, dir) {
  let p = String(rel).split('#')[0].split('?')[0];
  try {
    p = decodeURIComponent(p);
  } catch (e) {}
  const parts = p.startsWith('/') ? [] : String(dir || '').split('/').filter(Boolean);
  p.split('/').forEach((s) => {
    if (s === '..') parts.pop();
    else if (s && s !== '.') parts.push(s);
  });
  return parts.join('/');
}

export const isAbsUrl = (u) => /^(https?:)?\/\//i.test(u) || /^data:/i.test(u);

export const ghRawUrl = (u) => {
  const m = u.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/i);
  if (m) return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3].split('?')[0]}`;
  return u.startsWith('//') ? 'https:' + u : u;
};

export const apiToHtml = (u, repoHtml) => {
  if (!u) return repoHtml || null;
  return String(u)
    .replace('https://api.github.com/repos/', 'https://github.com/')
    .replace('/pulls/', '/pull/')
    .replace('/commits/', '/commit/');
};
