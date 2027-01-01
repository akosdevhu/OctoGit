import React, { useState, useRef, useEffect, useContext, useMemo } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from '../ui/Btn';
import { tr } from '../../i18n/index';
import { MiniMd } from '../../markdown/renderBlocks';
import { sharedStyles } from '../../styles/shared';
import { C, SQ } from '../../theme/colors';
import { ic } from '../../theme/icons';
import { partKit, themedStyles } from '../../theme/theme';
import { LiquidFill, useLiveGlass } from '../glass/LiquidFill';
import { GlassPill, PillSourceContext } from '../glass/GlassPill';
import { LiquidShine, PANEL_GLASS } from '../glass/LiquidShine';
import { ListInput } from './ListInput';

export function useTextHistory(text, setText) {
  const s = useRef(null);
  if (!s.current) s.current = { past: [], last: text, base: text, skip: false, t: 0 };
  const [, bump] = useState(0);
  useEffect(() => {
    const h = s.current;
    if (text === h.last) return;
    if (h.skip) {
      h.skip = false;
      h.last = text;
      bump((n) => n + 1);
      return;
    }
    const now = Date.now();
    if (!h.past.length || now - h.t > 700) {
      h.past.push(h.last);
      if (h.past.length > 300) h.past.shift();
    }
    h.last = text;
    h.t = now;
    bump((n) => n + 1);
  }, [text]);
  const h = s.current;
  return {
    canUndo: h.past.length > 0 && h.past[h.past.length - 1] !== undefined,
    canRevert: text !== h.base,
    mark: () => {
      s.current.t = 0;
    },
    reset: (v) => {
      Object.assign(s.current, { past: [], last: v, base: v, skip: false, t: 0 });
      bump((n) => n + 1);
    },
    undo: () => {
      const c = s.current;
      let prev;
      while (c.past.length) {
        prev = c.past.pop();
        if (prev !== c.last) break;
        prev = undefined;
      }
      if (prev === undefined) {
        bump((n) => n + 1);
        return;
      }
      c.skip = true;
      c.t = 0;
      setText(prev);
      bump((n) => n + 1);
    },
    revertAll: () => {
      const c = s.current;
      if (c.last === c.base) return;
      if (c.past[c.past.length - 1] !== c.last) c.past.push(c.last);
      c.skip = true;
      c.t = 0;
      setText(c.base);
      bump((n) => n + 1);
    },
  };
}

export function HistoryBtns({ h, Button = Btn }) {
  if (!h) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Button
        style={[sharedStyles.roundBtn, !h.canUndo && { opacity: 0.35 }]}
        onPress={h.canUndo ? h.undo : undefined}
        accessibilityLabel={tr('Visszavonás')}
      >
        <Ionicons name="arrow-undo-outline" size={19} color={ic('arrow-undo-outline')} />
      </Button>
      <Button
        style={[sharedStyles.roundBtn, !h.canRevert && { opacity: 0.35 }]}
        onPress={h.canRevert ? h.revertAll : undefined}
        accessibilityLabel={tr('Módosítások visszavonása')}
      >
        <Ionicons name="refresh-outline" size={19} color={ic('refresh-outline')} />
      </Button>
    </View>
  );
}

export function useMdEditor(initial) {
  const [text, setText] = useState(initial || '');
  const [sel, setSel] = useState({ start: 0, end: 0 });
  const [forceSel, setForceSel] = useState(null);
  const ref = useRef(null);
  const alive = useRef(true);
  const hist = useTextHistory(text, setText);
  // A legfrissebb szöveg és kurzor: feltöltés után a beszúrás nem írhatja felül a közben gépelteket.
  const live = useRef(null);
  live.current = { text, sel };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const fmt = (k) => {
    hist.mark();
    const r = applyMdFormat(text, sel, k);
    setText(r.text);
    setSel({ start: r.start, end: r.end });
    setForceSel({ start: r.start, end: r.end });
    setTimeout(() => alive.current && setForceSel(null), 200);
    if (ref.current && ref.current.focus) ref.current.focus();
  };
  // Szöveg beszúrása a kurzorhoz (pl. feltöltött kép vagy fájl hivatkozása).
  const insert = (snip) => {
    const cur = live.current;
    let a = Math.min(cur.sel.start, cur.text.length);
    let b = Math.min(cur.sel.end, cur.text.length);
    // Ha a kurzor még az elején áll (nem kattintottak a szövegbe), a hivatkozás a végére kerül.
    if (!a && !b) a = b = cur.text.length;
    const before = cur.text.slice(0, a);
    const after = cur.text.slice(b);
    const ins = (before && !before.endsWith('\n') ? '\n' : '') + snip + (after && !after.startsWith('\n') ? '\n' : '');
    const pos = before.length + ins.length;
    hist.mark();
    live.current = { text: before + ins + after, sel: { start: pos, end: pos } };
    setText(before + ins + after);
    setSel({ start: pos, end: pos });
    setForceSel({ start: pos, end: pos });
    setTimeout(() => alive.current && setForceSel(null), 200);
  };
  return { text, setText, sel, setSel, forceSel, fmt, insert, ref, hist };
}

// A görgethető területen kívüli, rögzített eszköztár: a MdDockBar a görgetett rész fölé kerül,
// a benne lévő MdEditor pedig oda küldi a gombjait, így görgetéskor sem tűnnek el.
const DockApi = React.createContext(null);
const DockOn = React.createContext(false);

export function MdDockProvider({ children }) {
  const fmt = useRef(null);
  const [on, setOn] = useState(false);
  const api = useMemo(() => ({ fmt, setOn }), []);
  return (
    <DockApi.Provider value={api}>
      <DockOn.Provider value={on}>{children}</DockOn.Provider>
    </DockApi.Provider>
  );
}

export function MdDock({ onFmt, inset = 16, source }) {
  return (
    <View style={{ paddingHorizontal: inset, paddingBottom: 8 }}>
      <MdToolbar onFmt={onFmt} source={source} />
    </View>
  );
}

// Látszik-e épp a rögzített eszköztár (a lebegő fejlécű oldal ennyivel tolja lejjebb a tartalmat).
export const useMdDockOn = () => useContext(DockOn);

export function MdDockBar({ inset, source }) {
  const api = useContext(DockApi);
  const on = useContext(DockOn);
  if (!api || !on) return null;
  return <MdDock inset={inset} source={source} onFmt={(k) => api.fmt.current && api.fmt.current(k)} />;
}

export function MdEditor({ ed, placeholder, minHeight, ctx, autoFocus }) {
  const [mode, setMode] = useState('write');
  const mh = minHeight || 140;
  const dock = useContext(DockApi);
  if (dock) dock.fmt.current = ed.fmt;
  useEffect(() => {
    if (!dock || mode !== 'write') return undefined;
    dock.setOn(true);
    return () => dock.setOn(false);
  }, [dock, mode]);
  return (
    <View>
      <View style={sharedStyles.mdTabRow}>
        <Btn style={[sharedStyles.seg, mode === 'write' && sharedStyles.segOn]} onPress={() => setMode('write')}>
          <Text style={sharedStyles.segText}>{tr('Írás')}</Text>
        </Btn>
        <Btn
          style={[sharedStyles.seg, mode === 'preview' && sharedStyles.segOn]}
          onPress={() => {
            ed.setSel({ start: ed.text.length, end: ed.text.length });
            setMode('preview');
          }}
        >
          <Text style={sharedStyles.segText}>{tr('Előnézet')}</Text>
        </Btn>
      </View>
      {mode === 'write' ? (
        <View>
          {!dock && <MdToolbar onFmt={ed.fmt} />}
          <ListInput
            ref={ed.ref}
            style={[sharedStyles.editInput, { minHeight: mh, marginTop: 6 }]}
            value={ed.text}
            onChangeText={ed.setText}
            selection={ed.forceSel || undefined}
            onSelectionChange={(e) => ed.setSel(e.nativeEvent.selection)}
            placeholder={placeholder ? tr(placeholder) : undefined}
            placeholderTextColor={C.dim}
            multiline
            scrollEnabled={false}
            textAlignVertical="top"
            autoFocus={!!autoFocus}
          />
        </View>
      ) : (
        <View style={[sharedStyles.relNotes, { minHeight: mh, marginTop: 6 }]}>
          {ed.text.trim() ? <MiniMd text={ed.text} ctx={ctx} /> : <Text style={sharedStyles.repoNote}>{tr('Nincs mit előnézni.')}</Text>}
        </View>
      )}
    </View>
  );
}

const MD_STRIP = /^(\s*)(?:[-*+] \[[ xX]\] |[-*+] |\d+\. )/;

// Sor eleji jelek (idézet, lista, feladat, címsor): a formázás ezek UTÁN kezdődik.
const LINE_PREFIX = /^[ \t]*(?:>[ \t]*)*(?:(?:[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?)?(?:#{1,6}[ \t]+)?/;
const WORD_CHAR = /[^\s.,;:!?()[\]{}"'„”“`*~_<>#|/\\-]/;

const INLINE_MARKS = {
  b: { mark: '**', alt: '__', inner: /(\*\*|__)(?=\S)(.*?\S)\1/g },
  i: { mark: '_', alt: '*', inner: /(?<![*\w])([*_])(?![*\s])(.*?[^\s*])\1(?![*\w])/g },
  s: { mark: '~~', inner: /(~~)(?=\S)(.*?\S)~~/g },
  code: { mark: '`' },
};

// Hány egyforma jel áll egymás mellett az i. helytől a megadott irányba.
const runAt = (str, i, step, ch) => {
  let n = 0;
  while (str[i + n * step] === ch) n += 1;
  return n;
};

// Milyen jel veszi körül a [from, to) részt kívülről? null, ha nincs ilyen formázás.
const markAround = (str, from, to, { mark, alt }) => {
  for (const m of [mark, alt]) {
    if (!m) continue;
    const n = Math.min(runAt(str, from - 1, -1, m[0]), runAt(str, to, 1, m[0]));
    // Egy csillag (dőlt) csak páratlan sorozatban van jelen: a „**” még csak félkövér.
    if (m.length === 1 ? n % 2 === 1 : n >= 2) return m;
  }
  return null;
};

// Félkövér / dőlt / áthúzott / kód. A markdown csak akkor formáz, ha a jelek közvetlenül a szöveghez
// tapadnak és egy soron belül zárulnak, ezért soronként dolgozunk, a szóközöket kívül hagyva.
function toggleInline(text, a, b, spec, placeholder) {
  const { mark, inner } = spec;
  // Kijelölés nélkül: a kurzornál lévő szót formázzuk.
  if (a === b) {
    while (a > 0 && WORD_CHAR.test(text[a - 1])) a -= 1;
    while (b < text.length && WORD_CHAR.test(text[b])) b += 1;
  }
  // A „_” szó belsejében nem formáz (mint a GitHubon), ezért a teljes szóra terjesztjük ki.
  if (mark === '_') {
    while (a > 0 && WORD_CHAR.test(text[a - 1]) && WORD_CHAR.test(text[a] || '')) a -= 1;
    while (b < text.length && WORD_CHAR.test(text[b]) && WORD_CHAR.test(text[b - 1] || '')) b += 1;
  }
  const parts = [];
  let pos = a;
  text.slice(a, b).split('\n').forEach((line) => {
    let from = pos;
    let to = pos + line.length;
    pos = to + 1;
    const lineStart = text.lastIndexOf('\n', from - 1) + 1;
    const prefix = text.slice(lineStart).split('\n')[0].match(LINE_PREFIX)[0].length;
    from = Math.max(from, lineStart + prefix);
    while (from < to && /\s/.test(text[from])) from += 1;
    while (to > from && /\s/.test(text[to - 1])) to -= 1;
    if (from >= to) return;
    // A kijelölésbe beleeső jelek nem számítanak a szöveghez.
    for (const m of [spec.mark, spec.alt]) {
      if (!m) continue;
      const n = Math.min(runAt(text.slice(0, to), from, 1, m[0]), runAt(text.slice(from), to - from - 1, -1, m[0]));
      if ((m.length === 1 ? n % 2 === 1 : n >= 2) && to - from > 2 * m.length) {
        from += m.length;
        to -= m.length;
        break;
      }
    }
    parts.push({ from, to, around: markAround(text, from, to, spec) });
  });

  if (!parts.length) {
    const out = text.slice(0, a) + mark + placeholder + mark + text.slice(b);
    return { text: out, start: a + mark.length, end: a + mark.length + placeholder.length };
  }

  const remove = parts.every((p) => p.around);
  let out = '';
  let last = 0;
  let first = null;
  let end = 0;
  let outer = null; // az első jel helye a kimenetben
  parts.forEach((p) => {
    let core = text.slice(p.from, p.to);
    if (outer === null) outer = out.length + p.from - (p.around ? p.around.length : 0) - last;
    if (remove) {
      out += text.slice(last, p.from - p.around.length) + core;
      last = p.to + p.around.length;
    } else if (p.around) {
      out += text.slice(last, p.to);
      last = p.to;
    } else {
      if (inner) core = core.replace(inner, '$2');
      out += text.slice(last, p.from) + mark + core + mark;
      last = p.to;
    }
    end = out.length - (!remove && !p.around ? mark.length : 0);
    if (first === null) first = end - core.length;
  });
  // Több sornál a kijelölés a szélső jeleket is tartalmazza, így a gomb újabb megnyomása minden sorról leveszi őket.
  if (!remove && parts.length > 1) return { text: out + text.slice(last), start: outer, end: out.length };
  return { text: out + text.slice(last), start: first, end };
}

export function applyMdFormat(text, sel, kind) {
  const len = text.length;
  const clamp = (n) => Math.max(0, Math.min(len, n || 0));
  const a = Math.min(clamp(sel.start), clamp(sel.end));
  const b = Math.max(clamp(sel.start), clamp(sel.end));
  const wrap = (pre, post, ph) => {
    const mid = text.slice(a, b);
    if (mid && text.slice(a - pre.length, a) === pre && text.slice(b, b + post.length) === post) {
      return {
        text: text.slice(0, a - pre.length) + mid + text.slice(b + post.length),
        start: a - pre.length,
        end: b - pre.length,
      };
    }
    const inner = mid || ph;
    return {
      text: text.slice(0, a) + pre + inner + post + text.slice(b),
      start: a + pre.length,
      end: a + pre.length + inner.length,
    };
  };
  const lines = (re, mk) => {
    const ls = text.lastIndexOf('\n', a - 1) + 1;
    const bb = b > a && text[b - 1] === '\n' ? b - 1 : b;
    let le = text.indexOf('\n', bb);
    if (le < 0) le = text.length;
    const block = text.slice(ls, le).split('\n');
    const all = block.every((l) => re.test(l));
    const out = block.map((l, i) => (all ? l.replace(re, '') : mk(l.replace(MD_STRIP, '$1').replace(/^#{1,6} /, ''), i))).join('\n');
    const end = ls + out.length;
    return { text: text.slice(0, ls) + out + text.slice(le), start: a === b ? end : ls, end };
  };
  switch (kind) {
    case 'h':
      return lines(/^#{1,6} /, (l) => `### ${l}`);
    case 'b':
      return toggleInline(text, a, b, INLINE_MARKS.b, tr('félkövér'));
    case 'i':
      return toggleInline(text, a, b, INLINE_MARKS.i, tr('dőlt'));
    case 's':
      return toggleInline(text, a, b, INLINE_MARKS.s, tr('szöveg'));
    case 'code': {
      if (!text.slice(a, b).trim().includes('\n')) return toggleInline(text, a, b, INLINE_MARKS.code, tr('kód'));
      // A kódblokk jelei csak külön sorban működnek.
      const pre = a > 0 && text[a - 1] !== '\n' ? '\n```\n' : '```\n';
      const post = b < len && text[b] !== '\n' && text[b - 1] !== '\n' ? '\n```\n' : '\n```';
      return wrap(pre, post, tr('kód'));
    }
    case 'link': {
      // A szélső szóközök és sortörések a linken kívül maradnak.
      const raw = text.slice(a, b);
      const from = raw.trim() ? a + raw.length - raw.trimStart().length : a;
      const to = raw.trim() ? b - (raw.length - raw.trimEnd().length) : b;
      const label = text.slice(from, to).replace(/\s*\n\s*/g, ' ') || tr('szöveg');
      const st = from + 1 + label.length + 2;
      return { text: `${text.slice(0, from)}[${label}](url)${text.slice(to)}`, start: st, end: st + 3 };
    }
    case 'q':
      return lines(/^> /, (l) => `> ${l}`);
    case 'ul':
      return lines(/^- (?!\[[ xX]\] )/, (l) => `- ${l}`);
    case 'ol':
      return lines(/^\d+\. /, (l, i) => `${i + 1}. ${l}`);
    case 'task':
      return lines(/^- \[[ xX]\] /, (l) => `- [ ] ${l}`);
    default:
      return { text, start: a, end: b };
  }
}

const MD_TOOLS = [
  { k: 'h', t: 'H', st: { fontWeight: '800' } },
  { k: 'b', t: 'B', st: { fontWeight: '900' } },
  { k: 'i', t: 'I', st: { fontWeight: '700', paddingHorizontal: 4, includeFontPadding: false, transform: [{ skewX: '-12deg' }] } },
  { k: 's', t: 'S', st: { textDecorationLine: 'line-through', fontWeight: '700' } },
  { k: 'q', t: '\u201C', st: { fontSize: 20, fontWeight: '800', marginTop: 4 } },
  { k: 'code', icon: 'code-slash-outline' },
  { k: 'link', icon: 'link-outline' },
  { k: 'ul', icon: 'list-outline' },
  { k: 'ol', t: '1.', st: { fontWeight: '800' } },
  { k: 'task', icon: 'checkbox-outline' },
];

// source: csak akkor add meg, ha a sáv a megnevezett háttérforráson KÍVÜL, a tartalom fölött lebeg.
export function MdToolbar({ onFmt, source }) {
  // Liquid Glassnál a gombok egy közös üvegkapszulában ülnek, és mindegyiknek van saját kis kapszulája is.
  const liquid = partKit('btn') === 'liquidglass';
  const live = useLiveGlass(liquid, false);
  const bar = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      style={liquid ? styles.mdCapsuleScroll : styles.mdToolbar}
      contentContainerStyle={liquid ? styles.mdCapsuleContent : { gap: 6, paddingRight: 6 }}
    >
      {MD_TOOLS.map((b) => (
        <Btn key={b.k} noGlass={liquid} style={[styles.mdTool, liquid && styles.mdToolPill]} onPress={() => onFmt(b.k)}>
          {b.icon ? (
            <Ionicons name={b.icon} size={18} color={ic(b.icon)} />
          ) : (
            <Text style={[styles.mdToolText, b.st]}>{b.t}</Text>
          )}
          {liquid && <LiquidShine r={TOOL_H / 2} />}
        </Btn>
      ))}
    </ScrollView>
  );
  if (!liquid) return bar;
  return (
    <View style={[styles.mdCapsule, (source ? PANEL_GLASS : live) && styles.mdCapsuleLive, source && !PANEL_GLASS && styles.mdCapsuleSolid]}>
      {/* Lebegve a fejlécgombok üvege (a mögé görgő tartalmat mossa el), egyébként a többi gombé. */}
      {source ? (
        <PillSourceContext.Provider value={source}>
          <GlassPill r={CAPSULE_R} />
        </PillSourceContext.Provider>
      ) : (
        <LiquidFill r={CAPSULE_R} live={live} />
      )}
      {bar}
    </View>
  );
}

const CAPSULE_R = 22;
const TOOL_H = 36;

const styles = themedStyles(() => ({
  mdToolbar: { marginTop: 8, flexGrow: 0 },
  mdTool: { minWidth: 38, height: 36, paddingHorizontal: 8, borderRadius: SQ, backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center' },
  mdToolText: { color: C.text, fontSize: 15 },
  mdCapsule: { marginTop: 8, height: 2 * CAPSULE_R, borderRadius: CAPSULE_R, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.07)' },
  mdCapsuleLive: { backgroundColor: 'transparent' },
  // Lebegve, elmosás nélkül (régebbi telefon): sötét, hogy a mögötte görgő szöveg ne zavarja a gombokat.
  mdCapsuleSolid: { backgroundColor: 'rgba(44,44,46,0.92)' },
  mdCapsuleScroll: { flexGrow: 0, zIndex: 2, elevation: 4 },
  mdCapsuleContent: { gap: 5, padding: 4 },
  mdToolPill: { minWidth: 40, backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: 0, borderRadius: TOOL_H / 2 },
}));