import React from 'react';
import { View, Text, TextInput, StyleSheet, StatusBar, Platform, useWindowDimensions } from 'react-native';
import { PageModal } from './PageModal';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { Chips } from './ui/Chips';
import { appAlert } from './AppAlert';
import { T2, useLang } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C, SH } from '../theme/colors';
import { ic } from '../theme/icons';
import { depthKey, themedStyles, useTheme } from '../theme/theme';
import { buildKit, THEMES } from '../theme/themes';
import { Wallpaper } from './Wallpaper';
import { useWallpaper } from '../storage/wallpaper';
import { GlassCard } from './glass/GlassCard';
import { PullScroll } from './PullScroll';
import { GROUPS, KIT_NAMES, PARTS, kitDesc } from './appearance/kitInfo';
import { LivePreview } from './appearance/LivePreview';
import { InKit } from './appearance/KitScope';
import { Sample } from './appearance/Samples';
import { applyFluidFlag, FLUID_ON } from '../theme/motion';

const kitLook = (kitId) => (THEMES.find((t) => t.id === kitId) || THEMES[0]).look;

// Egy elem alapbeállításai egy kit mintájára (mélység, mozgás ...).
const defaultsFor = (part, kitId) => {
  const l = kitLook(kitId);
  const out = {};
  if (part.depth) out[depthKey(part.id)] = l[depthKey(part.id)];
  (part.toggles || []).forEach((key) => (out[key] = l[key]));
  return out;
};

const snapshot = (name, parts) => JSON.stringify([name.trim(), PARTS.map((p) => parts[p.id])]);

// Saját kit oldal (teljes képernyős): fent kipróbálható előnézet az app valódi komponenseiből, alatta az elemek négy csoportban; minden elemnél
// a választható kitek. A szerkesztő maga az aktív kit stílusában marad.
export function AppearanceSheet({ visible, onClose }) {
  useLang();
  const ctx = useTheme();
  const { height } = useWindowDimensions();
  const [group, setGroup] = React.useState(GROUPS[0].key);
  const [draft, setDraft] = React.useState({});
  const [parts, setParts] = React.useState({});
  const [name, setName] = React.useState('');
  const initial = React.useRef(null);
  const scroll = React.useRef(null);
  const [surface, setSurface] = React.useState('card');
  // Megnyitáskor a kiindulópont a jelenleg aktív kit (a saját kitnél elemenként a saját forrásai).
  React.useEffect(() => {
    if (visible) {
      const t = ctx.theme;
      const p = {};
      PARTS.forEach((x) => (p[x.id] = (t.parts && t.parts[x.id]) || t.id));
      const n = (ctx.custom && ctx.custom.name) || '';
      initial.current = { parts: p, draft: { ...t.look }, name: n };
      setDraft({ ...t.look });
      setParts(p);
      setName(n);
      setGroup(GROUPS[0].key);
      setSurface('card');
    }
  }, [visible]);

  const ready = !!parts.colors && !!initial.current;
  const dirty = ready && snapshot(name, parts) !== snapshot(initial.current.name, initial.current.parts);
  // A rugózás globális kapcsoló: amíg a szerkesztő nyitva van, a piszkozatot követi.
  React.useEffect(() => {
    if (!visible || !ready) return undefined;
    const before = FLUID_ON;
    applyFluidFlag(!!draft.fluid);
    return () => applyFluidFlag(before);
  }, [visible, ready, draft.fluid]);
  // Egy kit a piszkozatból; over: egy elem más kitből (a választó kockáihoz).
  const kitWith = (part, kitId) => {
    const p = part ? { ...parts, [part.id]: kitId } : parts;
    const look = part ? { ...draft, ...defaultsFor(part, kitId) } : draft;
    return buildKit({ base: p.colors, look, parts: p, name: '' });
  };
  // Alacsony kijelzőn az előnézet együtt görög a tartalommal, hogy maradjon hely a választáshoz.
  const pinned = height >= 760;

  const setPartKit = (part, kitId) => {
    setParts((p) => ({ ...p, [part.id]: kitId }));
    setDraft((d) => ({ ...d, ...defaultsFor(part, kitId) }));
    if (part.id === 'card' || part.id === 'sheet' || part.id === 'dialog') setSurface(part.id);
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
  const reset = () => {
    setParts(initial.current.parts);
    setDraft(initial.current.draft);
    setName(initial.current.name);
  };
  const changeGroup = (key) => {
    setGroup(key);
    scroll.current && scroll.current.scrollTo && scroll.current.scrollTo({ y: 0, animated: false });
  };
  const save = (close) => {
    ctx.saveCustom(draft, name.trim(), parts);
    close();
  };
  const back = (close) => {
    if (!dirty) return close();
    appAlert(T2('Elveted a módosításokat?', 'Discard changes?'), T2('A saját kit változásai nem lettek elmentve.', 'Your changes to the kit are not saved.'), [
      { text: T2('Szerkesztés folytatása', 'Keep editing'), style: 'cancel' },
      { text: T2('Elvetés', 'Discard'), style: 'destructive', onPress: () => close() },
    ]);
  };

  const hasWallpaper = !!useWallpaper().uri;
  const current = GROUPS.find((g) => g.key === group) || GROUPS[0];
  const preview = ready && (
    <View style={styles.previewWrap}>
      <InKit kit={kitWith()}>
        {/* A kulcs miatt váltáskor a memoizált elemek is újraépülnek. */}
        <LivePreview key={group + PARTS.map((p) => parts[p.id]).join()} group={group} surface={surface} onSurface={setSurface} />
      </InKit>
    </View>
  );

  return (
    <PageModal visible={visible} onClose={onClose} onBack={back}>
      {(close) => (
      <View style={sharedStyles.setScreen}>
        <Wallpaper />
        <View style={[sharedStyles.setTop, { paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 52 }]}>
          <View style={sharedStyles.setTopBtn}>
            <Btn style={sharedStyles.roundBtn} onPress={() => back(close)}>
              <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
            </Btn>
          </View>
          <Text style={sharedStyles.setTopTitle}>{T2('Saját kit', 'My kit')}</Text>
          <View style={[sharedStyles.setTopBtn, { alignItems: 'flex-end' }]}>
            {dirty && (
              <Btn style={sharedStyles.roundBtn} onPress={reset} accessibilityLabel={T2('Módosítások visszavonása', 'Undo changes')}>
                <Ionicons name="refresh" size={19} color={C.soft} />
              </Btn>
            )}
          </View>
        </View>
        {pinned && preview}
        <Chips options={GROUPS.map((g) => ({ key: g.key, label: T2(g.label[0], g.label[1]) }))} value={group} onChange={changeGroup} compact fit center />
        <PullScroll ref={scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {!pinned && <View style={{ marginHorizontal: -18 }}>{preview}</View>}
          {group === GROUPS[0].key && (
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
              <Text style={sharedStyles.filterLabel}>{T2('Kiindulás: minden elem egy kitből', 'Start from: everything from one kit')}</Text>
              <View style={styles.allRow}>
                {THEMES.map((k) => {
                  const on = PARTS.every((p) => parts[p.id] === k.id);
                  return (
                    <Btn key={k.id} style={[styles.allChip, on && styles.allChipOn]} activeOpacity={0.7} onPress={() => applyAll(k.id)}>
                      <Text style={[styles.allChipText, on && { color: C.text }]} numberOfLines={1} adjustsFontSizeToFit>{KIT_NAMES[k.id]}</Text>
                    </Btn>
                  );
                })}
              </View>
            </>
          )}

          {ready && current.parts.map((part) => (
            <View key={part.id}>
              <Text style={styles.partName}>{T2(part.name[0], part.name[1])}</Text>
              <Text style={styles.partDesc}>{T2(part.desc[0], part.desc[1])}</Text>
              <View style={styles.grid}>
                {THEMES.map((k) => {
                  const on = parts[part.id] === k.id;
                  const kit = kitWith(part, k.id);
                  return (
                    <GlassCard as={Btn} key={k.id} noShine={on} style={[styles.opt, on && styles.optOn]} activeOpacity={0.7} onPress={() => setPartKit(part, k.id)} accessibilityState={{ selected: on }}>
                      <InKit kit={kit}>
                        <Sample key={PARTS.map((p) => kit.parts[p.id]).join()} part={part.id} />
                      </InKit>
                      <View style={styles.optFoot}>
                        <Text style={styles.optName} numberOfLines={1}>{KIT_NAMES[k.id]}</Text>
                        <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={on ? C.accent : C.muted} />
                      </View>
                    </GlassCard>
                  );
                })}
              </View>
              {!!parts[part.id] && <Text style={styles.partDesc}>{T2(...kitDesc(part.id, parts[part.id]))}</Text>}
            </View>
          ))}
        </PullScroll>
        <View style={[styles.footer, hasWallpaper && { backgroundColor: 'transparent' }]}>
          <Btn style={[sharedStyles.primaryBtn, { marginTop: 0 }]} onPress={() => save(close)}>
            <Text style={sharedStyles.primaryBtnText}>{T2('Mentés és használat', 'Save and use')}</Text>
          </Btn>
        </View>
      </View>
      )}
    </PageModal>
  );
}

const styles = themedStyles(() => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginBottom: 6 },
  opt: { width: '48.5%', backgroundColor: C.card, borderWidth: 1.5, borderColor: C.gray, borderRadius: SH.card, padding: 6 },
  optOn: { borderColor: C.accent },
  optFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, paddingTop: 6 },
  optName: { color: C.text, fontSize: 12.5, fontWeight: '700', flexShrink: 1 },
  previewWrap: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.grayHi, marginBottom: 4 },
  body: { paddingHorizontal: 18, paddingBottom: 32 },
  footer: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 30 : 20, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.grayHi, backgroundColor: C.bg },
  nameInput: { color: C.text, fontSize: 15, backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: SH.field, paddingHorizontal: 14, paddingVertical: 11 },
  allRow: { flexDirection: 'row', gap: 6 },
  allChip: { flex: 1, height: 38, borderRadius: 19, backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  allChipOn: { backgroundColor: C.btnHi },
  allChipText: { color: C.soft, fontSize: 12.5, fontWeight: '700' },
  partName: { color: C.text, fontSize: 16, fontWeight: '700', marginTop: 20 },
  partDesc: { color: C.muted, fontSize: 12.5, lineHeight: 17, marginTop: 2, marginBottom: 8 },
}));
