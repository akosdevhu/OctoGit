import React, { useState, useRef, useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { View, Modal, StyleSheet, BackHandler } from 'react-native';
import { GlassLib } from '../../lib/optional';
import { GlassSourceContext, PANEL_GLASS } from './LiquidShine';
import { Wallpaper } from '../Wallpaper';

// Az üveg csak a saját ablakában lévő tartalmat látja, a React Native Modal pedig külön ablak.
// Ezért minden ablaknak van egy "színpada": alul a tartalom (ez a háttérforrás), fölötte testvérként
// a felugró elemek rétege. A Liquid Glass menük, alertek és lapok ide kerülnek.

let seq = 0;
let stages = [];
const stageSubs = new Set();
const subscribeStages = (fn) => {
  stageSubs.add(fn);
  return () => stageSubs.delete(fn);
};
const emitStages = () => stageSubs.forEach((fn) => fn());
// A legfelső ablak színpada (a később felépült / beljebb ágyazott ablak van felül).
const topStage = () => stages[stages.length - 1] || null;

function createStage() {
  seq += 1;
  const items = new Map();
  const subs = new Set();
  const emit = () => subs.forEach((fn) => fn());
  return {
    order: seq,
    name: `glass-stage-${seq}`,
    items,
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    set(id, entry) {
      items.set(id, entry);
      emit();
    },
    remove(id) {
      if (items.delete(id)) emit();
    },
    // Vissza gomb egy Modal ablakban: először a legfelső felugró elem zárul be.
    back() {
      const list = Array.from(items.values()).filter((it) => it.onBack.current);
      const last = list.find((it) => it.top) || list[list.length - 1];
      if (!last) return false;
      last.onBack.current();
      return true;
    },
  };
}

const StageContext = React.createContext(null);
export const useGlassStage = () => React.useContext(StageContext);

function Overlays({ stage }) {
  const [, setTick] = useState(0);
  useLayoutEffect(() => {
    const off = stage.subscribe(() => setTick((t) => t + 1));
    setTick((t) => t + 1);
    return off;
  }, [stage]);
  // Az alert (top) mindig a lapok és menük fölött van.
  return Array.from(stage.items.entries())
    .sort((a, b) => Number(!!a[1].top) - Number(!!b[1].top))
    .map(([id, it]) => (
      <View key={id} style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {it.node}
      </View>
    ));
}

export function GlassStage({ stage: given, children }) {
  const [own] = useState(() => given || createStage());
  useLayoutEffect(() => {
    if (!PANEL_GLASS) return undefined;
    stages = [...stages, own].sort((a, b) => a.order - b.order);
    emitStages();
    return () => {
      stages = stages.filter((s) => s !== own);
      emitStages();
    };
  }, [own]);
  if (!PANEL_GLASS) return children;
  const Source = GlassLib.GlassBackdropSource;
  return (
    <StageContext.Provider value={own}>
      <GlassSourceContext.Provider value={own.name}>
        <View style={styles.fill}>
          {/* Csak a háttérkép, a kártyák üvegének forrása. Szinte teljesen átlátszó (0-nál az Android nem rajzolná ki),
              így az áttetsző ablakok alatt nem takarja el az előző képernyőt. */}
          <Source name={`${own.name}-wall`} style={styles.wall} pointerEvents="none">
            <Wallpaper />
          </Source>
          <Source name={own.name} style={styles.fill}>
            {children}
          </Source>
          <Overlays stage={own} />
        </View>
      </GlassSourceContext.Provider>
    </StageContext.Provider>
  );
}

let portalSeq = 0;

// A gyerekeket a színpad felső rétegére teszi. top: mindig a legfelső ablakra (alertek).
export function GlassPortal({ children, onBack, top }) {
  const nearest = useGlassStage();
  const highest = useSyncExternalStore(subscribeStages, topStage);
  const target = top ? highest : nearest;
  const [id] = useState(() => {
    portalSeq += 1;
    return `portal-${portalSeq}`;
  });
  const back = useRef(onBack);
  back.current = onBack;
  const hasBack = !!onBack;

  useLayoutEffect(() => () => target && target.remove(id), [target, id]);
  useLayoutEffect(() => {
    if (target) target.set(id, { node: children, onBack: back, top });
  });
  // A főablakban a vissza gombot a BackHandler kapja (Modal ablakban az AppModal intézi).
  useEffect(() => {
    if (!hasBack) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (back.current) back.current();
      return true;
    });
    return () => sub.remove();
  }, [hasBack, target]);
  return null;
}

// A sima Modal helyett: az ablakon belül is van színpad, így ott is működik az üveg.
export function AppModal({ children, onRequestClose, ...props }) {
  const [stage] = useState(createStage);
  if (!PANEL_GLASS) {
    return (
      <Modal {...props} onRequestClose={onRequestClose}>
        {children}
      </Modal>
    );
  }
  return (
    <Modal
      {...props}
      onRequestClose={(e) => {
        if (!stage.back() && onRequestClose) onRequestClose(e);
      }}
    >
      <GlassStage stage={stage}>{children}</GlassStage>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wall: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.01 },
});
