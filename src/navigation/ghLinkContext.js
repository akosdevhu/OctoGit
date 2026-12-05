import React from 'react';

const GH_RESERVED = new Set([
  'settings', 'notifications', 'login', 'logout', 'signup', 'join', 'explore', 'topics', 'trending', 'collections',
  'marketplace', 'sponsors', 'features', 'pricing', 'about', 'orgs', 'organizations', 'search', 'pulls', 'issues',
  'new', 'codespaces', 'apps', 'enterprise', 'events', 'security', 'readme', 'site', 'contact', 'customer-stories',
]);

export function parseGhUrl(u) {
  const m = String(u || '')
    .trim()
    .match(/^(?:https?:)?\/\/(?:www\.)?github\.com\/([^/?#]+)(?:\/([^/?#]+))?(?:\/([^?#]*))?/i);
  if (!m) return null;
  const owner = m[1];
  if (GH_RESERVED.has(owner.toLowerCase())) return null;
  if (!m[2]) return { type: 'user', login: owner };
  const name = m[2].replace(/\.git$/i, '');
  const rest = m[3] || '';
  if (/^(?:archive|raw|releases\/download)\//i.test(rest)) return null;
  const im = rest.match(/^(?:issues|pull)\/(\d+)/i);
  if (im) return { type: 'thread', owner, name, number: Number(im[1]) };
  return { type: 'repo', owner, name };
}

export const GhLinkContext = React.createContext({ token: null, starredSet: new Set(), onToggleStar: () => {}, watchedSet: new Set(), onToggleWatch: null });
