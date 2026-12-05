import { EXPLORE_RANGES, GH_EXPLORE_RAW, sinceDate, topicLogo } from '../data/explore';
import { ghGet, repoToFeed } from './githubApi';

export async function fetchTrending(token, rangeKey, lang) {
  const r = EXPLORE_RANGES.find((x) => x.key === rangeKey) || EXPLORE_RANGES[1];
  let q = `created:>${sinceDate(r.days)}`;
  if (lang) q += ` language:"${lang}"`;
  const d = await ghGet(`/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=30`, token);
  return ((d && d.items) || [])
    .filter((x) => x && x.owner)
    .map((x) => ({ ...repoToFeed(x), trend: r.label, period: r.key, ownerType: x.owner.type }));
}

async function fetchByQuery(token, q) {
  const d = await ghGet(`/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=30`, token);
  return ((d && d.items) || []).filter((x) => x && x.owner).map(repoToFeed);
}

async function fetchCollectionRepos(token, slug) {
  const res = await fetch(`${GH_EXPLORE_RAW}/collections/${slug}/index.md`);
  if (!res.ok) {
    const e = new Error(String(res.status));
    e.status = res.status;
    throw e;
  }
  const md = await res.text();
  const fm = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const head = fm ? fm[1] : md;
  const re = /^[ \t]*-[ \t]+["']?([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)["']?[ \t]*\r?$/gm;
  const names = [];
  let m;
  while ((m = re.exec(head)) && names.length < 30) {
    if (names.indexOf(m[1]) === -1) names.push(m[1]);
  }
  const out = [];
  for (let i = 0; i < names.length; i += 6) {
    const part = await Promise.all(
      names.slice(i, i + 6).map((n) =>
        ghGet(`/repos/${n}`, token)
          .then((r) => (r && r.owner ? repoToFeed(r) : null))
          .catch(() => null)
      )
    );
    part.forEach((x) => x && out.push(x));
  }
  return out;
}

async function fetchFeaturedTopics(token) {
  const d = await ghGet('/search/topics?q=is:featured&per_page=30', token);
  return ((d && d.items) || []).map((t) => ({
    name: t.name,
    title: t.display_name || t.name,
    desc: t.short_description || '',
    logo: t.logo_url || topicLogo(t.name),
  }));
}

function trendingDevs(list) {
  const m = new Map();
  list.forEach((f) => {
    const cur = m.get(f.owner) || { login: f.owner, avatar: f.avatar, type: f.ownerType, stars: 0, top: f };
    cur.stars += f.stars;
    if (f.stars > cur.top.stars) cur.top = f;
    m.set(f.owner, cur);
  });
  return Array.from(m.values()).sort((a, b) => b.stars - a.stars);
}
