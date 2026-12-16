import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { PullScroll } from '../components/PullScroll';
import { RepoCard } from '../components/RepoCard';
import { SwipeRepoCard } from '../components/SwipeRepoCard';
import { WatchSwipe } from '../components/WatchSwipe';
import { Chips } from '../components/ui/Chips';
import { EmptyText } from '../components/ui/EmptyText';
import { SearchBar } from '../components/ui/SearchBar';
import { REPO_FILTERS } from '../data/mock';
import { useProgressive } from '../hooks/useProgressive';
import { T2 } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { BOTTOM_EXTRA, HeaderInsetContext } from '../theme/insets';
import { repoSheet } from '../utils/sheets';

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
export function ReposScreen({ repos, filter, onFilter, onOpen, onSettings, onToggleWatch, onToggleStar, refreshing, onRefresh }) {
  const hdrInset = React.useContext(HeaderInsetContext);
  const [query, setQuery] = useState('');
  const [swiping, setSwiping] = useState(false);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return repos.filter((r) => {
      if (!matchesFilter(r, filter)) return false;
      if (!q) return true;
      return `${r.owner}/${r.name} ${r.desc || ''}`.toLowerCase().includes(q);
    });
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
      <PullScroll
        scrollEnabled={!swiping}
        contentContainerStyle={{ paddingBottom: 120 + BOTTOM_EXTRA }}
        topInset={hdrInset}
        refreshing={refreshing}
        onRefresh={onRefresh}
      >
        <View style={sharedStyles.listPad}>
          <SearchBar style={{ marginHorizontal: 0, marginTop: 2 }} value={query} onChange={setQuery} placeholder="Keresés a repóid között" />
        </View>
        <Chips options={REPO_FILTERS} value={filter} onChange={onFilter} compact />
        <View style={sharedStyles.listPad}>
          {list.length === 0 && <EmptyText>{query.trim() ? 'Nincs találat.' : 'Nincs itt semmi.'}</EmptyText>}
          {shown.map(renderRepo)}
        </View>
      </PullScroll>
    </View>
  );
}