import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, Animated, PanResponder, ActivityIndicator, Dimensions, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ActivityRow } from '../components/ActivityRow';
import { FeedCard } from '../components/FeedCard';
import { FilterSheet } from '../components/FilterSheet';
import { PullScroll } from '../components/PullScroll';
import { WatchSwipe } from '../components/WatchSwipe';
import { Btn } from '../components/ui/Btn';
import { EmptyText } from '../components/ui/EmptyText';
import { SearchBar } from '../components/ui/SearchBar';
import { SegmentedPill } from '../components/ui/SegmentedPill';
import { EXPLORE_VIEWS } from '../data/explore';
import { useProgressive } from '../hooks/useProgressive';
import { tr } from '../i18n/index';
import { OwnerScreen } from './OwnerScreen';
import { demoXActivity } from '../services/demo/demoData';
import { fetchTrending } from '../services/exploreApi';
import { ghGet, repoToFeed, searchRepos } from '../services/githubApi';
import { fetchReleaseFeed } from '../services/releaseFeed';
import { sharedStyles } from '../styles/shared';
import { C, GLASS, SQ } from '../theme/colors';
import { ic } from '../theme/icons';
import { BOTTOM_EXTRA, HeaderInsetContext } from '../theme/insets';
import { moveTo } from '../theme/motion';
import { errText } from '../utils/errors';
import { fmt, fmtDate } from '../utils/format';
import { isM3, themedStyles } from '../theme/theme';

export function ExploreScreen({ token, login, starredSet, watchedSet, onToggleStar, onToggleWatch, onOpen }) {
  const hdrInset = React.useContext(HeaderInsetContext);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('activity');
  const [range, setRange] = useState('week');
  const [lang, setLang] = useState('all');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [delta, setDelta] = useState({});
  const [events, setEvents] = useState([]);
  const [evLoading, setEvLoading] = useState(false);
  const [evError, setEvError] = useState('');
  const [results, setResults] = useState(null);
  // Hosszú listáknál az elemek adagonként épülnek fel (az első képkocka olcsó marad).
  const shownItems = useProgressive(items);
  const shownEvents = useProgressive(events);
  const shownResults = useProgressive(results);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState('');
  const [ownerView, setOwnerView] = useState(null);
  const sseq = useRef(0);
  const lseq = useRef(0);
  const aseq = useRef(0);
  const searchOn = query.trim().length > 0;
  const [filterOpen, setFilterOpen] = useState(false);
  const showFilterBtn = !searchOn && filter === 'trending';
  const filtersActive = range !== 'week' || lang !== 'all';
  const filterAnim = useRef(new Animated.Value(showFilterBtn ? 1 : 0)).current;
  useEffect(() => {
    moveTo(filterAnim, { toValue: showFilterBtn ? 1 : 0, stiffness: 210, damping: 22, mass: 0.9, useNativeDriver: false }).start();
  }, [showFilterBtn, filterAnim]);

  const pageX = useRef(new Animated.Value(0)).current;
  const posRef = useRef(0);
  const baseRef = useRef(0);
  const offRef = useRef(0);
  const lastP = useRef(0);
  const pageW = useRef(Dimensions.get('window').width);
  const [pw, setPw] = useState(Dimensions.get('window').width);
  const [paneH, setPaneH] = useState([0, 0]);
  const [swiping, setSwiping] = useState(false);
  const [moving, setMoving] = useState(false);
  const swipeCfg = useRef({});
  const chipTouch = useRef(false);
  swipeCfg.current = { active: !searchOn, leftFree: !searchOn && filter === 'trending' };

  useEffect(() => {
    const id = pageX.addListener(({ value }) => {
      posRef.current = value;
    });
    return () => pageX.removeListener(id);
  }, [pageX]);

  const segCtl = useRef({});
  const segInit = useRef(() => posRef.current).current;
  const settle = useRef((t) => {
    segCtl.current.goTo && segCtl.current.goTo(t);
    setMoving(true);
    Animated.timing(pageX, {
      toValue: t,
      duration: 230,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setFilter(EXPLORE_VIEWS[t].key);
        setMoving(false);
      }
    });
  }).current;

  const swipePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        swipeCfg.current.active &&
        !chipTouch.current &&
        !((swipeCfg.current.leftFree || posRef.current > 0.98) && g.dx < 0) &&
        Math.abs(g.dx) > 12 &&
        Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (_, g) => {
        pageX.stopAnimation();
        baseRef.current = posRef.current;
        offRef.current = g.dx;
        lastP.current = posRef.current;
        setSwiping(true);
        setMoving(true);
      },
      onPanResponderMove: (_, g) => {
        const max = EXPLORE_VIEWS.length - 1;
        let p = baseRef.current - (g.dx - offRef.current) / pageW.current;
        if (p < 0) p *= 0.25;
        else if (p > max) p = max + (p - max) * 0.25;
        lastP.current = p;
        pageX.setValue(p);
        segCtl.current.follow && segCtl.current.follow(p);
      },
      onPanResponderRelease: (_, g) => {
        setSwiping(false);
        const max = EXPLORE_VIEWS.length - 1;
        const p = baseRef.current - (g.dx - offRef.current) / pageW.current;
        const t = Math.max(0, Math.min(max, Math.round(p - (g.vx * 150) / pageW.current)));
        settle(t);
      },
      onPanResponderTerminate: () => {
        setSwiping(false);
        const max = EXPLORE_VIEWS.length - 1;
        settle(Math.max(0, Math.min(max, Math.round(lastP.current))));
      },
    })
  ).current;

  useEffect(() => {
    const q = query.trim();
    const id = ++sseq.current;
    if (!q) {
      setResults(null);
      setSearching(false);
      setSearchErr('');
      return undefined;
    }
    setSearching(true);
    setSearchErr('');
    const t = setTimeout(async () => {
      try {
        const list = await searchRepos(token, q);
        if (sseq.current !== id) return;
        setResults(list);
      } catch (e) {
        if (sseq.current !== id) return;
        setResults([]);
        setSearchErr(errText(e));
      } finally {
        if (sseq.current === id) setSearching(false);
      }
    }, 450);
    return () => clearTimeout(t);
  }, [query, token]);

  const load = useCallback(async () => {
    const id = ++lseq.current;
    setLoading(true);
    setError('');
    try {
      const list = await fetchTrending(token, range, lang === 'all' ? undefined : lang);
      if (lseq.current !== id) return;
      setItems(list);
      setDelta({});
    } catch (e) {
      if (lseq.current !== id) return;
      setError(errText(e));
    } finally {
      if (lseq.current === id) setLoading(false);
    }
  }, [token, range, lang]);

  useEffect(() => {
    load();
  }, [load]);

  const starredRef = useRef(starredSet);
  starredRef.current = starredSet;
  const hasStarred = !!starredSet && starredSet.size > 0;
  const loadActivity = useCallback(async () => {
    if (!token) {
      setEvents(demoXActivity());
      setEvError('');
      return;
    }
    const id = ++aseq.current;
    setEvLoading(true);
    setEvError('');
    try {
      const list = await fetchReleaseFeed(token, Array.from(starredRef.current || []));
      if (aseq.current !== id) return;
      setEvents(list);
    } catch (e) {
      if (aseq.current !== id) return;
      setEvError(errText(e));
    } finally {
      if (aseq.current === id) setEvLoading(false);
    }
  }, [token, hasStarred]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const refresh = () => {
    if (filter === 'activity') loadActivity();
    else load();
  };

  const pickRange = (k) => {
    setItems([]);
    setRange(k);
  };
  const pickLang = (k) => {
    setItems([]);
    setLang(k);
  };

  const toggleStar = (item) => {
    const was = starredSet.has(`${item.owner}/${item.name}`);
    onToggleStar(item);
    setDelta((d) => ({ ...d, [item.id]: (d[item.id] || 0) + (was ? -1 : 1) }));
  };

  const openRepo = (f) =>
    onOpen({
      icon: 'book-outline',
      overline: f.owner,
      title: f.name,
      body: tr(f.desc),
      meta: `${f.lang}  ·  ${fmt(f.stars + (delta[f.id] || 0))} ${tr('csillag')}  ·  ${tr(f.trend)}`,
      url: f.url || `https://github.com/${f.owner}/${f.name}`,
      repo: { owner: f.owner, name: f.name, desc: f.desc, lang: f.lang, stars: f.stars + (delta[f.id] || 0), forks: f.forks, isPrivate: false, url: f.url, relTag: f.relTag },
    });

  const fresh = useRef({});
  fresh.current = { toggleStar, openRepo };
  const stableToggle = useRef((it) => fresh.current.toggleStar(it)).current;
  const stableOpen = useRef((it) => fresh.current.openRepo(it)).current;
  const renderRepo = (f) => (
    <FeedCard
      key={f.id}
      item={f}
      starred={starredSet.has(`${f.owner}/${f.name}`)}
      delta={delta[f.id]}
      onToggleStar={stableToggle}
      onOwner={setOwnerView}
      onPress={stableOpen}
      token={token}
    />
  );

  const renderTrending = (f) => {
    const isWatched = !!(watchedSet && watchedSet.has(`${f.owner}/${f.name}`));
    return (
      <WatchSwipe key={f.id} item={f} watched={isWatched} onToggleWatch={onToggleWatch} onSwipeLock={setSwiping}>
        <FeedCard
          item={f}
          starred={starredSet.has(`${f.owner}/${f.name}`)}
          watched={isWatched}
          delta={delta[f.id]}
          onToggleStar={stableToggle}
          onOwner={setOwnerView}
          onPress={stableOpen}
          token={token}
        />
      </WatchSwipe>
    );
  };

  const openEvent = async (ev) => {
    const [owner, name] = ev.repo.split('/');
    try {
      const r = await ghGet(`/repos/${ev.repo}`, token);
      openRepo({ ...repoToFeed(r), trend: fmtDate(r.pushed_at || r.updated_at) || 'GitHub', relTag: ev.tag });
    } catch (e) {
      openRepo({ id: ev.repo, owner, name, desc: '', lang: '–', stars: 0, forks: 0, trend: 'GitHub', relTag: ev.tag });
    }
  };

  const listFor = (v) => {
    if (v === 'activity') {
      if (evLoading && events.length === 0) return <ActivityIndicator color={C.muted} style={{ marginVertical: 28 }} />;
      if (evError) return <EmptyText>{evError}</EmptyText>;
      if (events.length === 0) return <EmptyText>Még nincs friss kiadás. Csillagozz vagy figyelj repókat, és itt jelennek meg az új kiadásaik.</EmptyText>;
      return shownEvents.map((ev) => <ActivityRow key={ev.id} ev={ev} onPress={openEvent} onActor={setOwnerView} token={token} />);
    }
    if (loading && items.length === 0) return <ActivityIndicator color={C.muted} style={{ marginVertical: 28 }} />;
    if (items.length === 0 && !error) return <EmptyText>Nincs találat.</EmptyText>;
    return shownItems.map(renderTrending);
  };

  let body;
  if (searchOn) {
    const list = shownResults || [];
    body = (
      <>
        <Text style={styles.feedSearchNote}>{tr('Keresés a GitHub összes repója között')}</Text>
        <View style={sharedStyles.listPad}>
          {!!searchErr && <EmptyText>{searchErr}</EmptyText>}
          {searching && list.length > 0 && <ActivityIndicator color={C.muted} style={{ marginBottom: 12 }} />}
          {searching && list.length === 0 ? (
            <ActivityIndicator color={C.muted} style={{ marginVertical: 28 }} />
          ) : list.length === 0 && !searchErr ? (
            <EmptyText>Nincs találat.</EmptyText>
          ) : (
            list.map(renderRepo)
          )}
        </View>
      </>
    );
  } else {
    body = (
      <>
        <SegmentedPill options={EXPLORE_VIEWS} onChange={settle} ctl={segCtl} getInit={segInit} />
        <View
          style={{ overflow: 'hidden', minHeight: 420, height: (moving ? Math.max(paneH[0], paneH[1]) : paneH[filter === 'trending' ? 1 : 0]) || undefined }}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && w !== pageW.current) {
              pageW.current = w;
              setPw(w);
            }
          }}
          onTouchEnd={() => (chipTouch.current = false)}
          onTouchCancel={() => (chipTouch.current = false)}
          {...swipePan.panHandlers}
        >
          <Animated.View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              width: pw * EXPLORE_VIEWS.length,
              transform: [{ translateX: pageX.interpolate({ inputRange: [0, 1], outputRange: [0, -pw] }) }],
            }}
          >
            {EXPLORE_VIEWS.map((v, i) => (
              <View
                key={v.key}
                style={{ width: pw, minHeight: 420 }}
                onLayout={(e) => {
                  const h = e.nativeEvent.layout.height;
                  setPaneH((cur) => {
                    if (cur[i] === h) return cur;
                    const nx = cur.slice();
                    nx[i] = h;
                    return nx;
                  });
                }}
              >
                <View style={[sharedStyles.listPad, { paddingTop: 8 }]}>
                  {!!error && v.key === 'trending' && <EmptyText>{error}</EmptyText>}
                  {listFor(v.key)}
                </View>
              </View>
            ))}
          </Animated.View>
        </View>
      </>
    );
  }

  return (
    <View style={sharedStyles.flex}>
      <PullScroll
        scrollEnabled={!swiping}
        contentContainerStyle={{ paddingBottom: 120 + BOTTOM_EXTRA }}
        topInset={hdrInset}
        refreshing={filter === 'activity' ? evLoading : loading}
        onRefresh={refresh}
      >
        <View style={styles.searchRow}>
          <SearchBar
            style={{ flex: 1, marginHorizontal: 0, marginTop: 0 }}
            value={query}
            onChange={setQuery}
            placeholder="Keresés az összes repó között"
          />
          <Animated.View
            pointerEvents={showFilterBtn ? 'auto' : 'none'}
            style={[
              styles.filterSlot,
              {
                width: filterAnim.interpolate({ inputRange: [0, 1], outputRange: [0, isM3('search') ? 64 : 54], extrapolate: 'clamp' }),
                marginLeft: filterAnim.interpolate({ inputRange: [0, 1], outputRange: [0, isM3('search') ? 0 : 6], extrapolate: 'clamp' }),
                opacity: filterAnim.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.5, 1], extrapolate: 'clamp' }),
              },
            ]}
          >
            <Animated.View
              style={{
                transform: [
                  { translateX: filterAnim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
                  { scale: filterAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                ],
              }}
            >
              <Btn style={styles.filterBtn} onPress={() => setFilterOpen(true)} activeOpacity={0.8}>
                <Ionicons name="options-outline" size={isM3('search') ? 24 : 20} color={ic('options-outline')} />
                {filtersActive && <View style={styles.filterDot} />}
              </Btn>
            </Animated.View>
          </Animated.View>
        </View>
        {body}
      </PullScroll>
      <FilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        range={range}
        lang={lang}
        onRange={pickRange}
        onLang={pickLang}
        onReset={() => {
          pickRange('week');
          pickLang('all');
        }}
      />
      {!!ownerView && (
        <OwnerScreen
          login={ownerView}
          token={token}
          starredSet={starredSet}
          onToggleStar={onToggleStar}
          onClose={() => setOwnerView(null)}
        />
      )}
    </View>
  );
}

const styles = themedStyles(() => {
  const M3 = isM3('search');
  return {
  feedSearchNote: { color: C.muted, fontSize: 12.5, paddingHorizontal: 18, paddingVertical: 10 },
  searchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginTop: 2 },
  // M3: a szűrő gomb pontosan akkora, mint a keresősáv (56 dp), teljesen kerek.
  filterSlot: M3
    ? { height: 56, paddingLeft: 8, overflow: 'hidden', justifyContent: 'center' }
    : { height: 58, marginVertical: -6, paddingVertical: 6, paddingLeft: 4, overflow: 'hidden', justifyContent: 'center' },
  filterBtn: {
    width: M3 ? 56 : 46,
    height: M3 ? 56 : 46,
    borderRadius: M3 ? 28 : SQ,
    backgroundColor: C.btn,
    ...(M3 ? null : GLASS),
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterDot: { position: 'absolute', top: M3 ? 14 : 9, right: M3 ? 14 : 9, width: 8, height: 8, borderRadius: 4, backgroundColor: C.green },
};
});
