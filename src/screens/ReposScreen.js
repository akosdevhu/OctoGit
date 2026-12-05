import React, { useState } from 'react';
import { View } from 'react-native';
import { PullScroll } from '../components/PullScroll';
import { RepoCard } from '../components/RepoCard';
import { SectionHeader } from '../components/SectionHeader';
import { SwipeRepoCard } from '../components/SwipeRepoCard';
import { WatchSwipe } from '../components/WatchSwipe';
import { Chips } from '../components/ui/Chips';
import { EmptyText } from '../components/ui/EmptyText';
import { SearchBar } from '../components/ui/SearchBar';
import { REPO_FILTERS } from '../data/mock';
import { T2 } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { BOTTOM_EXTRA, HeaderInsetContext } from '../theme/insets';
import { repoSheet } from '../utils/sheets';

export function ReposScreen({ repos, filter, onFilter, onOpen, onSettings, onToggleWatch, onToggleStar, refreshing, onRefresh }) {
  const hdrInset = React.useContext(HeaderInsetContext);
  const [query, setQuery] = useState('');
  const [swiping, setSwiping] = useState(false);

  const list = repos.filter((r) => {
    const okFilter =
      filter === 'all' ||
      (filter === 'private' ? r.isPrivate : r.scope.includes(filter));
    const q = query.trim().toLowerCase();
    const okQuery =
      !q || `${r.owner}/${r.name} ${r.desc}`.toLowerCase().includes(q);
    return okFilter && okQuery;
  });
  const mine = list.filter((r) => r.scope.includes('mine'));
  const other = list.filter((r) => !r.scope.includes('mine'));

  const swipeKind = (r) => {
    const st = r.scope.includes('starred');
    const wa = r.scope.includes('watching');
    if (filter === 'watching') return wa ? 'watch' : null;
    if (filter === 'starred') return st ? 'star' : null;
    if (st) return 'star';
    return wa ? 'watch' : null;
  };
  const wrap = (r, card) => {
    const kind = swipeKind(r);
    if (!kind) return React.cloneElement(card, { key: r.id });
    return (
      <WatchSwipe
        key={r.id}
        item={r}
        mode={kind}
        watched={kind === 'watch'}
        onToggle={kind === 'star' ? onToggleStar : onToggleWatch}
        onSwipeLock={setSwiping}
        capBottom={8}
        capRadius={16}
      >
        {card}
      </WatchSwipe>
    );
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
        <SearchBar value={query} onChange={setQuery} placeholder="Keresés a repóid között" />
        <Chips options={REPO_FILTERS} value={filter} onChange={onFilter} />
        <View style={sharedStyles.listPad}>
          {list.length === 0 && <EmptyText>Nincs találat.</EmptyText>}
          {mine.length > 0 && (
            <>
              <SectionHeader title={T2('Saját repók', 'Your repos')} />
              {mine.map((r) =>
                wrap(
                  r,
                  <SwipeRepoCard
                    repo={r}
                    onPress={() => onOpen(repoSheet(r))}
                    onAction={onSettings}
                    icon="settings"
                    label={T2('Beállítások', 'Settings')}
                    color="rgba(120,120,120,0.6)"
                    onSwipeLock={setSwiping}
                  />
                )
              )}
            </>
          )}
          {other.length > 0 && (
            <>
              <View style={{ height: mine.length > 0 ? 10 : 0 }} />
              <SectionHeader title={T2('Csillagozott és figyelt', 'Starred and watched')} />
              {other.map((r) => wrap(r, <RepoCard repo={r} onPress={() => onOpen(repoSheet(r))} />))}
            </>
          )}
        </View>
      </PullScroll>
    </View>
  );
}
