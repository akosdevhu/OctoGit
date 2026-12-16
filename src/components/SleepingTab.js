import { useEffect, useRef, useState } from 'react';

const differs = (a, b) => a.length !== b.length || a.some((v, i) => !Object.is(v, b[i]));

// Alvó mód egy fülnek: a fül végig fel van építve, de csak akkor rajzolódik újra, ha a saját adatai (deps) változnak.
// Lapozáskor nem történik semmi: a kész fül egyszerűen becsúszik.
//   deps      : minden, amitől a fül tartalma függ (mindig ugyanannyi elem!)
//   isVisible : függvény, megmondja, hogy épp ez a fül látszik-e
//   delay     : a nem látható fül ennyit vár a háttérfrissítéssel
//   render    : függvény, amely a fül tartalmát adja
export function SleepingTab({ deps, isVisible, delay = 800, render }) {
  const cache = useRef(null);
  const drawn = useRef(null); // ezekkel az adatokkal rajzoltunk utoljára
  const latest = useRef({ deps, render });
  latest.current = { deps, render };
  const [, setTick] = useState(0);

  // A látható fül azonnal követi a változást; a nem látható a régi elemet adja vissza,
  // így a React az egész fület kihagyja az újrarajzolásból.
  if (drawn.current === null || (differs(deps, drawn.current) && isVisible())) {
    cache.current = render();
    drawn.current = deps;
  }

  useEffect(() => {
    if (!differs(deps, drawn.current)) return undefined;
    const t = setTimeout(() => {
      cache.current = latest.current.render();
      drawn.current = latest.current.deps;
      setTick((n) => n + 1);
    }, delay);
    return () => clearTimeout(t);
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  return cache.current;
}