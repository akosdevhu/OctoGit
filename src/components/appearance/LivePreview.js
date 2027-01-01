import React, { useMemo, useRef, useState } from 'react';
import { View, Text, Animated, Easing, useWindowDimensions } from 'react-native';
import { Btn } from '../ui/Btn';
import { ChipOption, Chips, solidFilter } from '../ui/Chips';
import { FluidSwitch } from '../ui/FluidSwitch';
import { SearchBar } from '../ui/SearchBar';
import { SegmentedPill } from '../ui/SegmentedPill';
import { RepoCard } from '../RepoCard';
import { SheetSurface } from '../ui/SheetSurface';
import { Header } from '../Header';
import { AlertCard } from '../AppAlert';
import { CapsuleNav } from '../../navigation/CapsuleNav';
import { REPO_FILTERS } from '../../data/mock';
import { T2, tr } from '../../i18n/index';
import { EXPLORE_RANGES } from '../../data/explore';
import { C } from '../../theme/colors';
import { sharedStyles } from '../../styles/shared';
import { TOP_INSET } from '../../theme/insets';

// Előnézet az app VALÓDI komponenseiből (a kitet az InKit adja, lásd KitScope.js).

const noop = () => {};

const SEG = [
  { key: 'repos', label: 'Repók' },
  { key: 'devs', label: 'Fejlesztők' },
];

const REPO = { id: 'preview', owner: 'octocat', name: 'hello-world', desc: 'Az első repóm.', lang: 'JavaScript', stars: 1200, forks: 84, updated: 'ma', isPrivate: true, scope: ['mine'] };

export function Card() {
  return (
    <View style={sharedStyles.listPad}>
      <RepoCard repo={REPO} onPress={noop} flush />
    </View>
  );
}

function Filters() {
  const [filter, setFilter] = useState('all');
  return <Chips options={REPO_FILTERS} value={filter} onChange={setFilter} compact fit />;
}

function Controls() {
  const [on, setOn] = useState(true);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 }}>
      <FluidSwitch value={on} onValueChange={setOn} />
      <Btn style={[sharedStyles.primaryBtn, { marginTop: 0, paddingHorizontal: 24 }]} onPress={noop}>
        <Text style={sharedStyles.primaryBtnText}>{T2('Gomb', 'Button')}</Text>
      </Btn>
    </View>
  );
}

export function Selector() {
  const ctl = useRef(null);
  const index = useRef(0);
  const change = (i) => {
    index.current = i;
    ctl.current && ctl.current.goTo(i);
  };
  return <SegmentedPill options={SEG} onChange={change} ctl={ctl} getInit={() => index.current} />;
}

export function Search() {
  const [text, setText] = useState('');
  return <SearchBar value={text} onChange={setText} placeholder="Keresés" />;
}

// Mint az appban (MainApp), a fejlécnek és az alsó sávnak KÜLÖN értéke van: a fejlécé natív vezérlésű,
// a sávé JS-es, mert szélességet is animál. Közös értékkel a natív modul hibát dob a width-re.
const usePager = () => {
  const position = useRef(new Animated.Value(0)).current;
  const headerPos = useRef(new Animated.Value(0)).current;
  const pager = useMemo(() => {
    let page = 0;
    const subs = new Set();
    return {
      get: () => page,
      subscribe: (fn) => {
        subs.add(fn);
        return () => subs.delete(fn);
      },
      go: (i) => {
        page = i;
        subs.forEach((fn) => fn(i));
        Animated.timing(position, { toValue: i, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
        Animated.timing(headerPos, { toValue: i, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      },
    };
  }, [position, headerPos]);
  return { position, headerPos, pager };
};

// A valódi fejléc (csak látvány: a gombjai és keresője itt nem csinálnak semmit).
export function HeaderSample({ shared }) {
  const { width } = useWindowDimensions();
  const own = usePager();
  const { headerPos, pager } = shared || own;
  return (
    <View pointerEvents="none" style={{ height: 76, width, overflow: 'hidden', backgroundColor: C.bg }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: -TOP_INSET, height: 76 + TOP_INSET }}>
        <Header position={headerPos} pager={pager} width={width} onProfile={noop} onMarkAll={noop} onAdd={noop} />
      </View>
    </View>
  );
}

export function NavSample({ shared }) {
  const { width } = useWindowDimensions();
  const own = usePager();
  const { position, pager } = shared || own;
  return (
    <View style={{ height: 112, width }}>
      <CapsuleNav position={position} pager={pager} getPos={pager.get} width={width} unread={3} onSelect={pager.go} onScrubEnd={pager.go} />
    </View>
  );
}

function Navigation() {
  const shared = usePager();
  return (
    <>
      <HeaderSample shared={shared} />
      <NavSample shared={shared} />
    </>
  );
}

// Nem a teljes lap, csak a teteje: fogantyú, cím, pár chip és egy gomb, a valódi elemekből.
export function SheetSample() {
  const [range, setRange] = useState('week');
  const liquid = solidFilter();
  return (
    <View style={{ overflow: 'hidden' }}>
      <SheetSurface inline style={{ paddingBottom: 14 }}>
        <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: C.muted }} />
        <Text style={sharedStyles.sheetTitle}>{tr('Szűrők')}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {EXPLORE_RANGES.slice(0, 3).map((o) => (
            <ChipOption key={o.key} label={o.label} on={range === o.key} compact inBar={liquid} onPress={() => setRange(o.key)} />
          ))}
        </View>
        <Btn style={[sharedStyles.primaryBtn, liquid && { borderRadius: 24 }]} onPress={noop}>
          <Text style={sharedStyles.primaryBtnText}>{tr('Kész')}</Text>
        </Btn>
      </SheetSurface>
    </View>
  );
}

export function DialogSample() {
  return (
    <AlertCard
      inline
      shown={{
        title: T2('Törlöd?', 'Delete?'),
        message: T2('Ez csak egy minta.', 'This is only a sample.'),
        buttons: [
          { text: T2('Mégse', 'Cancel'), style: 'cancel' },
          { text: T2('Törlés', 'Delete'), style: 'destructive' },
        ],
      }}
    />
  );
}

function SurfaceTab({ label, on, onPress }) {
  return (
    <Btn style={[sharedStyles.primaryBtn, { marginTop: 0, flex: 1, paddingVertical: 9 }, on && { backgroundColor: C.btnHi }]} onPress={onPress}>
      <Text style={sharedStyles.primaryBtnText}>{label}</Text>
    </Btn>
  );
}

function Surfaces({ surface, onSurface }) {
  const tabs = [
    ['card', T2('Kártya', 'Card')],
    ['sheet', T2('Lap', 'Sheet')],
    ['dialog', T2('Ablak', 'Dialog')],
  ];
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 14 }}>
        {tabs.map(([key, label]) => (
          <SurfaceTab key={key} label={label} on={surface === key} onPress={() => onSurface(key)} />
        ))}
      </View>
      {surface === 'card' && <Card />}
      {surface === 'sheet' && <SheetSample />}
      {surface === 'dialog' && (
        <View style={{ paddingHorizontal: 24 }}>
          <DialogSample />
        </View>
      )}
    </>
  );
}

export function LivePreview({ group, surface, onSurface }) {
  return (
    <View style={{ paddingVertical: 6, gap: 6, backgroundColor: C.bg }}>
      {group === 'base' && (
        <>
          <Card />
          <Filters />
          <Controls />
        </>
      )}
      {group === 'controls' && (
        <>
          <Selector />
          <Search />
          <Filters />
          <Controls />
        </>
      )}
      {group === 'nav' && <Navigation />}
      {group === 'surfaces' && <Surfaces surface={surface} onSurface={onSurface} />}
    </View>
  );
}
