import { GH_API } from '../config/constants';
import { setLogoutReason, getStoredToken, hasRefreshToken, refreshAccessToken } from '../../auth';
import { demoRoute } from './demo/demoRoutes';
import { cacheEpoch, cacheGet, cacheSet, clearHttpCache, dedupe } from './httpCache';
import { fmtDate } from '../utils/format';

// Feltételes lekérés (ETag) + kérés-összevonás (lásd httpCache.js): a változatlan adat 304-es, üres válasz,
// az egyszerre induló azonos kérések (pl. ugyanaz a repó több helyről) egyetlen hálózati kérésen osztoznak.
async function fetchText(path, token, raw, key) {
  const hit = cacheGet(key);
  const ep = cacheEpoch();
  const res = await fetch(GH_API + path, {
    headers: {
      Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      // A GitHub a válaszokat 60 mp-ig gyorsítótárazhatónak jelöli, ezért az eszköz régi adatot adna vissza egy kiadás vagy
      // módosítás után. A no-cache miatt minden kérés újraellenőrzi (ETag-gel: ha nem változott, a 304 válasz olcsó).
      'Cache-Control': 'no-cache',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(hit ? { 'If-None-Match': hit.etag } : {}),
    },
  });
  if (res.status === 304 && hit) return hit.text;
  if (!res.ok) {
    if (res.status === 401 && token) clearHttpCache();
    const e = new Error(String(res.status));
    e.status = res.status;
    throw e;
  }
  const text = await res.text();
  const etag = res.headers && res.headers.get ? res.headers.get('etag') : null;
  if (etag) cacheSet(key, etag, text, ep);
  return text;
}

export async function ghGet(path, token, raw) {
  if (!token) {
    const d = demoRoute('GET', path, null, raw);
    if (d !== undefined) return d;
  }
  // A kulcsban a hitelesítés megléte is benne van: a belépett és a névtelen válasz nem keveredhet.
  const key = `${raw ? 'r' : 'j'}${token ? 'a' : 'n'}|${path}`;
  const text = await dedupe(key, () => fetchText(path, token, raw, key));
  // Minden hívó a saját példányt kapja (a szöveget osztjuk, a parse hívónként történik).
  return raw ? text : JSON.parse(text);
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

// Fiókok (felhasználók és szervezetek) keresése. Pontos felhasználónévnél a találat előre kerül.
export async function searchUsers(token, query) {
  const q = String(query || '').trim().replace(/^@/, '');
  const out = [];
  const seen = new Set();
  const push = (u) => {
    if (!u || !u.login) return;
    const k = u.login.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ login: u.login, avatar: u.avatar_url || '', type: u.type || 'User' });
  };
  if (!q) return out;
  if (/^[A-Za-z0-9-]+$/.test(q)) {
    try {
      push(await ghGet(`/users/${q}`, token));
    } catch (e) {}
  }
  try {
    const d = await ghGet(`/search/users?q=${encodeURIComponent(q)}&per_page=25`, token);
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