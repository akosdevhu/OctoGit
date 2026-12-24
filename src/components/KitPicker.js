import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from './AppAlert';
import { Btn } from './ui/Btn';
import { GlassCard } from './glass/GlassCard';
import { T2, useLang } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { onColor, themedStyles, useTheme } from '../theme/theme';
import { allKits, COMING_SOON } from '../theme/themes';

// Kitek (kockák) közvetlenül a Beállítások képernyőn. Csak a személyreszabás nyílik lapon (onCustomize).
export function KitPicker({ onCustomize }) {
  useLang();
  const ctx = useTheme();
  const all = allKits();
  // Sorrend: beépített kitek, a hamarosan érkezők, végül a saját kit.
  const kits = [...all.filter((k) => !k.custom), ...COMING_SOON, ...all.filter((k) => k.custom)];
  const customActive = !!ctx.theme.custom;
  const hasSaved = all.some((k) => k.custom);
  // Szerkesztés: ha a saját kit nem az aktív, előbb aktívvá tesszük, hogy a szerkesztő ennek az értékeiből induljon.
  const editCustom = () => {
    if (!customActive) ctx.select('custom');
    onCustomize && onCustomize();
  };
  const askDelete = () =>
    appAlert(T2('Saját kit törlése?', 'Delete your kit?'), T2('A saját kit véglegesen elvész.', 'Your kit will be permanently lost.'), [
      { text: T2('Mégse', 'Cancel'), style: 'cancel' },
      { text: T2('Törlés', 'Delete'), style: 'destructive', onPress: ctx.deleteCustom },
    ]);
  return (
    <View style={sharedStyles.setGroupWrap}>
      <Text style={sharedStyles.setGroupTitle}>{T2('Megjelenés', 'Appearance')}</Text>
      <View style={styles.grid}>
        {kits.map((kit) => {
          if (kit.comingSoon) {
            // Nem választható: sima View (nincs onPress), halványított tartalom és jól látható "hamarosan" felirat.
            return (
              <GlassCard as={View} key={kit.id} style={[styles.tile, styles.tileSoon]} accessibilityState={{ disabled: true }}>
                <View style={styles.tileTop}>
                  <Ionicons name={kit.icon || 'layers-outline'} size={26} color={C.muted} style={{ opacity: 0.6 }} />
                  <View style={styles.soonBadge}>
                    <Ionicons name="time-outline" size={13} color={onColor(C.accent)} />
                    <Text style={styles.soonBadgeText}>{T2('HAMAROSAN', 'COMING SOON')}</Text>
                  </View>
                </View>
                <View>
                  <Text style={[styles.cardName, { opacity: 0.55 }]}>{T2(kit.label, kit.labelEn)}</Text>
                  <Text style={[styles.cardDesc, { opacity: 0.55 }]}>{T2(kit.desc, kit.descEn)}</Text>
                  <Text style={styles.soonNote}>{T2('Nem elérhető', 'Not available')}</Text>
                </View>
              </GlassCard>
            );
          }
          const on = ctx.id === kit.id;
          return (
            <GlassCard as={Btn} key={kit.id} style={[styles.tile, on && styles.tileOn]} activeOpacity={0.7} onPress={() => ctx.select(kit.id)}>
              <View style={styles.tileTop}>
                <Ionicons name={kit.icon || 'layers-outline'} size={26} color={on ? C.accent : C.soft} />
                <View style={styles.tileRight}>
                  {on && <Ionicons name="checkmark-circle" size={22} color={C.accent} />}
                  {kit.custom && (
                    <Btn style={styles.trash} activeOpacity={0.7} onPress={editCustom} hitSlop={8}>
                      <Ionicons name="create-outline" size={20} color={C.soft} />
                    </Btn>
                  )}
                  {kit.custom && (
                    <Btn style={styles.trash} activeOpacity={0.7} onPress={askDelete} hitSlop={8}>
                      <Ionicons name="trash-outline" size={20} color="#da3633" />
                    </Btn>
                  )}
                </View>
              </View>
              <View>
                <Text style={styles.cardName}>{T2(kit.label, kit.labelEn)}</Text>
                <Text style={styles.cardDesc}>{T2(kit.desc, kit.descEn)}</Text>
              </View>
            </GlassCard>
          );
        })}
      </View>
      <GlassCard as={Btn} style={styles.wide} activeOpacity={0.7} onPress={onCustomize}>
        <Ionicons name="construct-outline" size={22} color={C.soft} />
        <View style={{ flex: 1 }}>
          <Text style={styles.cardName}>{customActive ? T2('Saját kit szerkesztése', 'Edit my kit') : T2('Saját kit készítése', 'Create my kit')}</Text>
          <Text style={styles.cardDesc}>
            {T2('Kiindulópont: ', 'Starting from: ')}
            {T2(ctx.theme.label, ctx.theme.labelEn)}
            {!customActive && hasSaved ? T2(' (a mentett saját kit felülíródik)', ' (replaces your saved kit)') : ''}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={C.muted} />
      </GlassCard>
      <Text style={styles.footer}>{T2('Kitek közül választhatsz, vagy összeállíthatod a saját kitedet.', 'Pick a kit, or build your own.')}</Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  tile: { width: '48.5%', aspectRatio: 1, justifyContent: 'space-between', backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 16, padding: 14 },
  tileOn: { borderColor: C.accent },
  tileSoon: { borderStyle: 'dashed', borderColor: C.muted, backgroundColor: C.bg },
  soonBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.accent, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  soonBadgeText: { color: onColor(C.accent), fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  soonNote: { color: C.accent, fontSize: 12.5, fontWeight: '800', marginTop: 4 },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  tileRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trash: { width: 30, height: 30, marginRight: -4, marginTop: -4, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 14, marginTop: 12 },
  cardName: { color: C.text, fontSize: 15, fontWeight: '700' },
  cardDesc: { color: C.muted, fontSize: 12.5, marginTop: 2 },
  footer: { color: C.muted, fontSize: 12.5, paddingHorizontal: 14, paddingTop: 7 },
}));