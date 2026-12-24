import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { NotifCard } from '../components/NotifCard';
import { PullScroll } from '../components/PullScroll';
import { StickyBar } from '../components/StickyBar';
import { Chips } from '../components/ui/Chips';
import { EmptyText } from '../components/ui/EmptyText';
import { sharedStyles } from '../styles/shared';
import { BOTTOM_EXTRA, HeaderInsetContext } from '../theme/insets';

const keyOf = (n) => String(n.id);

export function NotificationsScreen({ notifs, onOpenNotif, onToggleDone, doneSet, onToggleImportant, importantSet, refreshing, onRefresh }) {
  const hdrInset = React.useContext(HeaderInsetContext);
  const [filter, setFilter] = useState('all');
  const [swiping, setSwiping] = useState(false);
  const [barH, setBarH] = useState(52);

  const isDone = (n) => doneSet.has(String(n.id));
  const active = notifs.filter((n) => !isDone(n));
  const unreadCount = notifs.filter((n) => n.unread).length;
  const importantCount = active.filter((n) => importantSet.has(String(n.id))).length;
  const doneCount = notifs.length - active.length;
  const options = [
    { key: 'all', label: 'Mind' },
    { key: 'unread', label: `Olvasatlan (${unreadCount})` },
    { key: 'important', label: `Fontos (${importantCount})` },
    { key: 'done', label: `Kész (${doneCount})` },
    { key: 'review', label: 'Review' },
    { key: 'mention', label: 'Említés' },
  ];

  const list = (filter === 'done' ? notifs.filter(isDone) : filter === 'unread' ? notifs : active).filter((n) => {
    if (filter === 'done' || filter === 'all') return true;
    if (filter === 'unread') return n.unread;
    if (filter === 'important') return importantSet.has(String(n.id));
    return n.reason === filter;
  });

  const renderItem = ({ item: n }) => (
    <View style={sharedStyles.listPad}>
      <NotifCard
        n={n}
        onPress={onOpenNotif}
        onDone={onToggleDone}
        done={isDone(n)}
        keepOnToggle={filter === 'unread'}
        onToggleImportant={onToggleImportant}
        important={importantSet.has(String(n.id))}
        onSwipeLock={setSwiping}
      />
    </View>
  );

  // A FlatList csak akkor rendereli újra a sorokat, ha az adat vagy az extraData változik.
  const extra = useMemo(() => ({ doneSet, importantSet, filter }), [doneSet, importantSet, filter]);

  return (
    <View style={sharedStyles.flex}>
      <PullScroll
        data={list}
        extraData={extra}
        renderItem={renderItem}
        keyExtractor={keyOf}
        ListEmptyComponent={
          <View style={sharedStyles.listPad}>
            <EmptyText>Nincs itt semmi.</EmptyText>
          </View>
        }
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        windowSize={9}
        scrollEnabled={!swiping}
        contentContainerStyle={{ paddingBottom: 120 + BOTTOM_EXTRA }}
        topInset={hdrInset + barH}
        refreshing={refreshing}
        onRefresh={onRefresh}
      />
      <StickyBar top={hdrInset} onHeight={setBarH}>
        <Chips options={options} value={filter} onChange={setFilter} />
      </StickyBar>
    </View>
  );
}