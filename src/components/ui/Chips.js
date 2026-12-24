import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Btn } from './Btn';
import { tr } from '../../i18n/index';
import { sharedStyles } from '../../styles/shared';
import { PaperLib } from '../../lib/optional';
import { isM3, partKit, themedStyles } from '../../theme/theme';
import { LiquidShine } from '../glass/LiquidShine';
import { C, SH } from '../../theme/colors';

// A szűrők a görgő tartalom fölött lebegnek, ezért Liquid Glass módban tömör, sötét hátteret kapnak
// (az üveg itt túl halvány volt); a fényperem ugyanaz marad, mint máshol.
export const solidFilter = () => partKit('btn') === 'liquidglass';
export const SOLID_OFF = { backgroundColor: 'rgba(34,34,36,0.95)', borderColor: 'transparent', elevation: 0, shadowOpacity: 0 };
export const SOLID_ON = { backgroundColor: 'rgba(78,78,86,0.98)' };
export const CHIP_BORDER = { t: 1, l: 1, r: 1, b: 1 };

export function Chips({ options, value, onChange, center, compact }) {
  return (
    <View style={{ height: compact ? 46 : 52 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.chipRow, compact && styles.chipRowSm, center && { flexGrow: 1, justifyContent: 'center' }]}
      >
        {options.map((o) => (
          <ChipOption key={o.key} label={o.label} on={value === o.key} compact={compact} onPress={() => onChange(o.key)} />
        ))}
      </ScrollView>
    </View>
  );
}

// Egyetlen választható chip, ugyanúgy, mint a Chips sorban: Material 3 kitnél a Google "filter chip" mintája:
// nem kiválasztva körvonalas, kiválasztva kitöltött (secondaryContainer) pipával, keret nélkül, 8 dp-s lekerekítéssel.
// Egyébként a klasszikus chip. A felugró lapok (pl. szűrő) is ezt használják, hogy ne "lebegjen" a felirat.
export function ChipOption({ label, on, compact, onPress }) {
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
      style={[sharedStyles.chip, compact && sharedStyles.chipSm, on && sharedStyles.chipOn, solid && SOLID_OFF, solid && on && SOLID_ON]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text numberOfLines={1} style={[sharedStyles.chipText, compact && sharedStyles.chipTextSm, on && sharedStyles.chipTextOn]}>{tr(label)}</Text>
      {solid && <LiquidShine r={SH.chip} inset={CHIP_BORDER} />}
    </Btn>
  );
}

const styles = themedStyles(() => ({
  chipRow: { paddingHorizontal: 14, paddingVertical: 10, gap: 8, alignItems: 'center' },
  chipRowSm: { paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
}));