import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Btn } from './Btn';
import { tr } from '../../i18n/index';
import { sharedStyles } from '../../styles/shared';
import { PaperLib } from '../../lib/optional';
import { isM3, partKit, themedStyles } from '../../theme/theme';
import { LiquidShine } from '../glass/LiquidShine';
import { GlassBar, BAR_PILL, BAR_PILL_ON } from '../glass/GlassBar';
import { C, SH } from '../../theme/colors';
import { useGlassOff, AMOLED_FILL, AMOLED_FILL_ON } from '../../storage/glassOff';

// A szűrők a görgő tartalom fölött lebegnek, ezért Liquid Glass módban tömör, sötét hátteret kapnak
// (az üveg itt túl halvány volt); a fényperem ugyanaz marad, mint máshol.
export const solidFilter = () => partKit('btn') === 'liquidglass';
export const SOLID_OFF = { backgroundColor: 'rgba(34,34,36,0.95)', borderColor: 'transparent', elevation: 0, shadowOpacity: 0 };
export const SOLID_ON = { backgroundColor: 'rgba(78,78,86,0.98)' };
export const CHIP_BORDER = { t: 1, l: 1, r: 1, b: 1 };

export function Chips({ options, value, onChange, center, compact, source, fit }) {
  // Liquid Glassnál a chipek kis kapszulák egy közös üvegkapszulában.
  const bar = solidFilter();
  // fit: a kapszulában a gombok görgetés nélkül, pont a teljes szélességet töltik ki.
  // (M3 chipeknél marad a görgetés, mert a Paper chip nem nyomható össze ennyire.)
  const fitted = fit && bar && !isM3('chip');
  const items = options.map((o) => (
    <ChipOption key={o.key} label={o.label} on={value === o.key} compact={compact} inBar={bar} fit={fitted} onPress={() => onChange(o.key)} />
  ));
  const row = fitted ? (
      <View style={[styles.chipRowBar, styles.chipRowFit]}>{items}</View>
  ) : (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.chipRow, compact && styles.chipRowSm, bar && styles.chipRowBar, center && { flexGrow: 1, justifyContent: 'center' }]}
      >
        {items}
      </ScrollView>
  );
  return (
    <View style={[{ height: compact ? 46 : 52 }, bar && styles.barWrap]}>
      {bar ? <GlassBar source={source} height={compact ? 38 : 44}>{row}</GlassBar> : row}
    </View>
  );
}

// Egyetlen választható chip, ugyanúgy, mint a Chips sorban: Material 3 kitnél a Google "filter chip" mintája:
// nem kiválasztva körvonalas, kiválasztva kitöltött (secondaryContainer) pipával, keret nélkül, 8 dp-s lekerekítéssel.
// Egyébként a klasszikus chip. A felugró lapok (pl. szűrő) is ezt használják, hogy ne "lebegjen" a felirat.
export function ChipOption({ label, on, compact, inBar, fit, onPress }) {
  const off = useGlassOff();
  if (isM3('chip') && PaperLib && PaperLib.Chip) {
    const PChip = PaperLib.Chip;
    const H = compact ? 30 : 32;
    return (
      <PChip
        mode={on ? 'flat' : 'outlined'}
        selected={on}
        showSelectedCheck
        compact={compact}
        onPress={onPress}
        style={[{ height: H, borderRadius: 8 }, !on && { backgroundColor: C.bg }]}
        // A Paper chip felirata alapból függőleges margót és betűkészlet-pótlékot kap, ezért lejjebb csúszik:
        // a sormagasság a chip belső magassága (a körvonalas chipnél a keret 2 px-e nélkül), így a felirat pontosan középre kerül.
        textStyle={{ marginVertical: 0, marginTop: 0, marginBottom: 0, minHeight: 0, lineHeight: on ? H : H - 2, includeFontPadding: false, textAlignVertical: 'center', textAlign: 'center', fontWeight: '500', letterSpacing: 0.1 }}
      >
        {tr(label)}
      </PChip>
    );
  }
  const solid = solidFilter();
  return (
    <Btn
      noGlass={solid}
      style={[sharedStyles.chip, compact && sharedStyles.chipSm, on && sharedStyles.chipOn, solid && SOLID_OFF, solid && on && SOLID_ON, solid && off && AMOLED_FILL, solid && off && on && AMOLED_FILL_ON, inBar && BAR_PILL, inBar && on && BAR_PILL_ON, inBar && { borderRadius: compact ? 15 : 18 }, fit && styles.chipFit]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit={fit} minimumFontScale={0.75} style={[sharedStyles.chipText, compact && sharedStyles.chipTextSm, on && sharedStyles.chipTextOn]}>{tr(label)}</Text>
      {solid && <LiquidShine r={inBar ? (compact ? 15 : 18) : SH.chip} inset={inBar ? null : CHIP_BORDER} />}
    </Btn>
  );
}

const styles = themedStyles(() => ({
  chipRow: { paddingHorizontal: 14, paddingVertical: 10, gap: 8, alignItems: 'center' },
  chipRowSm: { paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
  chipRowBar: { paddingHorizontal: 4, paddingVertical: 4, gap: 5 },
  chipRowFit: { flexDirection: 'row', alignItems: 'center' },
  chipFit: { flexGrow: 1, flexShrink: 1, minWidth: 0, paddingHorizontal: 4 },
  barWrap: { justifyContent: 'center' },
}));