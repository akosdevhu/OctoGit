import { ghGetAll } from './githubApi';
import { frequentRepos } from '../storage/views';

export const REL_SOURCE = { frequent: 'Gyakran nézett', watching: 'Figyelt', starred: 'Csillagozott' };

const REL_MAX_AGE = 120 * 86400000;

const REL_REPO_CAP = 120;

function releaseExcerpt(md) {
  if (!md) return '';
  let t = String(md)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/[*_`>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length > 200) t = t.slice(0, 200).replace(/\s+\S*$/, '') + '…';
  return t;
}

function releaseImage(md) {
  if (!md) return '';
  const text = String(md);
  const re = /!\[[^\]]*\]\((https?:\/\/[^)\s]+)[^)]*\)|<img[^>]+src=["'](https?:\/\/[^"']+)["']/gi;
  let m;
  while ((m = re.exec(text))) {
    const u = m[1] || m[2];
    if (u && !/\.svg(\?|#|$)|shields\.io|badgen\.net|badge/i.test(u)) return u;
  }
  return '';
}

export async function fetchReleaseFeed(token, starredNames) {
  const src = new Map();
  (await frequentRepos()).forEach((k) => src.set(k, 'frequent'));
  // A csillagozott előbb kap címkét, mint a figyelt: a GitHub sok repót magától figyeltté tesz, ezért a "Figyelt" címke félrevezető lenne.
  (starredNames || []).forEach((k) => {
    if (!src.has(k)) src.set(k, 'starred');
  });
  try {
    const watched = await ghGetAll('/user/subscriptions', token, 2);
    watched.forEach((r) => {
      if (r && r.full_name && !src.has(r.full_name)) src.set(r.full_name, 'watching');
    });
  } catch (e) {
    if (e && e.status === 401) throw e;
  }
  const keys = Array.from(src.keys()).slice(0, REL_REPO_CAP);
  if (!keys.length) return [];

  const chunks = [];
  for (let i = 0; i < keys.length; i += 25) chunks.push(keys.slice(i, i + 25));
  const out = [];
  let okChunks = 0;
  let lastErr = null;
  await Promise.all(
    chunks.map(async (batch) => {
      const query =
        'query{' +
        batch
          .map((k, i) => {
            const j = k.indexOf('/');
            return (
              `r${i}:repository(owner:${JSON.stringify(k.slice(0, j))},name:${JSON.stringify(k.slice(j + 1))}){` +
              'nameWithOwner owner{login avatarUrl} ' +
              'releases(first:2,orderBy:{field:CREATED_AT,direction:DESC}){nodes{name tagName description publishedAt createdAt isPrerelease isDraft url}}}'
            );
          })
          .join(' ') +
        '}';
      try {
        const res = await fetch('https://api.github.com/graphql', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ query }),
        });
        if (!res.ok) {
          const e = new Error(String(res.status));
          e.status = res.status;
          throw e;
        }
        const d = await res.json();
        const data = d && d.data;
        if (!data) throw new Error('graphql');
        okChunks += 1;
        batch.forEach((k, i) => {
          const r = data[`r${i}`];
          if (!r || !r.releases) return;
          (r.releases.nodes || []).forEach((n) => {
            if (!n || n.isDraft) return;
            const at = n.publishedAt || n.createdAt;
            const t = at ? new Date(at).getTime() : NaN;
            if (isNaN(t) || Date.now() - t > REL_MAX_AGE) return;
            const tag = n.tagName || '';
            const title = n.name && n.name !== tag ? n.name : '';
            out.push({
              id: n.url || `${r.nameWithOwner}#${tag}`,
              actor: r.owner.login,
              avatar: r.owner.avatarUrl,
              repo: r.nameWithOwner,
              tag,
              title,
              body: String(n.description || '').slice(0, 20000),
              image: releaseImage(n.description),
              at,
              t,
              pre: !!n.isPrerelease,
              source: src.get(k),
            });
          });
        });
      } catch (e) {
        lastErr = e;
      }
    })
  );
  if (okChunks === 0 && lastErr) throw lastErr;
  out.sort((x, y) => y.t - x.t);
  return out.slice(0, 40);
}
