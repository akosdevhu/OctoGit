import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { PullScroll } from '../components/PullScroll';
import { StickyBar } from '../components/StickyBar';
import { RepoCard } from '../components/RepoCard';
import { SectionHeader } from '../components/SectionHeader';
import { SwipeRepoCard } from '../components/SwipeRepoCard';
import { WatchSwipe } from '../components/WatchSwipe';
import { Chips } from '../components/ui/Chips';
import { EmptyText } from '../components/ui/EmptyText';
import { SearchDock, dockRowHeight } from '../components/SearchDock';
import { ListBackdrop } from '../components/glass/ListBackdrop';
import { PANEL_GLASS } from '../components/glass/LiquidShine';
import { reposDock, useDockScroll } from '../navigation/searchDock';
import { REPO_FILTERS } from '../data/mock';
import { useProgressive } from '../hooks/useProgressive';
import { T2 } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { BOTTOM_EXTRA, HeaderInsetContext } from '../theme/insets';
import { partKit } from '../theme/theme';
import { repoSheet } from '../utils/sheets';

const isMine = (r) => r.scope.includes('mine');

const matchesFilter = (r, filter) => {
  if (filter === 'all') return true;
  if (filter === 'private') return !!r.isPrivate;
  return r.scope.includes(filter);
};

// A Repók fül: a saját, csillagozott és figyelt repók egy listában, szűrőkkel és kereséssel.
//   repos         : minden repó ({ owner, name, desc, lang, stars, forks, updated, isPrivate, scope, url })
//   filter        : 'all' | 'mine' | 'starred' | 'watching' | 'private'
//   onFilter      : szűrő váltása
//   onOpen        : repó megnyitása (repoSheet formátumot kap)
//   onSettings    : saját repó beállításai (jobbra húzásra)
//   onToggleWatch : figyelés ki/be (balra húzásra a figyelt repókon)
//   onToggleStar  : csillagozás ki/be (balra húzásra a csillagozott repókon)
const LIST_SOURCE = 'repos-list';

export function ReposScreen({ repos, filter, onFilter, onOpen, onSettings, onToggleWatch, onToggleStar, refreshing, onRefresh }) {
  const hdrInset = React.useContext(HeaderInsetContext);
  // A keresőmező (SearchDock) a sáv tetején van, a szövege a közös állapotból jön.
  const { query } = reposDock.use();
  const [swiping, setSwiping] = useState(false);
  const [restH, setRestH] = useState(46);
  // Liquid Glass fejlécnél a kereső a kapszula mellett, a fejlécben van (lásd Header.js).
  const inHeader = partKit('head') === 'liquidglass';
  const rowH = inHeader ? 0 : dockRowHeight();
  const { lift, scrollProps } = useDockScroll(reposDock, rowH);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = repos.filter((r) => {
      if (!matchesFilter(r, filter)) return false;
      if (!q) return true;
      return `${r.owner}/${r.name} ${r.desc || ''}`.toLowerCase().includes(q);
    });
    // "Mind" nézetben a saját repók külön csoportban vannak, a csillagozott / figyelt repók alattuk (a sorrend csoporton belül marad).
    if (filter === 'all') return [...out.filter(isMine), ...out.filter((r) => !isMine(r))];
    return out;
  }, [repos, filter, query]);

  // Hosszú listánál az elemek adagonként épülnek fel.
  const shown = useProgressive(list);

  const open = (r) => onOpen(repoSheet(r));

  const renderRepo = (r) => {
    const mine = r.scope.includes('mine');
    if (mine && onSettings) {
      return (
        <SwipeRepoCard
          key={r.id}
          repo={r}
          onPress={open}
          onAction={onSettings}
          icon="settings-outline"
          label={T2('Beállítások', 'Settings')}
          color="rgba(59,130,246,0.6)"
          onSwipeLock={setSwiping}
        />
      );
    }
    const starred = r.scope.includes('starred');
    const watching = r.scope.includes('watching');
    // Csillagozott nézetben a csillagozás, egyébként a figyelés a balra húzás művelete.
    const useStar = starred && (filter === 'starred' || !watching);
    if (useStar && onToggleStar) {
      return (
        <WatchSwipe key={r.id} item={r} mode="star" onToggle={onToggleStar} onSwipeLock={setSwiping}>
          <RepoCard repo={r} onPress={open} />
        </WatchSwipe>
      );
    }
    if (watching && onToggleWatch) {
      return (
        <WatchSwipe key={r.id} item={r} watched onToggleWatch={onToggleWatch} onSwipeLock={setSwiping}>
          <RepoCard repo={r} onPress={open} />
        </WatchSwipe>
      );
    }
    return <RepoCard key={r.id} repo={r} onPress={open} />;
  };

  return (
    <View style={sharedStyles.flex}>
      <ListBackdrop name={LIST_SOURCE}>
        <PullScroll
          {...scrollProps}
          scrollEnabled={!swiping}
          contentContainerStyle={{ paddingBottom: 120 + BOTTOM_EXTRA }}
          topInset={hdrInset + rowH + restH}
          refreshing={refreshing}
          onRefresh={onRefresh}
        >
          <View style={sharedStyles.listPad}>
            {list.length === 0 && <EmptyText>{query.trim() ? 'Nincs találat.' : 'Nincs itt semmi.'}</EmptyText>}
            {filter === 'all'
              ? shown.map((r, i) => {
                  const mine = isMine(r);
                  const first = i === 0 || mine !== isMine(shown[i - 1]);
                  return (
                    <React.Fragment key={r.id}>
                      {first && <SectionHeader title={mine ? T2('Saját repók', 'Your repos') : T2('Csillagozott és figyelt', 'Starred and watched')} />}
                      {renderRepo(r)}
                    </React.Fragment>
                  );
                })
              : shown.map(renderRepo)}
          </View>
        </PullScroll>
      </ListBackdrop>
      <StickyBar top={hdrInset} lift={lift}>
        {/* A kereső görgetéskor a sávval együtt felcsúszik a fejléc mögé. */}
        {!inHeader && (
          <View style={{ height: rowH }}>
            <SearchDock kind="repos" backdrop={PANEL_GLASS ? LIST_SOURCE : undefined} />
          </View>
        )}
        <View onLayout={(e) => setRestH(e.nativeEvent.layout.height)}>
          <Chips options={REPO_FILTERS} value={filter} onChange={onFilter} compact fit source={PANEL_GLASS ? LIST_SOURCE : undefined} />
        </View>
      </StickyBar>
    </View>
  );
}