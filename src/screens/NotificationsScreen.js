import React, { useState } from 'react';
import { View } from 'react-native';
import { NotifCard } from '../components/NotifCard';
import { PullScroll } from '../components/PullScroll';
import { Chips } from '../components/ui/Chips';
import { EmptyText } from '../components/ui/EmptyText';
import { sharedStyles } from '../styles/shared';
import { BOTTOM_EXTRA, HeaderInsetContext } from '../theme/insets';

export function NotificationsScreen({ notifs, onOpenNotif, onToggleDone, doneSet, onToggleImportant, importantSet, refreshing, onRefresh }) {
  const hdrInset = React.useContext(HeaderInsetContext);
  const [filter, setFilter] = useState('all');
  const [swiping, setSwiping] = useState(false);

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

  return (
    <View style={sharedStyles.flex}>
      <PullScroll
        scrollEnabled={!swiping}
        contentContainerStyle={{ paddingBottom: 120 + BOTTOM_EXTRA }}
        topInset={hdrInset}
        refreshing={refreshing}
        onRefresh={onRefresh}
      >
        <Chips options={options} value={filter} onChange={setFilter} />
        <View style={sharedStyles.listPad}>
          {list.length === 0 ? (
            <EmptyText>Nincs itt semmi.</EmptyText>
          ) : (
            list.map((n) => (
              <NotifCard
                key={n.id}
                n={n}
                onPress={onOpenNotif}
                onDone={onToggleDone}
                done={isDone(n)}
                keepOnToggle={filter === 'unread'}
                onToggleImportant={onToggleImportant}
                important={importantSet.has(String(n.id))}
                onSwipeLock={setSwiping}
              />
            ))
          )}
        </View>
      </PullScroll>
    </View>
  );
}
