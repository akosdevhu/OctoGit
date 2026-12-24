import React, { useMemo } from 'react';
import { useGhLinks } from './ghLinks';

// Közös „kattintható név / profilkép / repónév” megoldás.
//   go.user(login)      -> a profilt megnyitó függvény
//   go.repo(owner, név) -> a repót megnyitó függvény
// Ha nincs mit megnyitni (üres, „ghost”, vagy éppen azon a profilon vagyunk), undefined jön vissza,
// így a koppintás a mögötte lévő kártyáé marad.
export function makeGo(open, self) {
  const me = String(self || '').toLowerCase();
  const start = (path) => () => {
    open(`https://github.com/${path}`, true).catch(() => {});
  };
  return {
    user: (login) => (!login || login === 'ghost' || String(login).toLowerCase() === me ? undefined : start(login)),
    repo: (owner, name) => (owner && name ? start(`${owner}/${name}`) : undefined),
  };
}

const NONE = { user: () => undefined, repo: () => undefined };

export const GhNavContext = React.createContext(NONE);

export const useGo = () => React.useContext(GhNavContext);

// Minden olyan képernyőre (Modal belsejébe) kell, ahol kattintható név van:
// a megnyíló oldal így mindig az aktuális képernyő FÖLÖTT jelenik meg.
export function GhHost({ children, self }) {
  const { open, layer } = useGhLinks();
  const go = useMemo(() => makeGo(open, self), [open, self]);
  return (
    <GhNavContext.Provider value={go}>
      {children}
      {layer}
    </GhNavContext.Provider>
  );
}
