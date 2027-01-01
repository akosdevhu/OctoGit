import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SetGroup, SetShell } from '../components/SettingsParts';
import { T2, useLang } from '../i18n/index';
import { C } from '../theme/colors';

// Csak a gesztusok és a rejtett funkciók.
// Bejegyzés: [ikon, cím HU, cím EN, leírás HU, leírás EN]
const GUIDE = [
  ['Gesztusok mindenhol', 'Gestures everywhere', '#3b82f6', [
    ['swap-horizontal', 'Csúsztatás az alsó sávon', 'Slide on the bottom bar', 'Húzd végig az ujjad a sávon a fülek váltásához.', 'Drag your finger along the bar to switch tabs.'],
    ['refresh', 'Húzás a frissítéshez', 'Pull to refresh', 'A lista tetején húzd lefelé. Messze lent, visszafelé görgetve megjelenik egy „Frissítés” gomb is.', 'Pull down at the top of a list. Far down, scrolling back up also shows a “Refresh” button.'],
    ['chevron-down', 'Alsó panel bezárása', 'Close a bottom panel', 'A kisebb, alulról nyíló paneleket a fogantyújuknál lehúzhatod.', 'Pull smaller bottom panels down by their handle.'],
    ['person', 'Koppintható nevek', 'Tappable names', 'Egy tulajdonos vagy felhasználó nevére koppintva megnyílik a profilja.', 'Tap an owner or user name to open their profile.'],
  ]],
  ['Főoldal', 'Home', '#f59e0b', [
    ['pin', 'Kitűzés levétele', 'Unpin a repo', 'Húzd a kitűzött repót jobbra.', 'Swipe a pinned repo to the right.'],
    ['sparkles', 'OctoWrapped kártya eltüntetése', 'Dismiss the Wrapped card', 'Húzd jobbra. Az adott évre végleg eltűnik a főoldalról, a menüből továbbra is megnyitható.', 'Swipe it right. It stays hidden for that year, but is still in the menu.'],
    ['arrow-up', 'Frissítés-sáv összecsukása', 'Collapse the update banner', 'A nagy frissítésjelzőt húzd felfelé.', 'Swipe the large update banner up.'],
  ]],
  ['Repók és Explore', 'Repos and Explore', '#22c55e', [
    ['settings', 'Gyors beállítások', 'Quick settings', 'A saját repódat húzd jobbra a Repók fülön.', 'Swipe your own repo right on the Repos tab.'],
    ['star', 'Gyors levétel', 'Quick unstar or unwatch', 'A Repók fülön húzd balra a csillagozott vagy figyelt repót.', 'On the Repos tab, swipe a starred or watched repo left.'],
    ['eye', 'Figyelés az Explore-ból', 'Watch from Explore', 'Húzd a kártyát balra a figyelés be- vagy kikapcsolásához.', 'Swipe a card left to toggle watching.'],
    ['swap-horizontal', 'Váltás az Explore nézetei között', 'Switch Explore views', 'Lapozz oldalra a Tevékenység és a Felkapott között, vagy húzd a fenti csúszkát.', 'Swipe sideways between Activity and Trending, or drag the toggle at the top.'],
  ]],
  ['Értesítések', 'Notifications', '#ef4444', [
    ['checkmark-done', 'Elintézve', 'Done', 'Húzd az értesítést jobbra; az elintézettet ugyanígy állíthatod vissza. A fontosnak jelölt nem intézhető el.', 'Swipe a notification right; swipe a done one the same way to restore it. Important ones can’t be marked done.'],
    ['star', 'Fontosnak jelölés', 'Mark as important', 'Húzd az értesítést balra; ugyanígy veheted le a jelölést.', 'Swipe a notification left; do it again to remove the mark.'],
  ]],
  ['Repó oldala', 'Repo page', '#a855f7', [
    ['eye', 'Figyelés rejtett gesztussal', 'Hidden watch gesture', 'Húzd a felső, leírást tartalmazó kártyát balra.', 'Swipe the top description card left.'],
    ['people', 'Koppintható számok', 'Tappable numbers', 'A csillagok és forkok száma megmutatja, kik azok.', 'The star and fork counts show who they are.'],
    ['git-branch', 'Ágak lenyitása', 'Expand branches', 'Koppints az ág nevére a statisztikák között.', 'Tap the branch name among the stats.'],
    ['folder-open', 'Útvonal a fejlécben', 'Path in the header', 'Mappában a fenti útvonal tulajdonosára vagy a repó nevére koppintva visszaugorhatsz.', 'Inside a folder, tap the owner or repo name in the path above to jump back.'],
    ['expand', 'Teljes képernyős README', 'Full screen README', 'Koppints a README fejlécére.', 'Tap the README header.'],
  ]],
  ['OctoWrapped vezérlés', 'OctoWrapped controls', '#ec4899', [
    ['play-skip-forward', 'Lapozás', 'Change slides', 'Koppints jobbra a következő, a bal szélre az előző diához.', 'Tap the right side for next, the left edge for previous.'],
    ['pause', 'Szünet és bezárás', 'Pause and close', 'Nyomva tartva megáll, lefelé húzva bezárul.', 'Hold to pause, swipe down to close.'],
  ]],
  ['Rejtett beállítások', 'Hidden settings', '#14b8a6', [
    ['link', 'GitHub-linkek az appban', 'Open GitHub links in the app', 'Beállítások → kapcsoló → Megnyitás alapértelmezetten → Link hozzáadása → github.com.', 'Settings → switch → Open by default → Add link → github.com.'],
    ['color-palette', 'Elemenkénti testreszabás', 'Customize each element', 'Beállítások → testreszabás: külön állíthatod a gombokat, kártyákat, menüsávot és mást.', 'Settings → customize: set buttons, cards, the bottom bar and more separately.'],
    ['person-circle', 'Saját profil a menüből', 'Profile from the menu', 'A menü tetején koppints a képedre vagy a nevedre.', 'Tap your picture or name at the top of the menu.'],
    ['stats-chart', 'Számok a menüben', 'Numbers in the menu', 'A repók, követők és követettek száma megnyitja a listát.', 'The repo, follower and following counts open their lists.'],
    ['game-controller', 'Titkos játék', 'Secret game', 'Névjegy → koppints gyorsan hétszer a Verzió sorra.', 'About → tap the Version row seven times quickly.'],
  ]],
];

export function GuideScreen({ visible, onClose }) {
  useLang();
  return (
    <SetShell
      page visible={visible} title="User Guide" onClose={onClose} grow>
      {GUIDE.map(([hu, en, color, items]) => (
        <SetGroup key={en} title={T2(hu, en)}>
          {items.map(([icon, tHu, tEn, dHu, dEn]) => (
            <View key={tEn} style={styles.item}>
              <Ionicons name={`${icon}-outline`} size={21} color={color} style={styles.icon} />
              <View style={styles.body}>
                <Text style={[styles.title, { color: C.text }]}>{T2(tHu, tEn)}</Text>
                <Text style={[styles.text, { color: C.muted }]}>{T2(dHu, dEn)}</Text>
              </View>
            </View>
          ))}
        </SetGroup>
      ))}
    </SetShell>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', paddingHorizontal: 18, paddingVertical: 16, gap: 16 },
  icon: { width: 22, marginTop: 1 },
  body: { flex: 1, gap: 5 },
  title: { fontSize: 15, fontWeight: '600', letterSpacing: 0.2 },
  text: { fontSize: 13.5, lineHeight: 20 },
});
