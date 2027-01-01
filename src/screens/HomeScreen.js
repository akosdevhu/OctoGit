import React, { useMemo, useState } from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { liquidHead } from '../components/glass/GlassTop';
import { NotifCard } from '../components/NotifCard';
import { PinPicker } from '../components/PinPicker';
import { PullScroll } from '../components/PullScroll';
import { SectionHeader } from '../components/SectionHeader';
import { SwipeRepoCard } from '../components/SwipeRepoCard';
import { SwipeDismiss } from '../components/SwipeDismiss';
import { Btn } from '../components/ui/Btn';
import { EmptyText } from '../components/ui/EmptyText';
import { T2 } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { ic } from '../theme/icons';
import { BOTTOM_EXTRA, HeaderInsetContext } from '../theme/insets';
import { repoSheet } from '../utils/sheets';
import { Backdrop, PAL } from './OctoWrappedScreen';
import { SH } from '../theme/theme';

export function HomeScreen({
  repos,
  notifs,
  onOpen,
  onOpenNotif,
  onToggleDone,
  doneSet,
  onToggleImportant,
  importantSet,
  onSeeRepos,
  onSeeNotifs,
  refreshing,
  onRefresh,
  pinnedKeys,
  onTogglePin,
  wrappedYear,
  onOpenWrapped,
  onDismissWrapped,
}) {
  const hdrInset = React.useContext(HeaderInsetContext);
  const [swiping, setSwiping] = useState(false);
  const notifList = useMemo(
    () => notifs.filter((n) => !doneSet.has(String(n.id))).sort((a, b) => Number(b.unread) - Number(a.unread)).slice(0, 4),
    [notifs, doneSet]
  );

  const [pinOpen, setPinOpen] = useState(false);
  const [wrappedBox, setWrappedBox] = useState(null);
  const win = useWindowDimensions();
  // A kártya a wrapped diájának kicsinyített mása: a körök mérete a felület területének arányában csökken.
  const wk = wrappedBox ? Math.min(1, Math.sqrt((wrappedBox.w * wrappedBox.h) / (win.width * win.height))) : 1;
  const pinnedRepos = useMemo(() => {
    const byKey = new Map(repos.map((r) => [`${r.owner}/${r.name}`, r]));
    return pinnedKeys.map((k) => byKey.get(k)).filter(Boolean);
  }, [repos, pinnedKeys]);
  const togglePin = onTogglePin;

  return (
    <View style={sharedStyles.flex}>
      <PullScroll
        scrollEnabled={!swiping}
        contentContainerStyle={{ paddingBottom: 120 + BOTTOM_EXTRA }}
        topInset={hdrInset}
        refreshing={refreshing}
        onRefresh={onRefresh}
        chipInset={16}
      >
        <View style={sharedStyles.listPad}>
          {!!wrappedYear && (
            // Ugyanaz a háttér, mint a wrapped első diája (zöld színátmenet, lassan forgó körök), ugyanazzal a mozgással.
            // Balról jobbra húzva eltüntethető (az adott évre végleg, a megnézettnél is eltűnik).
            <SwipeDismiss
              // Liquid Glass módban a fejléc kapszulája lelóg a lista tetejéig, ezért a kártya lejjebb kezdődik.
              style={{ marginTop: liquidHead() ? 12 : 0, marginBottom: 8 }}
              radius={SH.card}
              icon="trash"
              label={T2('Törlés', 'Delete')}
              onDismiss={onDismissWrapped}
              onSwipeLock={setSwiping}
            >
            <View style={{ borderRadius: SH.card, overflow: 'hidden', backgroundColor: PAL.intro.to }}>
              {!!wrappedBox && <Backdrop pal={PAL.intro} w={wrappedBox.w} h={wrappedBox.h} gw={win.width * wk} gh={win.height * wk} />}
              <Btn
                style={{ flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 }}
                onPress={onOpenWrapped}
                activeOpacity={0.8}
                onLayout={(e) => {
                  const { width, height } = e.nativeEvent.layout;
                  setWrappedBox((p) => (p && p.w === width && p.h === height ? p : { w: width, h: height }));
                }}
              >
                <Ionicons name="sparkles" size={24} color={PAL.intro.fg} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: PAL.intro.fg, fontSize: 16, fontWeight: '800' }}>
                    {T2(`Megérkezett az OctoWrapped ${wrappedYear}`, `OctoWrapped ${wrappedYear} is here`)}
                  </Text>
                  <Text style={{ color: PAL.intro.fg, opacity: 0.75, fontSize: 12.5, marginTop: 3 }}>
                    {T2('Koppints, és nézd meg, milyen éved volt a GitHubon.', 'Tap to see how your year on GitHub went.')}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={PAL.intro.fg} />
              </Btn>
            </View>
            </SwipeDismiss>
          )}
          <SectionHeader
            title="Repók"
            action="Mind"
            onAction={onSeeRepos}
            extraIcon="pin-outline"
            extraLabel={T2('Kitűzés', 'Pin')}
            onExtra={() => setPinOpen(true)}
          />
          {repos.length === 0 && <EmptyText>Nincs még repód.</EmptyText>}
          {repos.length > 0 && pinnedRepos.length === 0 && (
            <Btn style={sharedStyles.cmpDrop} onPress={() => setPinOpen(true)} activeOpacity={0.8}>
              <Ionicons name="pin-outline" size={30} color={ic('pin-outline')} />
              <Text style={sharedStyles.cmpDropText}>{T2('Még nincs kitűzve semmi', 'Nothing pinned yet')}</Text>
              <Text style={sharedStyles.cmpDropHint}>
                {T2('Koppints ide, és válaszd ki, melyik repók jelenjenek meg a kezdőoldalon.', 'Tap here and choose which repos show up on the home page.')}
              </Text>
            </Btn>
          )}
          {pinnedRepos.map((r) => (
            <SwipeRepoCard
              key={r.id}
              repo={r}
              onPress={() => onOpen(repoSheet(r))}
              onAction={togglePin}
              icon="pin"
              label={T2('Levétel', 'Unpin')}
              color="rgba(220,60,60,0.6)"
              slideOut
              onSwipeLock={setSwiping}
            />
          ))}

          {notifList.length > 0 && (
            <>
              <SectionHeader title="Értesítések" action="Mind" onAction={onSeeNotifs} />
              {notifList.map((n) => (
                <NotifCard
                  key={n.id}
                  n={n}
                  onPress={onOpenNotif}
                  onDone={onToggleDone}
                  onToggleImportant={onToggleImportant}
                  important={importantSet.has(String(n.id))}
                  onSwipeLock={setSwiping}
                />
              ))}
            </>
          )}
        </View>
      </PullScroll>
      <PinPicker visible={pinOpen} repos={repos} pinnedKeys={pinnedKeys} onToggle={togglePin} onClose={() => setPinOpen(false)} />
    </View>
  );
}