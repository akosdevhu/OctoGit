import { useState, useRef, useEffect, useCallback } from 'react';
import { ghGetAll } from '../services/githubApi';
import { loadPinned, savePinned } from '../storage/prefs';
import { fmtDate } from '../utils/format';

export function usePinnedRepos() {
  const [pinnedKeys, setPinnedKeys] = useState([]);
  const loaded = useRef(false);
  useEffect(() => {
    let alive = true;
    loadPinned().then((keys) => {
      if (!alive) return;
      setPinnedKeys((cur) => Array.from(new Set([...keys, ...cur])));
      loaded.current = true;
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (loaded.current) savePinned(pinnedKeys);
  }, [pinnedKeys]);
  const togglePin = useCallback((r) => {
    const k = `${r.owner}/${r.name}`;
    setPinnedKeys((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
  }, []);
  return { pinnedKeys, setPinnedKeys, togglePin };
}

export function useWatchedRepos(token) {
  const [watched, setWatched] = useState([]);
  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    ghGetAll('/user/subscriptions', token, 2)
      .then((list) => {
        if (!alive) return;
        setWatched(
          list
            .filter((r) => r && r.owner && r.name)
            .map((r) => ({
              id: `w${r.id}`,
              owner: r.owner.login,
              name: r.name,
              desc: r.description || '',
              lang: r.language || '–',
              stars: r.stargazers_count || 0,
              forks: r.forks_count || 0,
              updated: fmtDate(r.pushed_at || r.updated_at) || '',
              isPrivate: !!r.private,
              scope: ['watching'],
              url: r.html_url,
            }))
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [token]);
  return { watched, setWatched };
}
