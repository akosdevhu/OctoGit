import { useEffect, useRef, useState } from 'react';

// Fokozatos felépítés: a lista először csak az első `first` elemet rajzolja ki, a többit kisebb adagokban, a háttérben tölti fel.
// A végeredmény ugyanaz, mint a teljes lista, de a kezdő képkocka (fülváltás, új találatok) sokkal olcsóbb.
export function useProgressive(list, first = 8, step = 8, gap = 60) {
  const total = list ? list.length : 0;
  const [n, setN] = useState(first);
  const last = useRef(list);
  let cur = n;
  // Új lista (más nézet, keresés, szűrő) esetén újra az elejéről indul, még ugyanabban a renderben (nincs egy villanásnyi teljes lista).
  if (last.current !== list) {
    last.current = list;
    cur = first;
    if (n !== first) setN(first);
  }
  useEffect(() => {
    if (cur >= total) return undefined;
    // Sima időzítő: az InteractionManager az újabb React Native verziókból kikerült, ezért nem használjuk.
    const t = setTimeout(() => setN((c) => c + step), gap);
    return () => clearTimeout(t);
  }, [cur, total, step, gap]);
  return list ? (cur >= total ? list : list.slice(0, cur)) : list;
}
