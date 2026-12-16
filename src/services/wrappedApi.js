import { ghGet } from './githubApi';

const MAX_PAGES = 5; // a GitHub keresés legfeljebb 1000 találatot ad, ebből 500-ig olvasunk

async function countByRepo(token, query) {
  const counts = {};
  let total = 0;
  for (let p = 1; p <= MAX_PAGES; p++) {
    const d = await ghGet(`/search/issues?q=${encodeURIComponent(query)}&per_page=100&page=${p}`, token);
    const items = (d && d.items) || [];
    if (d && typeof d.total_count === 'number') total = d.total_count;
    items.forEach((it) => {
      const m = /\/repos\/([^/]+\/[^/]+)$/.exec(String(it.repository_url || ''));
      if (m) counts[m[1]] = (counts[m[1]] || 0) + 1;
    });
    if (items.length < 100) break;
  }
  return { counts, total };
}

// A GitHubon az adott évben létrehozott saját issue-k és pull requestek repónként (az appon kívüliek is).
// Hiba esetén az adott mező null, a képernyő ilyenkor az app saját számlálóját mutatja.
export async function fetchYearStats(token, login, year) {
  if (!token || !login) return { issues: null, prs: null };
  const range = `created:${year}-01-01..${year}-12-31`;
  const [issues, prs] = await Promise.all([
    countByRepo(token, `author:${login} is:issue ${range}`).catch(() => null),
    countByRepo(token, `author:${login} is:pr ${range}`).catch(() => null),
  ]);
  return { issues, prs };
}
