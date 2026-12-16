import { GH_API } from '../config/constants';
import { setLogoutReason, getStoredToken, hasRefreshToken, refreshAccessToken } from '../../auth';
import { demoRoute } from './demo/demoRoutes';
import { fmtDate } from '../utils/format';

export async function ghGet(path, token, raw) {
  if (!token) {
    const d = demoRoute('GET', path, null, raw);
    if (d !== undefined) return d;
  }
  const res = await fetch(GH_API + path, {
    headers: {
      Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const e = new Error(String(res.status));
    e.status = res.status;
    throw e;
  }
  return raw ? res.text() : res.json();
}

export async function tokenReallyInvalid(token) {
  if (!token) return false;
  // Ha közben már lecserélték a tokent (megújítás), akkor a régi elutasítása nem számít
  try {
    const cur = await getStoredToken();
    if (cur && cur !== token) return false;
  } catch (e) {}
  let last = '';
  let refreshNote = '';
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(GH_API + '/user', {
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
      });
      if (res.ok) return false;
      if (res.status !== 401) return false;
      let msg = '';
      try {
        msg = String((await res.json()).message || '');
      } catch (e) {
        return false;
      }
      last = `${res.status} ${msg}`;
      if (!/bad credentials/i.test(msg)) return false;
    } catch (e) {
      return false;
    }
    // Lejárt access token: ha van refresh token, megújítjuk a kijelentkeztetés helyett
    if (i === 0 && (await hasRefreshToken())) {
      const r = await refreshAccessToken();
      if (r.ok || r.retry) return false;
      refreshNote = ` | megújítás sikertelen: ${r.reason}`;
      break;
    }
    if (i < 2) await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
  }
  // Debug: a kijelentkeztetés okának elmentése (a login képernyőn megjelenik)
  await setLogoutReason(`GitHub elutasította (${last})${refreshNote}, token vége: ...${token.slice(-4)}`);
  return true;
}

export async function ghSend(method, path, token, body) {
  if (!token) {
    const d = demoRoute(method, path, body || {}, false);
    if (d !== undefined) return d;
  }
  const res = await fetch(GH_API + path, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const e = new Error(String(res.status));
    e.status = res.status;
    try {
      const j = await res.json();
      const first = j && j.errors && j.errors[0];
      e.detail = (first && (typeof first === 'string' ? first : first.message || first.code)) || (j && j.message) || '';
    } catch (x) {
      e.detail = '';
    }
    throw e;
  }
  return res.json();
}

export function watchRepo(token, owner, name) {
  return ghSend('PUT', `/repos/${owner}/${name}/subscription`, token, { subscribed: true, ignored: false });
}

export async function unwatchRepo(token, owner, name) {
  const res = await fetch(`${GH_API}/repos/${owner}/${name}/subscription`, {
    method: 'DELETE',
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) throw new Error(String(res.status));
}

export const repoToFeed = (r) => ({
  id: String(r.id),
  owner: r.owner.login,
  name: r.name,
  desc: r.description || '',
  lang: r.language || '–',
  stars: r.stargazers_count || 0,
  forks: r.forks_count || 0,
  trend: fmtDate(r.pushed_at || r.updated_at) || 'Találat',
  topics: Array.isArray(r.topics) ? r.topics.slice(0, 5) : [],
  tags: [],
  url: r.html_url,
  avatar: r.owner.avatar_url,
  demoArt: !!r._demo,
});

export async function searchRepos(token, q) {
  const out = [];
  const seen = new Set();
  const push = (r) => {
    if (!r || !r.owner || seen.has(r.id)) return;
    seen.add(r.id);
    out.push(repoToFeed(r));
  };
  const direct = q.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (direct) {
    try {
      push(await ghGet(`/repos/${direct[1]}/${direct[2]}`, token));
    } catch (e) {}
  }
  try {
    const d = await ghGet(`/search/repositories?q=${encodeURIComponent(q)}&per_page=25`, token);
    ((d && d.items) || []).forEach(push);
  } catch (e) {
    if (!out.length) throw e;
  }
  return out;
}

export async function ghGetAll(path, token, maxPages) {
  const out = [];
  const max = maxPages || 5;
  for (let p = 1; p <= max; p++) {
    const sep = path.includes('?') ? '&' : '?';
    const page = await ghGet(`${path}${sep}per_page=100&page=${p}`, token);
    if (!Array.isArray(page)) break;
    out.push(...page);
    if (page.length < 100) break;
  }
  return out;
}