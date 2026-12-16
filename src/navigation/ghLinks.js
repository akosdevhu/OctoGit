import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Linking } from 'react-native';
import { GhLinkContext, parseGhUrl } from './ghLinkContext';
import { lazyScreen } from '../utils/lazyScreen';
import { isGhHost, LINKS_IN_APP, openExternal } from '../utils/links';

const OwnerScreen = lazyScreen(() => require('../screens/OwnerScreen').OwnerScreen);
const RepoScreen = lazyScreen(() => require('../screens/RepoScreen').RepoScreen);
const ThreadScreen = lazyScreen(() => require('../screens/thread/ThreadScreen').ThreadScreen);

let openCount = 0;

export function useGhLinks(onClosed) {
  const { token, starredSet, onToggleStar } = React.useContext(GhLinkContext);
  const [target, setTarget] = useState(null);
  // force: a kívülről érkező link akkor is az appban nyílik meg, ha a „linkek az appban” ki van kapcsolva.
  const open = useCallback((href, force) => {
    const h = String(href || '').trim();
    const full = h.startsWith('//') ? `https:${h}` : h;
    const t = force || LINKS_IN_APP ? parseGhUrl(full) : null;
    if (t) {
      // Az egyedi szám miatt egy új link mindig friss képernyőt nyit, nem a régit frissíti félig.
      openCount += 1;
      setTarget({ ...t, key: openCount });
      return Promise.resolve();
    }
    return isGhHost(full) ? openExternal(full) : Linking.openURL(full);
  }, []);
  const close = () => {
    setTarget(null);
    if (onClosed) onClosed();
  };
  let layer = null;
  if (target && target.type === 'thread') {
    layer = (
      <ThreadScreen
        key={target.key}
        target={{ owner: target.owner, name: target.name, number: target.number, commentId: target.commentId }}
        token={token}
        onClose={close}
      />
    );
  } else if (target && target.type === 'repo') {
    layer = (
      <RepoLink
        key={target.key}
        target={target}
        token={token}
        starredSet={starredSet}
        onToggleStar={onToggleStar}
        onClose={close}
      />
    );
  } else if (target && target.type === 'user') {
    layer = (
      <OwnerScreen key={target.key} login={target.login} token={token} starredSet={starredSet} onToggleStar={onToggleStar} onClose={close} />
    );
  }
  return { open, layer };
}

// A repó objektum csak egyszer készül el, különben a RepoScreen minden újrarajzoláskor elölről töltene.
function RepoLink({ target, ...props }) {
  const [repo] = useState(() => ({
    owner: target.owner,
    name: target.name,
    desc: '',
    lang: '',
    stars: null,
    forks: null,
    isPrivate: false,
    ...target.extra,
  }));
  return <RepoScreen repo={repo} {...props} />;
}

// A kívülről érkező link itt vár, amíg az app fel nem épül (bejelentkezés, betöltés),
// és akkor is megmarad, ha a felület közben újraépül. A figyelés az app indulásakor elkezdődik.
let pending = null;
let listener = null;
const receive = (url) => {
  if (!url || !isGhHost(url)) return;
  pending = url;
  if (listener) listener(url);
};
Linking.getInitialURL().then(receive).catch(() => {});
Linking.addEventListener('url', (e) => receive(e && e.url));

export function GhIncomingLinks({ onNotifications }) {
  const gh = useGhLinks(() => {
    pending = null;
  });
  const handler = useRef(null);
  const lastFwd = useRef({ url: '', t: 0 });
  handler.current = (u) => {
    if (parseGhUrl(u)) {
      gh.open(u, true).catch(() => {});
      return;
    }
    pending = null;
    if (/github\.com\/notifications/i.test(u) && onNotifications) {
      onNotifications();
      return;
    }
    // Amit az app nem tud megjeleníteni (pl. beállítások), azt a böngésző kapja.
    const now = Date.now();
    if (lastFwd.current.url === u && now - lastFwd.current.t < 4000) return;
    lastFwd.current = { url: u, t: now };
    openExternal(u).catch(() => {});
  };
  useEffect(() => {
    listener = (u) => handler.current(u);
    if (pending) handler.current(pending);
    return () => {
      listener = null;
    };
  }, []);
  return gh.layer;
}