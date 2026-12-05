import { useState, useEffect } from 'react';

const BANNERS = new Map();

const bannerSubs = new Map();

let bannerQueue = [];

let bannerTimer = null;

let bannerToken = null;

async function flushBanners() {
  bannerTimer = null;
  const batch = bannerQueue.splice(0, 30);
  if (bannerQueue.length) bannerTimer = setTimeout(flushBanners, 150);
  if (!batch.length) return;
  const query =
    'query{' +
    batch
      .map((k, i) => {
        const j = k.indexOf('/');
        return `r${i}:repository(owner:${JSON.stringify(k.slice(0, j))},name:${JSON.stringify(k.slice(j + 1))}){usesCustomOpenGraphImage openGraphImageUrl}`;
      })
      .join(' ') +
    '}';
  let data = null;
  try {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${bannerToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    const d = await res.json();
    data = d && d.data;
  } catch (e) {
    data = null;
  }
  batch.forEach((k, i) => {
    const r = data && data[`r${i}`];
    BANNERS.set(k, r && r.usesCustomOpenGraphImage && r.openGraphImageUrl ? r.openGraphImageUrl : '');
    (bannerSubs.get(k) || []).forEach((f) => f());
    bannerSubs.delete(k);
  });
}

export function useRepoBanner(token, owner, name) {
  const [, bump] = useState(0);
  const key = `${owner}/${name}`;
  useEffect(() => {
    if (!token || !owner || !name || BANNERS.has(key)) return undefined;
    const fn = () => bump((n) => n + 1);
    const subs = bannerSubs.get(key) || [];
    subs.push(fn);
    bannerSubs.set(key, subs);
    if (!bannerQueue.includes(key)) bannerQueue.push(key);
    bannerToken = token;
    if (!bannerTimer) bannerTimer = setTimeout(flushBanners, 60);
    return () => {
      const cur = bannerSubs.get(key);
      if (cur) bannerSubs.set(key, cur.filter((f) => f !== fn));
    };
  }, [key, token]);
  return BANNERS.get(key) || '';
}
