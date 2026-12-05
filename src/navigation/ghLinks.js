import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Linking } from 'react-native';
import { GhLinkContext, parseGhUrl } from './ghLinkContext';
import { OwnerScreen } from '../screens/OwnerScreen';
import { RepoScreen } from '../screens/RepoScreen';
import { ThreadScreen } from '../screens/thread/ThreadScreen';
import { isGhHost, LINKS_IN_APP, openExternal } from '../utils/links';

export function useGhLinks() {
  const { token, starredSet, onToggleStar } = React.useContext(GhLinkContext);
  const [target, setTarget] = useState(null);
  const open = useCallback((href) => {
    const h = String(href || '').trim();
    const full = h.startsWith('//') ? `https:${h}` : h;
    const t = LINKS_IN_APP ? parseGhUrl(full) : null;
    if (t) {
      setTarget(t);
      return Promise.resolve();
    }
    return isGhHost(full) ? openExternal(full) : Linking.openURL(full);
  }, []);
  const close = () => setTarget(null);
  let layer = null;
  if (target && target.type === 'thread') {
    layer = (
      <ThreadScreen target={{ owner: target.owner, name: target.name, number: target.number }} token={token} onClose={close} />
    );
  } else if (target && target.type === 'repo') {
    layer = (
      <RepoScreen
        repo={{ owner: target.owner, name: target.name, desc: '', lang: '', stars: null, forks: null, isPrivate: false }}
        token={token}
        starredSet={starredSet}
        onToggleStar={onToggleStar}
        onClose={close}
      />
    );
  } else if (target && target.type === 'user') {
    layer = <OwnerScreen login={target.login} token={token} starredSet={starredSet} onToggleStar={onToggleStar} onClose={close} />;
  }
  return { open, layer };
}

let INITIAL_LINK_DONE = false;

export function GhIncomingLinks() {
  const gh = useGhLinks();
  const openRef = useRef(gh.open);
  openRef.current = gh.open;
  const lastFwd = useRef({ url: '', t: 0 });
  useEffect(() => {
    const go = (u) => {
      if (!u || !isGhHost(u)) return;
      if (LINKS_IN_APP && parseGhUrl(u)) {
        openRef.current(u).catch(() => {});
        return;
      }
      const now = Date.now();
      if (lastFwd.current.url === u && now - lastFwd.current.t < 4000) return;
      lastFwd.current = { url: u, t: now };
      openExternal(u).catch(() => {});
    };
    if (!INITIAL_LINK_DONE) {
      INITIAL_LINK_DONE = true;
      Linking.getInitialURL().then(go).catch(() => {});
    }
    const sub = Linking.addEventListener('url', (e) => go(e && e.url));
    return () => sub.remove();
  }, []);
  return gh.layer;
}
