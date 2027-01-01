import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { NotifCard } from '../components/NotifCard';
import { PullScroll } from '../components/PullScroll';
import { StickyBar } from '../components/StickyBar';
import { Chips } from '../components/ui/Chips';
import { ListBackdrop } from '../components/glass/ListBackdrop';
import { PANEL_GLASS } from '../components/glass/LiquidShine';
import { EmptyText } from '../components/ui/EmptyText';
import { T2 } from '../i18n/index';
import { byDate } from '../services/notifications';
import { C } from '../theme/colors';
import { fmtDate } from '../utils/format';
import { sharedStyles } from '../styles/shared';
import { BOTTOM_EXTRA, HeaderInsetContext } from '../theme/insets';

const keyOf = (n) => String(n.id);

function dayLabel(iso) {
  if (!iso) return '';
  const day = new Date(iso).toDateString();
  const now = new Date();
  if (day === now.toDateString()) return T2('Ma', 'Today');
  now.setDate(now.getDate() - 1);
  if (day === now.toDateString()) return T2('Tegnap', 'Yesterday');
  return fmtDate(iso);
}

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
  list.sort(byDate);

  const renderItem = ({ item: n, index }) => (
    <View style={sharedStyles.listPad}>
      {dayLabel(n.updatedAt) !== (index > 0 ? dayLabel(list[index - 1].updatedAt) : '') && (
        <Text style={{ color: C.muted, fontSize: 13, fontWeight: '700', marginTop: 8, marginBottom: 6 }}>{dayLabel(n.updatedAt)}</Text>
      )}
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
      {/* A lista külön háttérforrás, hogy a fölötte lebegő szűrősáv üvege elmossa. */}
      <ListBackdrop name="notifs-list">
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
      </ListBackdrop>
      <StickyBar top={hdrInset} onHeight={setBarH}>
        <Chips options={options} value={filter} onChange={setFilter} source={PANEL_GLASS ? 'notifs-list' : undefined} />
      </StickyBar>
    </View>
  );
}