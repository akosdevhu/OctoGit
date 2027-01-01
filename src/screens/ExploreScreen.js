import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, Animated, PanResponder, ActivityIndicator, Dimensions, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ActivityRow } from '../components/ActivityRow';
import { GhAvatar } from '../components/GhAvatar';
import { FeedCard } from '../components/FeedCard';
import { FilterSheet } from '../components/FilterSheet';
import { PullScroll } from '../components/PullScroll';
import { StickyBar } from '../components/StickyBar';
import { WatchSwipe } from '../components/WatchSwipe';
import { Btn } from '../components/ui/Btn';
import { EmptyText } from '../components/ui/EmptyText';
import { SearchDock, dockRowHeight } from '../components/SearchDock';
import { exploreDock, useDockScroll } from '../navigation/searchDock';
import { SegmentedPill } from '../components/ui/SegmentedPill';
import { LiquidShine, PANEL_GLASS } from '../components/glass/LiquidShine';
import { solidFilter } from '../components/ui/Chips';
import { GlassBar, BAR_PILL, BAR_PILL_ON } from '../components/glass/GlassBar';
import { useGlassOff, AMOLED_FILL, AMOLED_FILL_ON } from '../storage/glassOff';
import { ListBackdrop } from '../components/glass/ListBackdrop';
import { EXPLORE_VIEWS } from '../data/explore';
import { useProgressive } from '../hooks/useProgressive';
import { T2, tr } from '../i18n/index';
import { OwnerScreen } from './OwnerScreen';
import { demoXActivity } from '../services/demo/demoData';
import { fetchTrending } from '../services/exploreApi';
import { ghGet, repoToFeed, searchRepos, searchUsers } from '../services/githubApi';
import { fetchReleaseFeed } from '../services/releaseFeed';
import { frequentRepos, onViewsChanged } from '../storage/views';
import { sharedStyles } from '../styles/shared';
import { C, GLASS, SQ } from '../theme/colors';
import { BOTTOM_EXTRA, HeaderInsetContext } from '../theme/insets';
import { onDataChanged } from '../utils/dataEvents';
import { errText } from '../utils/errors';
import { fmt, fmtDate } from '../utils/format';
import { partKit, themedStyles } from '../theme/theme';
import { GlassCard } from '../components/glass/GlassCard';

const LIST_SOURCE = 'explore-list';

// Liquid Glassnál a találattípus-gombok is közös üvegkapszulában ülnek.
function KindRow({ bar, children }) {
  if (!bar) return <View style={styles.kindRow}>{children}</View>;
  return (
    <GlassBar source={PANEL_GLASS ? LIST_SOURCE : undefined} height={42} style={styles.kindBar}>
      <View style={styles.kindInner}>{children}</View>
    </GlassBar>
  );
}

export function ExploreScreen({ token, login, starredSet, watchedSet, onToggleStar, onToggleWatch, onOpen }) {
  const hdrInset = React.useContext(HeaderInsetContext);
  // A keresőmező (SearchDock) a sáv tetején van, a szövege a közös állapotból jön.
  const { query } = exploreDock.use();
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
  const [searchKind, setSearchKind] = useState('repos');
  const glassOff = useGlassOff();
  const [userResults, setUserResults] = useState(null);
  // Hosszú listáknál az elemek adagonként épülnek fel (az első képkocka olcsó marad).
  const shownItems = useProgressive(items);
  const shownEvents = useProgressive(events);
  const shownResults = useProgressive(results);
  const shownUsers = useProgressive(userResults);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState('');
  const [ownerView, setOwnerView] = useState(null);
  const sseq = useRef(0);
  const lseq = useRef(0);
  const aseq = useRef(0);
  const searchOn = query.trim().length > 0;
  const [filterOpen, setFilterOpen] = useState(false);
  const [restH, setRestH] = useState(64);
  // Liquid Glass fejlécnél a kereső a kapszula mellett, a fejlécben van (lásd Header.js).
  const inHeader = partKit('head') === 'liquidglass';
  const rowH = inHeader ? 0 : dockRowHeight();
  const showFilterBtn = !searchOn && filter === 'trending';
  const filtersActive = range !== 'week' || lang !== 'all';
  useEffect(() => {
    exploreDock.set({ filterVisible: showFilterBtn, filtersActive });
  }, [showFilterBtn, filtersActive]);
  useEffect(() => {
    exploreDock.set({ onFilter: () => setFilterOpen(true) });
  }, []);
  const { lift, scrollProps } = useDockScroll(exploreDock, rowH);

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
      setUserResults(null);
      setSearching(false);
      setSearchErr('');
      return undefined;
    }
    setSearching(true);
    setSearchErr('');
    const users = searchKind === 'users';
    const t = setTimeout(async () => {
      try {
        const list = users ? await searchUsers(token, q) : await searchRepos(token, q);
        if (sseq.current !== id) return;
        if (users) setUserResults(list);
        else setResults(list);
      } catch (e) {
        if (sseq.current !== id) return;
        if (users) setUserResults([]);
        else setResults([]);
        setSearchErr(errText(e));
      } finally {
        if (sseq.current === id) setSearching(false);
      }
    }, 450);
    return () => clearTimeout(t);
  }, [query, token, searchKind]);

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

  // A „Gyakran nézett” felirat a megnyitásokkal együtt frissül, a hírfolyam újratöltése nélkül.
  const [frequentSet, setFrequentSet] = useState(() => new Set());
  useEffect(() => {
    let alive = true;
    const read = () =>
      frequentRepos().then((list) => {
        if (alive) setFrequentSet(new Set(list.map((k) => k.toLowerCase())));
      });
    read();
    const off = onViewsChanged(read);
    return () => {
      alive = false;
      off();
    };
  }, []);
  // Sorrend: csillagozott, gyakran nézett, figyelt. Demó módban a minta felirata marad.
  const sourceOf = (ev) => {
    if (!token) return ev.source;
    if (starredSet && starredSet.has(ev.repo)) return 'starred';
    if (frequentSet.has(ev.repo.toLowerCase())) return 'frequent';
    return watchedSet && watchedSet.has(ev.repo) ? 'watching' : '';
  };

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

  // Saját módosítás (pl. új kiadás) után a kiadás-hírfolyam is frissül.
  useEffect(() => onDataChanged(() => loadActivity()), [loadActivity]);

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
      return shownEvents.map((ev) => <ActivityRow key={ev.id} ev={ev} source={sourceOf(ev)} onPress={openEvent} onActor={setOwnerView} token={token} />);
    }
    if (loading && items.length === 0) return <ActivityIndicator color={C.muted} style={{ marginVertical: 28 }} />;
    if (items.length === 0 && !error) return <EmptyText>Nincs találat.</EmptyText>;
    return shownItems.map(renderTrending);
  };

  let body;
  let barExtra;
  if (searchOn) {
    const users = searchKind === 'users';
    const list = (users ? shownUsers : shownResults) || [];
    const KINDS = [
      ['repos', T2('Repók', 'Repos'), 'book-outline'],
      ['users', T2('Fiókok', 'Accounts'), 'people-outline'],
    ];
    barExtra = (
      <KindRow bar={solidFilter()}>
        {KINDS.map(([k, label, icon]) => (
          <Btn
            key={k}
            noGlass={solidFilter()}
            style={[styles.kindChip, searchKind === k && styles.kindChipOn, solidFilter() && styles.kindPill, solidFilter() && BAR_PILL, solidFilter() && searchKind === k && BAR_PILL_ON]}
            onPress={() => setSearchKind(k)}
            activeOpacity={0.8}
          >
            <Ionicons name={icon} size={15} color={searchKind === k ? C.text : C.muted} />
            <Text style={[styles.kindText, searchKind === k && { color: C.text }]}>{label}</Text>
            {solidFilter() && <LiquidShine r={17} />}
          </Btn>
        ))}
      </KindRow>
    );
    body = (
      <>
        <Text style={styles.feedSearchNote}>
          {users ? T2('Keresés a GitHub összes felhasználója és szervezete között', 'Searching all GitHub users and organizations') : tr('Keresés a GitHub összes repója között')}
        </Text>
        <View style={sharedStyles.listPad}>
          {!!searchErr && <EmptyText>{searchErr}</EmptyText>}
          {searching && list.length > 0 && <ActivityIndicator color={C.muted} style={{ marginBottom: 12 }} />}
          {searching && list.length === 0 ? (
            <ActivityIndicator color={C.muted} style={{ marginVertical: 28 }} />
          ) : list.length === 0 && !searchErr ? (
            <EmptyText>Nincs találat.</EmptyText>
          ) : users ? (
            list.map((u) => (
              <GlassCard as={Btn} key={u.login} style={sharedStyles.feedCard} onPress={() => setOwnerView(u.login)} activeOpacity={0.85}>
                <View style={sharedStyles.rowCenter}>
                  <GhAvatar uri={u.avatar} login={u.login} size={46} square={u.type === 'Organization'} style={{ marginRight: 12 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={sharedStyles.devName} numberOfLines={1}>{u.login}</Text>
                    <Text style={styles.feedSearchType}>{u.type === 'Organization' ? T2('Szervezet', 'Organization') : T2('Felhasználó', 'User')}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={C.muted} />
                </View>
              </GlassCard>
            ))
          ) : (
            list.map(renderRepo)
          )}
        </View>
      </>
    );
  } else {
    barExtra = <SegmentedPill options={EXPLORE_VIEWS} onChange={settle} ctl={segCtl} getInit={segInit} backdrop={PANEL_GLASS ? LIST_SOURCE : undefined} />;
    body = (
      <>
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
      <ListBackdrop name={LIST_SOURCE}>
        <PullScroll
          {...scrollProps}
          scrollEnabled={!swiping}
          contentContainerStyle={{ paddingBottom: 120 + BOTTOM_EXTRA }}
          topInset={hdrInset + rowH + restH}
          refreshing={filter === 'activity' ? evLoading : loading}
          onRefresh={refresh}
        >
          {body}
        </PullScroll>
      </ListBackdrop>
      <StickyBar top={hdrInset} lift={lift}>
        {/* A kereső görgetéskor a sávval együtt felcsúszik a fejléc mögé. */}
        {!inHeader && (
          <View style={{ height: rowH }}>
            <SearchDock kind="explore" backdrop={PANEL_GLASS ? LIST_SOURCE : undefined} />
          </View>
        )}
        <View onLayout={(e) => setRestH(e.nativeEvent.layout.height)}>{barExtra}</View>
      </StickyBar>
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
  return {
  kindRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6 },
  kindChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.btn, ...GLASS, borderRadius: SQ, paddingHorizontal: 14, paddingVertical: 8 },
  kindChipOn: { backgroundColor: 'rgba(56,139,253,0.25)' },
  kindBar: { marginTop: 10, marginBottom: 6 },
  kindInner: { flexDirection: 'row', gap: 5, padding: 4 },
  kindPill: { height: 34, borderRadius: 17, paddingVertical: 0 },
  kindText: { color: C.muted, fontSize: 13.5, fontWeight: '700' },
  feedSearchType: { color: C.muted, fontSize: 13, marginTop: 2 },
  feedSearchNote: { color: C.muted, fontSize: 12.5, paddingHorizontal: 18, paddingVertical: 10 },
};
});
