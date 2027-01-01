import React from 'react';
import { View, StyleSheet } from 'react-native';
import { GlassPill, PillSourceContext } from './GlassPill';
import { PANEL_GLASS } from './LiquidShine';

// Lebegő üvegkapszula egy sor kis kapszulagombhoz (mint a markdown gyorsszerkesztő sávja).
// source: a tartalom háttérforrása (a sávnak azon KÍVÜL kell lennie). Elmosás nélkül sötét, hogy olvasható maradjon.
export function GlassBar({ source, height, style, children }) {
  const glass = !!source && PANEL_GLASS;
  return (
    <View style={[styles.bar, { height, borderRadius: height / 2 }, !glass && styles.solid, style]}>
      {glass && (
        <PillSourceContext.Provider value={source}>
          <GlassPill r={height / 2} />
        </PillSourceContext.Provider>
      )}
      <View style={styles.content}>{children}</View>
    </View>
  );
}

// A sávon belüli kis kapszula kitöltése (kijelöletlen / kijelölt).
export const BAR_PILL = { backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: 0, elevation: 0, shadowOpacity: 0 };
export const BAR_PILL_ON = { backgroundColor: 'rgba(255,255,255,0.26)' };

const styles = StyleSheet.create({
  bar: { overflow: 'hidden', marginHorizontal: 14 },
  solid: { backgroundColor: 'rgba(34,34,36,0.95)' },
  content: { flex: 1, justifyContent: 'center', zIndex: 2, elevation: 4 },
});
