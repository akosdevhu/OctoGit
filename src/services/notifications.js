// Értesítések közvetlenül a GitHub API-ról: az olvasottak is (all=true), a legfrissebb elöl.
import { ghGet } from './githubApi';
import { agoStr } from '../utils/format';
import { apiToHtml } from '../utils/path';

const PAGE = 50; // ennél többet ez a végpont egy oldalon nem ad
const MAX_PAGES = 4;

const REASONS = {
  review_requested: ['review', 'review kérés'],
  assign: ['assign', 'hozzád rendelték'],
  mention: ['mention', 'megemlítés'],
  team_mention: ['mention', 'megemlítés'],
  comment: ['comment', 'hozzászólás'],
  subscribed: ['watch', 'követett'],
};

const toNotif = (t) => {
  const [reason, meta] = REASONS[t.reason] || [t.reason, 'értesítés'];
  const repo = (t.repository && t.repository.full_name) || '';
  const subject = t.subject || {};
  return {
    id: String(t.id),
    repo,
    title: subject.title || '',
    reason,
    meta,
    time: agoStr(t.updated_at),
    updatedAt: t.updated_at || '',
    unread: !!t.unread,
    url: apiToHtml(subject.url, t.repository && t.repository.html_url),
  };
};

export const byDate = (a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));

export async function fetchNotifs(token) {
  const out = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const list = await ghGet(`/notifications?all=true&per_page=${PAGE}&page=${page}`, token);
    if (!Array.isArray(list)) break;
    out.push(...list);
    if (list.length < PAGE) break;
  }
  return out.map(toNotif).sort(byDate);
}
