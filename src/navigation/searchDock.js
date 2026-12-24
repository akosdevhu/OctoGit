import { useRef, useMemo, useEffect, useSyncExternalStore } from 'react';
import { Animated } from 'react-native';

// A fejlécbe beúszó kereső: a fejléc a képernyők FÖLÖTT van, ezért a mező nem a képernyőben, hanem külön
// rétegben (SearchDock) él. A képernyő és a réteg közös állapota itt van, oldalanként külön példányban.
const INITIAL = { query: '', filterVisible: false, filtersActive: false, onFilter: null, collapsed: false };

function createDock() {
  let state = INITIAL;
  const subs = new Set();
  const subscribe = (fn) => {
    subs.add(fn);
    return () => subs.delete(fn);
  };
  const snapshot = () => state;
  // A lista görgetési helye (natív meghajtás): a kereső és a sáv ezt követi.
  const scroll = new Animated.Value(0);
  const set = (patch) => {
    if (Object.keys(patch).every((k) => Object.is(state[k], patch[k]))) return;
    state = { ...state, ...patch };
    subs.forEach((fn) => fn());
  };
  const reset = () => {
    scroll.setValue(0);
    set(INITIAL);
  };
  return { scroll, set, reset, use: () => useSyncExternalStore(subscribe, snapshot) };
}

// 1 = valamelyik kereső szét van nyitva a fejlécben, ilyenkor a fejléc többi eleme eltűnik.
export const headerHide = new Animated.Value(0);

export const exploreDock = createDock();
export const reposDock = createDock();

// A képernyő listájának (PullScroll) bekötése. travel: ennyi görgetés alatt ér fel a mező a fejlécbe.
// Visszaadja a PullScroll propjait és a rögzített sáv feljebb csúszását (lift).
export function useDockScroll(dock, travel, rowH) {
  const listRef = useRef(null);
  useEffect(() => dock.reset, [dock]);
  const lift = useMemo(
    () => dock.scroll.interpolate({ inputRange: [0, travel], outputRange: [0, -rowH], extrapolate: 'clamp' }),
    [dock, travel, rowH]
  );
  // Ha a lista félúton állna meg, a közelebbi végállásra igazodik.
  const snap = (e) => {
    const { contentOffset, velocity, contentSize, layoutMeasurement } = e.nativeEvent;
    const y = contentOffset.y;
    if (velocity && Math.abs(velocity.y) > 0.05) return; // még lendül: a lendület végén igazítunk
    if (y <= 0 || y >= travel || contentSize.height - layoutMeasurement.height < travel) return;
    const list = listRef.current;
    if (list && list.scrollTo) list.scrollTo({ y: y > travel / 2 ? travel : 0, animated: true });
  };
  return {
    lift,
    scrollProps: {
      ref: listRef,
      scrollAnim: dock.scroll,
      chipLift: rowH,
      onScroll: (e) => dock.set({ collapsed: e.nativeEvent.contentOffset.y >= travel - 1 }),
      onScrollEndDrag: snap,
      onMomentumScrollEnd: snap,
    },
  };
}
