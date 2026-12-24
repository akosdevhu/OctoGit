import {
  DEMO_DB,
  DEMO_README,
  DEMO_X_REPOS,
  demoClone,
  demoErr,
  demoNow,
  demoSleep,
  demoXApiRepo,
  demoXFiles,
  demoXReleases,
  isDemoRepo,
} from './demoData';
import { fromBase64, toBase64 } from '../../utils/base64';
import { demoIssueRoute } from './demoIssues';

function demoExploreRoute(method, path, raw) {
  if (method !== 'GET') return undefined;
  const full = String(path);
  const qi = full.indexOf('?');
  const pathOnly = qi >= 0 ? full.slice(0, qi) : full;
  const qs = qi >= 0 ? full.slice(qi + 1) : '';
  const param = (k) => {
    const m = qs.match(new RegExp(`(?:^|&)${k}=([^&]*)`));
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  };
  const find = (o, n) => DEMO_X_REPOS.find((r) => r.owner.toLowerCase() === String(o).toLowerCase() && r.name.toLowerCase() === String(n).toLowerCase());
  const ownedBy = (o) => DEMO_X_REPOS.filter((r) => r.owner.toLowerCase() === String(o).toLowerCase());

  if (pathOnly === '/search/repositories') {
    const q = param('q');
    let list = DEMO_X_REPOS.slice();
    const cm = q.match(/created:>(\d{4}-\d{2}-\d{2})/);
    if (cm) {
      const cut = new Date(`${cm[1]}T00:00:00`).getTime();
      list = list.filter((r) => Date.now() - r.age * 86400000 >= cut);
    }
    const lm = q.match(/language:"?([^"\s]+)"?/i);
    if (lm) list = list.filter((r) => r.lang.toLowerCase() === lm[1].toLowerCase());
    const terms = q
      .replace(/created:>\S+/g, '')
      .replace(/language:"[^"]*"|language:\S+/gi, '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (terms.length) {
      list = list.filter((r) => {
        const hay = `${r.owner}/${r.name} ${r.desc} ${(r.topics || []).join(' ')} ${r.lang}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }
    list.sort((a, b) => b.stars - a.stars);
    return { total_count: list.length, items: list.map(demoXApiRepo) };
  }
  if (pathOnly === '/search/issues') {
    const m = param('q').match(/repo:([^/\s]+)\/(\S+)/);
    const r = m && find(m[1], m[2]);
    return r ? { total_count: 2 + (r.idx % 5), items: [] } : undefined;
  }
  let m = pathOnly.match(/^\/users\/([^/]+)$/);
  if (m) {
    const owned = ownedBy(decodeURIComponent(m[1]));
    if (!owned.length) return undefined;
    const o = owned[0];
    return {
      login: o.owner, type: o.org ? 'Organization' : 'User', name: o.owner,
      bio: 'Demó fejlesztő a teszt módhoz.', company: o.org ? '' : 'Demó Kft.', location: 'Budapest', blog: '',
      public_repos: owned.length, followers: 120 + o.idx * 37, following: o.org ? 0 : 12 + o.idx,
      html_url: `https://github.com/${o.owner}`, avatar_url: '',
    };
  }
  m = pathOnly.match(/^\/(?:users|orgs)\/([^/]+)\/repos$/);
  if (m) {
    const owned = ownedBy(decodeURIComponent(m[1]));
    if (!owned.length) return undefined;
    if (Number(param('page') || 1) > 1) return [];
    return owned.slice().sort((a, b) => b.stars - a.stars).map(demoXApiRepo);
  }
  m = pathOnly.match(/^\/repos\/([^/]+)\/([^/]+)(\/[^?]*)?$/);
  if (!m) return undefined;
  const r = find(m[1], m[2]);
  if (!r) return undefined;
  const rest = m[3] || '';
  if (rest === '') return demoXApiRepo(r);
  if (rest === '/readme') return { name: 'README.md', path: 'README.md' };
  if (rest === '/releases') return demoClone(demoXReleases(r));
  if (rest === '/contributors') {
    return [r.owner, 'demo-kodolo', 'minta-bela'].map((l) => ({ login: l, avatar_url: `demo:${l}` }));
  }
  if (rest.startsWith('/contents')) {
    const p = decodeURIComponent(rest.replace(/^\/contents\/?/, ''));
    const files = demoXFiles(r);
    const f = files.find((x) => x.path === p);
    if (f) {
      if (raw) return f.text;
      const b64 = toBase64(f.text);
      return { name: f.path.split('/').pop(), path: f.path, sha: `demo-x-${r.idx}`, type: 'file', size: f.text.length, encoding: 'base64', content: b64 };
    }
    const pre = p ? `${p}/` : '';
    const seen = new Map();
    files.forEach((x) => {
      if (!x.path.startsWith(pre)) return;
      const tail = x.path.slice(pre.length);
      const i = tail.indexOf('/');
      if (i < 0) seen.set(tail, { name: tail, path: x.path, sha: `demo-x-${r.idx}`, type: 'file', size: x.text.length });
      else if (!seen.has(tail.slice(0, i))) seen.set(tail.slice(0, i), { name: tail.slice(0, i), path: pre + tail.slice(0, i), sha: 'dir', type: 'dir', size: 0 });
    });
    if (p === '' || seen.size) return Array.from(seen.values());
    throw demoErr(404);
  }
  return undefined;
}

export function demoRoute(method, path, body, raw) {
  const issue = demoIssueRoute(method, path, body);
  if (issue !== undefined) return issue;
  const ex = demoExploreRoute(method, path, raw);
  if (ex !== undefined) return ex;
  const m = String(path).match(/^\/repos\/([^/]+)\/([^/?]+)(\/[^?]*)?(\?.*)?$/);
  if (!m || !isDemoRepo(m[1], m[2])) return undefined;
  const owner = m[1];
  const name = m[2];
  const rest = m[3] || '';
  const full = `${owner}/${name}`;
  if (!DEMO_DB.files) DEMO_DB.files = [{ path: 'README.md', b64: toBase64(DEMO_README), sha: 'demo-sha-1' }];

  if (rest === '') {
    if (method !== 'GET') return undefined;
    return {
      id: 1, name, full_name: full, owner: { login: owner, type: 'User' }, private: false, description: 'A demo project',
      default_branch: 'main', language: 'JavaScript', stargazers_count: 3, forks_count: 0, has_issues: true,
      html_url: `https://github.com/${full}`, permissions: { admin: true, maintain: true, push: true, triage: true, pull: true },
    };
  }
  if (rest === '/readme' && method === 'GET') return { name: 'README.md', path: 'README.md' };
  if (rest.startsWith('/git/')) throw demoErr(404);

  if (rest.startsWith('/contents')) {
    const p = decodeURIComponent(rest.replace(/^\/contents\/?/, ''))
      .split('/')
      .map((x) => x)
      .join('/');
    const f = DEMO_DB.files.find((x) => x.path === p);
    if (method === 'GET') {
      if (f) {
        if (raw) return fromBase64(f.b64);
        return { name: f.path.split('/').pop(), path: f.path, sha: f.sha, type: 'file', size: Math.floor((f.b64.length * 3) / 4), encoding: 'base64', content: f.b64 };
      }
      const pre = p ? p + '/' : '';
      const seen = new Map();
      DEMO_DB.files.forEach((x) => {
        if (!x.path.startsWith(pre)) return;
        const tail = x.path.slice(pre.length);
        const i = tail.indexOf('/');
        if (i < 0) seen.set(tail, { name: tail, path: x.path, sha: x.sha, type: 'file', size: Math.floor((x.b64.length * 3) / 4) });
        else if (!seen.has(tail.slice(0, i))) seen.set(tail.slice(0, i), { name: tail.slice(0, i), path: pre + tail.slice(0, i), sha: 'dir', type: 'dir', size: 0 });
      });
      if (p === '' || seen.size) return Array.from(seen.values());
      throw demoErr(404);
    }
    if (method === 'PUT') {
      if (f && !body.sha) throw demoErr(422);
      if (f && body.sha !== f.sha) throw demoErr(409);
      const nf = { path: p, b64: body.content || '', sha: `demo-sha-${++DEMO_DB.seq}` };
      if (f) DEMO_DB.files[DEMO_DB.files.indexOf(f)] = nf;
      else DEMO_DB.files.push(nf);
      return { content: { name: p.split('/').pop(), path: p, sha: nf.sha }, commit: { sha: `demo-commit-${DEMO_DB.seq}` } };
    }
    if (method === 'DELETE') {
      if (!f) throw demoErr(404);
      if (body.sha !== f.sha) throw demoErr(409);
      DEMO_DB.files = DEMO_DB.files.filter((x) => x !== f);
      return { commit: { sha: `demo-commit-${++DEMO_DB.seq}` } };
    }
    return undefined;
  }

  if (rest === '/releases/generate-notes' && method === 'POST') {
    return { name: body.tag_name, body: `## What's Changed\n* Demó változtatások\n\n**Full Changelog**: https://github.com/${full}/commits/${body.tag_name}` };
  }
  if (rest === '/releases' && method === 'GET') {
    return demoClone(DEMO_DB.releases.slice().sort((a, b) => (a.created_at < b.created_at ? 1 : -1)));
  }
  if (rest === '/releases' && method === 'POST') {
    if (DEMO_DB.releases.some((r) => r.tag_name === body.tag_name)) throw demoErr(422);
    const id = ++DEMO_DB.seq;
    const r = {
      id, tag_name: body.tag_name, name: body.name || body.tag_name, body: body.body || '', draft: !!body.draft,
      prerelease: !!body.prerelease, target_commitish: body.target_commitish || 'main', created_at: demoNow(),
      published_at: body.draft ? null : demoNow(), assets: [], author: { login: owner, avatar_url: null },
      html_url: `https://github.com/${full}/releases/tag/${body.tag_name}`,
      tarball_url: `https://api.github.com/repos/${full}/tarball/${body.tag_name}`,
      zipball_url: `https://api.github.com/repos/${full}/zipball/${body.tag_name}`,
    };
    DEMO_DB.releases.push(r);
    return demoClone(r);
  }
  let mm = rest.match(/^\/releases\/assets\/(\d+)$/);
  if (mm && method === 'DELETE') {
    DEMO_DB.releases.forEach((r) => (r.assets = r.assets.filter((a) => String(a.id) !== mm[1])));
    return null;
  }
  mm = rest.match(/^\/releases\/(\d+)$/);
  if (mm) {
    const r = DEMO_DB.releases.find((x) => String(x.id) === mm[1]);
    if (!r) throw demoErr(404);
    if (method === 'GET') return demoClone(r);
    if (method === 'DELETE') {
      DEMO_DB.releases = DEMO_DB.releases.filter((x) => x !== r);
      return null;
    }
    if (method === 'PATCH') {
      if (body.tag_name && body.tag_name !== r.tag_name && DEMO_DB.releases.some((x) => x !== r && x.tag_name === body.tag_name)) throw demoErr(422);
      ['tag_name', 'name', 'body', 'prerelease'].forEach((k) => body[k] !== undefined && (r[k] = body[k]));
      if (body.draft !== undefined) {
        if (r.draft && body.draft === false) r.published_at = demoNow();
        r.draft = !!body.draft;
      }
      r.html_url = `https://github.com/${full}/releases/tag/${r.tag_name}`;
      return demoClone(r);
    }
  }
  return undefined;
}

export async function demoUploadAsset(owner, name, relId, f, onProgress) {
  const r = DEMO_DB.releases.find((x) => x.id === relId);
  if (!r) throw demoErr(404);
  if (r.assets.some((a) => a.name === f.name)) throw demoErr(422);
  for (let i = 1; i <= 4; i++) {
    await demoSleep(120);
    onProgress && onProgress(i / 4);
  }
  const a = {
    id: ++DEMO_DB.seq, name: f.name, size: f.size || 0, content_type: f.mime || 'application/octet-stream', state: 'uploaded',
    download_count: 0, created_at: demoNow(), browser_download_url: f.uri,
  };
  r.assets.push(a);
  return demoClone(a);
}