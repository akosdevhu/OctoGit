import React from 'react';
import { View, Text, TextInput, StyleSheet, StatusBar, Platform } from 'react-native';
import { AppModal as Modal } from './glass/GlassLayer';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { T2, useLang } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { depthKey, themedStyles, useTheme } from '../theme/theme';
import { THEMES } from '../theme/themes';
import { Wallpaper } from './Wallpaper';
import { useWallpaper } from '../storage/wallpaper';
import { GlassCard } from './glass/GlassCard';
import { BounceScroll } from './glass/BounceScroll';

// Kitek, amelyekből egy elem származhat.
const KIT_NAMES = {
  original: ['OctoGit Original', 'OctoGit Original'],
  minimal: ['OctoGit Minimal', 'OctoGit Minimal'],
  material3: ['Material 3', 'Material 3'],
  liquidglass: ['Liquid Glass', 'Liquid Glass'],
};
// Elemenként és kitenként: mit csinál az adott kit az adott elemmel. Ez jelenik meg a kit neve alatt a választónál.
// A mélységeffekt, rugózás és nyomás-animáció a kitből jön, külön beállítani nem lehet.
const D = (hu, en) => [hu, en];
const CLASSIC = 'original';
const PART_KIT_DESC = {
  colors: {
    original: D('Fekete háttér, szürke felületek, zöld kiemelés.', 'Black background, gray surfaces, green accent.'),
    minimal: D('Fekete háttér, szürke felületek, zöld kiemelés.', 'Black background, gray surfaces, green accent.'),
    material3: D('Tonális, lilás felületek és pasztell kiemelés; Androidon a telefon háttérképének színe (Material You).', 'Tonal purple-ish surfaces and a pastel accent; on Android the color of your wallpaper (Material You).'),
  },
  text: {
    original: D('Vastag betűk (700–900-as súlyok).', 'Bold fonts (700–900 weights).'),
    minimal: D('Vastag betűk (700–900-as súlyok).', 'Bold fonts (700–900 weights).'),
    material3: D('Finomabb betűk (500–600-as súlyok).', 'Lighter fonts (500–600 weights).'),
  },
  motion: {
    original: D('Rugózó, nyúlós mozgás; a gombok megnyomáskor összemennek.', 'Bouncy, stretchy motion; buttons shrink when pressed.'),
    minimal: D('Nincs rugózás, minimális animáció; a gombok megnyomáskor csak halványodnak.', 'No bounce, minimal animation; buttons only fade when pressed.'),
    material3: D('Rugózás nélküli, Material lassulású mozgás; a gombok megnyomáskor összemennek.', 'No bounce, Material easing; buttons shrink when pressed.'),
  },
  btn: {
    original: D('Mélységeffekt a gombokon (árnyék és üvegfény), 12 dp kerekítés.', 'Depth effect on buttons (shadow and glass sheen), 12 dp rounding.'),
    minimal: D('Lapos gombok mélységeffekt nélkül, 12 dp kerekítés.', 'Flat buttons without depth effect, 12 dp rounding.'),
    material3: D('Lapos Material gombok, 20 dp kerekítés, állapotréteg nyomáskor.', 'Flat Material buttons, 20 dp rounding, state layer on press.'),
  },
  chip: {
    original: D('Klasszikus chipek, 12 dp kerekítés.', 'Classic chips, 12 dp rounding.'),
    minimal: D('Klasszikus chipek, 12 dp kerekítés.', 'Classic chips, 12 dp rounding.'),
    material3: D('Material chipek, 8 dp kerekítés.', 'Material chips, 8 dp rounding.'),
  },
  nav: {
    original: D('Kapszula alakú sáv csúszó kijelölővel, mélységeffekttel (árnyék, üvegfény).', 'Capsule bar with a sliding selection and depth effect (shadow, glass sheen).'),
    minimal: D('Kapszula alakú sáv csúszó kijelölővel, mélységeffekt nélkül.', 'Capsule bar with a sliding selection, no depth effect.'),
    material3: D('Lapos Material navigációs sáv.', 'Flat Material navigation bar.'),
  },
  seg: {
    original: D('Felső váltók mélységeffekttel (üvegfényes kijelölő).', 'Top selectors with depth effect (glassy selection).'),
    minimal: D('Lapos felső váltók mélységeffekt nélkül.', 'Flat top selectors without depth effect.'),
    material3: D('Lapos, tonális kijelölésű váltók.', 'Flat selectors with a tonal selection.'),
  },
  switch: {
    original: D('Mélységeffektes kapcsolók (árnyék, üvegfény).', 'Switches with depth effect (shadow, glass sheen).'),
    minimal: D('Lapos kapcsolók mélységeffekt nélkül.', 'Flat switches without depth effect.'),
    material3: D('Lapos Material kapcsolók.', 'Flat Material switches.'),
  },
  search: {
    original: D('Klasszikus keresősáv és szűrő gomb.', 'Classic search bar and filter button.'),
    minimal: D('Klasszikus keresősáv és szűrő gomb.', 'Classic search bar and filter button.'),
    material3: D('Material keresősáv, 28 dp kerekítés, nagyobb szűrő gomb.', 'Material search bar, 28 dp rounding, larger filter button.'),
  },
  sheet: {
    original: D('Mélységeffektes lapok, 24 dp kerekítés.', 'Sheets with depth effect, 24 dp rounding.'),
    minimal: D('Lapos lapok mélységeffekt nélkül, 24 dp kerekítés.', 'Flat sheets without depth effect, 24 dp rounding.'),
    material3: D('Lapos lapok, 28 dp kerekítés.', 'Flat sheets, 28 dp rounding.'),
  },
  card: {
    original: D('Mélységeffektes kártyák és listák, 16 dp kerekítés.', 'Cards and lists with depth effect, 16 dp rounding.'),
    minimal: D('Lapos kártyák és listák mélységeffekt nélkül, 16 dp kerekítés.', 'Flat cards and lists without depth effect, 16 dp rounding.'),
    material3: D('Lapos, tonális kártyák, 12 dp kerekítés.', 'Flat tonal cards, 12 dp rounding.'),
  },
  head: {
    original: D('Üveghatású fejléc mélységeffekttel.', 'Glass header with depth effect.'),
    minimal: D('Lapos fejléc üveghatás nélkül.', 'Flat header without glass effect.'),
    material3: D('Lapos fejléc üveghatás nélkül.', 'Flat header without glass effect.'),
  },
  dialog: {
    original: D('Klasszikus ablakok keretes, 22 dp-s kerekítéssel; 16 dp-s menük.', 'Classic dialogs with a border and 22 dp rounding; 16 dp menus.'),
    minimal: D('Klasszikus ablakok keretes, 22 dp-s kerekítéssel; 16 dp-s menük.', 'Classic dialogs with a border and 22 dp rounding; 16 dp menus.'),
    material3: D('Material ablakok keret nélkül, 28 dp kerekítéssel; 12 dp-s menük.', 'Material dialogs without a border, 28 dp rounding; 12 dp menus.'),
  },
};
const partKitDesc = (partId, kitId) => {
  const d = PART_KIT_DESC[partId] && PART_KIT_DESC[partId][kitId];
  return d || PART_KIT_DESC[partId][CLASSIC];
};

// A kit készítő elemei. depth / toggles: a kitből jövő jelzők (mélység, rugózás, nyomás); a felületen nem állíthatók, csak a forrás-kit választható.
export const PARTS = [
  { id: 'colors', icon: 'color-palette-outline', name: ['Színek', 'Colors'], desc: ['A színpaletta (háttér, kiemelés, felületek).', 'The color palette (background, accent, surfaces).'] },
  { id: 'text', icon: 'text-outline', name: ['Betűk', 'Typography'], desc: ['A betűvastagságok (Material 3: finomabb súlyok).', 'Font weights (Material 3: lighter weights).'] },
  {
    id: 'motion',
    icon: 'speedometer-outline',
    name: ['Mozgás', 'Motion'],
    desc: ['Az animációk jellege (rugózás vagy Material 3 lassulás).', 'The character of animations (springs or Material 3 easing).'],
    toggles: [
      { key: 'fluid', title: ['Rugózó mozgás', 'Bouncy motion'], desc: ['A kapcsolók, az alsó sáv és a váltók rugóznak és nyúlnak.', 'Switches, the bottom bar and selectors bounce and stretch.'] },
      { key: 'press', title: ['Nyomás-animáció', 'Press animation'], desc: ['A gombok megnyomáskor összemennek, különben csak halványodnak.', 'Buttons shrink when pressed, otherwise they just fade.'] },
    ],
  },
  { id: 'btn', icon: 'radio-button-on-outline', name: ['Gombok', 'Buttons'], depth: true, desc: ['Alak, állapotréteg és kitöltés.', 'Shape, state layer and fill.'] },
  { id: 'chip', icon: 'pricetag-outline', name: ['Chipek', 'Chips'], desc: ['A szűrő és címke chipek kinézete.', 'The look of filter and label chips.'] },
  { id: 'nav', icon: 'navigate-outline', name: ['Alsó menüsáv', 'Bottom bar'], depth: true, desc: ['Kapszula vagy Material navigációs sáv.', 'Capsule or Material navigation bar.'] },
  { id: 'seg', icon: 'swap-horizontal-outline', name: ['Váltók', 'Selectors'], depth: true, desc: ['A felső szegmentált váltók (pl. Explore).', 'The top segmented selectors (e.g. Explore).'] },
  { id: 'switch', icon: 'toggle-outline', name: ['Kapcsolók', 'Switches'], depth: true, desc: ['A be/ki kapcsolók.', 'The on/off switches.'] },
  { id: 'search', icon: 'search-outline', name: ['Keresősáv', 'Search bar'], desc: ['A keresősáv és a mellette lévő szűrő gomb.', 'The search bar and the filter button next to it.'] },
  { id: 'sheet', icon: 'albums-outline', name: ['Felugró lapok', 'Sheets'], depth: true, desc: ['Az alulról felcsúszó lapok és a kerekítésük.', 'Bottom sheets and their rounding.'] },
  { id: 'card', icon: 'card-outline', name: ['Kártyák', 'Cards'], depth: true, desc: ['A kártyák, listák és csoportok kerekítése.', 'The rounding of cards, lists and groups.'] },
  { id: 'head', icon: 'browsers-outline', name: ['Fejléc', 'Header'], depth: true, desc: ['A felső sáv és az üveghatása.', 'The top bar and its glass effect.'] },
  { id: 'dialog', icon: 'chatbox-ellipses-outline', name: ['Párbeszéd és menük', 'Dialogs & menus'], desc: ['Értesítő ablakok és felugró menük.', 'Alert dialogs and popup menus.'] },
];

const kitLook = (kitId) => (THEMES.find((t) => t.id === kitId) || THEMES[0]).look;

// Egy elem alapbeállításai egy kit mintájára (mélység, mozgás ...).
const defaultsFor = (part, kitId) => {
  const l = kitLook(kitId);
  const out = {};
  if (part.depth) out[depthKey(part.id)] = l[depthKey(part.id)];
  (part.toggles || []).forEach((t) => (out[t.key] = l[t.key]));
  return out;
};

// Saját kit oldal (teljes képernyős): elemenként külön forrás-kit és beállítások. A kitek (kockák) a Beállítások képernyőn jelennek meg, lásd KitPicker.
export function AppearanceSheet({ visible, onClose }) {
  useLang();
  const ctx = useTheme();
  const [page, setPage] = React.useState('main'); // 'main' | elem azonosítója
  const [draft, setDraft] = React.useState({});
  const [parts, setParts] = React.useState({});
  const [name, setName] = React.useState('');
  // Megnyitáskor a kiindulópont a jelenleg aktív kit (a saját kitnél elemenként a saját forrásai).
  React.useEffect(() => {
    if (visible) {
      const t = ctx.theme;
      const p = {};
      PARTS.forEach((x) => (p[x.id] = (t.parts && t.parts[x.id]) || t.id));
      setDraft({ ...t.look });
      setParts(p);
      setName((ctx.custom && ctx.custom.name) || '');
      setPage('main');
    }
  }, [visible]);

  const cur = PARTS.find((x) => x.id === page) || null;
  const setPartKit = (part, kitId) => {
    setParts((p) => ({ ...p, [part.id]: kitId }));
    setDraft((d) => ({ ...d, ...defaultsFor(part, kitId) }));
  };
  // Minden elem egyetlen kitből.
  const applyAll = (kitId) => {
    const p = {};
    let d = {};
    PARTS.forEach((x) => {
      p[x.id] = kitId;
      d = { ...d, ...defaultsFor(x, kitId) };
    });
    setParts(p);
    setDraft((old) => ({ ...old, ...d }));
  };
  const summary = (part) => {
    const k = parts[part.id] || 'original';
    return T2(KIT_NAMES[k][0], KIT_NAMES[k][1]);
  };
  const save = () => {
    ctx.saveCustom(draft, name.trim(), parts);
    onClose();
  };
  const back = () => (page === 'main' ? onClose() : setPage('main'));
  const title = cur ? T2(cur.name[0], cur.name[1]) : T2('Saját kit', 'My kit');

  const hasWallpaper = !!useWallpaper().uri;
  return (
    <Modal visible={visible} animationType="slide" presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined} transparent={Platform.OS !== 'ios'} onRequestClose={back} statusBarTranslucent>
      <View style={sharedStyles.setScreen}>
        <Wallpaper />
        <View style={[sharedStyles.setTop, Platform.OS === 'android' && { paddingTop: (StatusBar.currentHeight || 24) + 8 }]}>
          <View style={sharedStyles.setTopBtn}>
            <Btn style={sharedStyles.roundBtn} onPress={back}>
              <Ionicons name={cur ? 'chevron-back' : 'arrow-back'} size={20} color={ic('arrow-back')} />
            </Btn>
          </View>
          <Text style={sharedStyles.setTopTitle}>{title}</Text>
          <View style={sharedStyles.setTopBtn} />
        </View>
        <BounceScroll contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {!cur && (
              <>
                <Text style={sharedStyles.filterLabel}>{T2('Név', 'Name')}</Text>
                <TextInput
                  style={styles.nameInput}
                  value={name}
                  onChangeText={setName}
                  maxLength={24}
                  placeholder={T2('Saját kit', 'My kit')}
                  placeholderTextColor={C.dim}
                  selectionColor={C.soft}
                  autoCorrect={false}
                />
                <Text style={styles.intro}>
                  {T2('Minden elemnél csak azt kell kiválasztanod, melyik kitből származzon; a kit neve alatt látod, mit csinál az adott elemmel. Mentés után a saját kit azonnal aktív lesz.', 'For every element you only pick which kit it comes from; under each kit you see what it does with that element. After saving, your kit becomes active right away.')}
                </Text>
                <Text style={sharedStyles.filterLabel}>{T2('Minden elem egy kitből', 'Everything from one kit')}</Text>
                <View style={styles.allRow}>
                  {THEMES.map((k) => (
                    <Btn key={k.id} style={styles.allChip} activeOpacity={0.7} onPress={() => applyAll(k.id)}>
                      <Text style={styles.allChipText} numberOfLines={1}>{T2(KIT_NAMES[k.id][0], KIT_NAMES[k.id][1])}</Text>
                    </Btn>
                  ))}
                </View>
                <Text style={sharedStyles.filterLabel}>{T2('Elemek', 'Elements')}</Text>
                <GlassCard as={View} style={styles.list}>
                  {PARTS.map((part, i) => (
                    <Btn key={part.id} style={[styles.partRow, i === PARTS.length - 1 && { borderBottomWidth: 0 }]} activeOpacity={0.6} onPress={() => setPage(part.id)}>
                      <View style={styles.partIcon}>
                        <Ionicons name={part.icon} size={20} color={C.soft} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardName}>{T2(part.name[0], part.name[1])}</Text>
                        <Text style={styles.cardDesc} numberOfLines={1}>{summary(part)}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={C.muted} />
                    </Btn>
                  ))}
                </GlassCard>
              </>
            )}

            {!!cur && (
              <>
                <Text style={styles.intro}>{T2(cur.desc[0], cur.desc[1])}</Text>
                <Text style={sharedStyles.filterLabel}>{T2('Melyik kitből származzon', 'Which kit it comes from')}</Text>
                {THEMES.map((k) => {
                  const on = parts[cur.id] === k.id;
                  return (
                    <GlassCard as={Btn} key={k.id} style={[styles.kitOpt, on && styles.kitOptOn]} activeOpacity={0.7} onPress={() => setPartKit(cur, k.id)}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardName}>{T2(KIT_NAMES[k.id][0], KIT_NAMES[k.id][1])}</Text>
                        <Text style={styles.cardDesc}>{T2(partKitDesc(cur.id, k.id)[0], partKitDesc(cur.id, k.id)[1])}</Text>
                      </View>
                      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? C.accent : C.muted} />
                    </GlassCard>
                  );
                })}
              </>
            )}
        </BounceScroll>
        <View style={[styles.footer, hasWallpaper && { backgroundColor: 'transparent' }]}>
          <Btn style={[sharedStyles.primaryBtn, { marginTop: 0 }]} onPress={cur ? back : save}>
            <Text style={sharedStyles.primaryBtnText}>{cur ? T2('Kész', 'Done') : T2('Mentés és használat', 'Save and use')}</Text>
          </Btn>
        </View>
      </View>
    </Modal>
  );
}

const styles = themedStyles(() => ({
  body: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 32 },
  footer: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 30 : 20, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.grayHi, backgroundColor: C.bg },
  backBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginRight: 6, marginLeft: -6 },
  cardName: { color: C.text, fontSize: 15, fontWeight: '700' },
  cardDesc: { color: C.muted, fontSize: 12.5, marginTop: 2 },
  nameInput: { color: C.text, fontSize: 15, backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, marginBottom: 10 },
  intro: { color: C.muted, fontSize: 13, marginBottom: 8, lineHeight: 18 },
  allRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  allChip: { flex: 1, height: 38, borderRadius: 19, backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  allChipText: { color: C.soft, fontSize: 12.5, fontWeight: '700' },
  list: { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.gray, overflow: 'hidden' },
  partRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.grayHi },
  partIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center' },
  kitOpt: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 8 },
  kitOptOn: { borderColor: C.accent },
}));