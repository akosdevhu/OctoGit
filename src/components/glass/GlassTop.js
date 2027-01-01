import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from '../ui/Btn';
import { GlassPill, PillSourceContext } from './GlassPill';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { ic } from '../../theme/icons';
import { partKit, themedStyles } from '../../theme/theme';

// Liquid Glass módban a menü oldalain sincs fejlécsáv: a lista a lebegő üvegelemek mögött görög el.
const H = 46;
const GAP = 8;

export const liquidHead = () => partKit('head') === 'liquidglass';

// A lista magassága, amennyivel a lebegő elemek alatt kell kezdeni.
export const glassTopHeight = (top) => top + H + GAP;

let seq = 0;
// Ablakonként egyedi háttérforrás-név a ListBackdrop és a GlassTop számára.
export function useBackdropName() {
  const [name] = useState(() => `glass-top-${++seq}`);
  return name;
}

export const glassRound = { width: H, height: H, borderRadius: H / 2 };

// A fejléc bal oldali eleme (üvegkapszula, illetve a vissza gomb) magassága: a jobb oldali gombok is ilyen magasak.
export const headHeight = () => (liquidHead() ? H : sharedStyles.roundBtn.height);

// Az üveges gombnak nincs saját színe és kerete, csak a mögé tett GlassPill látszik.
const GLASS_BTN = { backgroundColor: 'transparent', borderWidth: 0, elevation: 0, shadowOpacity: 0 };

// Fejlécgomb saját tartalommal: Liquid Glass fejlécnél üvegkör, egyébként sima gomb.
export function HeadBtn({ style, children, ...rest }) {
  if (!liquidHead()) {
    return (
      <Btn {...rest} style={style}>
        {children}
      </Btn>
    );
  }
  return (
    <Btn {...rest} style={[style, glassRound, GLASS_BTN]} noGlass>
      <GlassPill r={H / 2} />
      <View style={{ zIndex: 1 }}>{children}</View>
    </Btn>
  );
}

// Feliratos fejlécgomb (Mentés, Létrehozás): Liquid Glass fejlécnél a többi fejlécelemmel azonos magas
// üvegkapszula, egyébként a kapott stílusú sima gomb (`style`).
export function HeadTextBtn({ style, off, disabled, children, ...rest }) {
  if (!liquidHead()) {
    return (
      <Btn {...rest} style={[style, off && { opacity: 0.4 }]} disabled={off || disabled}>
        {children}
      </Btn>
    );
  }
  return (
    <Btn {...rest} style={styles.textBtn} disabled={off || disabled} noGlass>
      <GlassPill r={H / 2} />
      {/* Letiltva csak a felirat halványul, az üveg változatlan marad. */}
      <View style={[{ zIndex: 1 }, off && { opacity: 0.4 }]}>{children}</View>
    </Btn>
  );
}

// Balra: vissza gomb és cím egy közös üvegkapszulában (mint a főoldalon a profilkép és a cím). Jobbra: `right`.
export function GlassTop({ source, top, title, over, onBack, backIcon = 'arrow-back', right, panHandlers }) {
  return (
    <PillSourceContext.Provider value={source}>
      <View pointerEvents="box-none" style={[styles.bar, { paddingTop: top }]} {...panHandlers}>
        {onBack ? (
          <View style={styles.capsule}>
            <GlassPill r={H / 2} />
            <Btn style={styles.back} noGlass onPress={onBack} activeOpacity={0.7}>
              <Ionicons name={backIcon} size={20} color={ic(backIcon)} />
            </Btn>
            <View style={styles.texts}>
              {!!over && <Text style={styles.over} numberOfLines={1}>{over}</Text>}
              <Text style={styles.title} numberOfLines={1}>{title}</Text>
            </View>
          </View>
        ) : null}
        <View pointerEvents="none" style={{ flex: 1 }} />
        {right}
      </View>
    </PillSourceContext.Provider>
  );
}

const styles = themedStyles(() => ({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 4, flexDirection: 'row', alignItems: 'flex-end', gap: GAP, paddingHorizontal: 12, paddingBottom: GAP },
  textBtn: { height: H, flexShrink: 0, minWidth: 84, paddingHorizontal: 18, borderRadius: H / 2, alignItems: 'center', justifyContent: 'center' },
  capsule: { flexDirection: 'row', alignItems: 'center', height: H, paddingLeft: 5, paddingRight: 18, gap: GAP, flexShrink: 1 },
  back: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  texts: { flexShrink: 1, zIndex: 1 },
  over: { color: C.muted, fontSize: 11.5 },
  title: { color: C.text, fontSize: 17, fontWeight: '800' },
}));
