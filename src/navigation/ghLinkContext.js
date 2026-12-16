import React from 'react';

const GH_RESERVED = new Set([
  'settings', 'notifications', 'login', 'logout', 'signup', 'join', 'explore', 'topics', 'trending', 'collections',
  'marketplace', 'sponsors', 'features', 'pricing', 'about', 'orgs', 'organizations', 'search', 'pulls', 'issues',
  'new', 'codespaces', 'apps', 'enterprise', 'events', 'security', 'readme', 'site', 'contact', 'customer-stories',
]);

const dec = (s) => {
  try {
    return decodeURIComponent(s);
  } catch (e) {
    return s;
  }
};

// GitHub cím -> az appon belüli cél.
//   { type: 'user' | 'thread' | 'repo', ... }, repónál az „extra” mondja meg, a repón belül hova.
export function parseGhUrl(u) {
  const m = String(u || '')
    .trim()
    .match(/^(?:https?:)?\/\/(?:www\.)?github\.com\/([^/?#]+)(?:\/([^/?#]+))?(?:\/([^?#]*))?(?:\?[^#]*)?(?:#(.*))?$/i);
  if (!m) return null;
  const owner = m[1];
  if (GH_RESERVED.has(owner.toLowerCase())) return null;
  if (!m[2]) return { type: 'user', login: owner };
  const name = m[2].replace(/\.git$/i, '');
  const rest = (m[3] || '').replace(/\/+$/, '');
  const hash = m[4] || '';
  if (/^(?:archive|raw|releases\/download)\//i.test(rest)) return null;

  const im = rest.match(/^(?:issues|pull)\/(\d+)/i);
  if (im) {
    const c = hash.match(/^(?:issuecomment-|discussion_r)(\d+)$/);
    return { type: 'thread', owner, name, number: Number(im[1]), commentId: c ? Number(c[1]) : null };
  }

  const repo = (extra) => ({ type: 'repo', owner, name, extra });
  if (/^issues$/i.test(rest)) return repo({ list: 'issue' });
  if (/^pulls$/i.test(rest)) return repo({ list: 'pr' });
  if (/^releases$/i.test(rest)) return repo({ relAll: true });
  if (/^releases\/latest$/i.test(rest)) return repo({ relLatest: true });
  const tag = rest.match(/^releases\/tag\/(.+)$/i);
  if (tag) return repo({ relTag: dec(tag[1]) });
  // blob/<ág>/<útvonal> vagy tree/<ág>/<útvonal> (az ágat egy szakasznak vesszük)
  const file = rest.match(/^(?:blob|tree)\/[^/]+\/(.+)$/i);
  if (file) return repo({ initialPath: dec(file[1]) });
  return repo(null);
}

export const GhLinkContext = React.createContext({ token: null, starredSet: new Set(), onToggleStar: () => {}, watchedSet: new Set(), onToggleWatch: null });