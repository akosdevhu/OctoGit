import React, { useState, useRef, useEffect } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from '../ui/Btn';
import { tr } from '../../i18n/index';
import { MiniMd } from '../../markdown/renderBlocks';
import { sharedStyles } from '../../styles/shared';
import { C, SQ } from '../../theme/colors';
import { ic } from '../../theme/icons';
import { themedStyles } from '../../theme/theme';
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

export function HistoryBtns({ h }) {
  if (!h) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Btn
        style={[sharedStyles.roundBtn, !h.canUndo && { opacity: 0.35 }]}
        onPress={h.canUndo ? h.undo : undefined}
        accessibilityLabel={tr('Visszavonás')}
      >
        <Ionicons name="arrow-undo-outline" size={19} color={ic('arrow-undo-outline')} />
      </Btn>
      <Btn
        style={[sharedStyles.roundBtn, !h.canRevert && { opacity: 0.35 }]}
        onPress={h.canRevert ? h.revertAll : undefined}
        accessibilityLabel={tr('Módosítások visszavonása')}
      >
        <Ionicons name="refresh-outline" size={19} color={ic('refresh-outline')} />
      </Btn>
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
    const a = Math.min(sel.start, text.length);
    const b = Math.min(sel.end, text.length);
    const before = text.slice(0, a);
    const after = text.slice(b);
    const ins = (before && !before.endsWith('\n') ? '\n' : '') + snip + (after && !after.startsWith('\n') ? '\n' : '');
    const pos = before.length + ins.length;
    hist.mark();
    setText(before + ins + after);
    setSel({ start: pos, end: pos });
    setForceSel({ start: pos, end: pos });
    setTimeout(() => alive.current && setForceSel(null), 200);
  };
  return { text, setText, sel, setSel, forceSel, fmt, insert, ref, hist };
}

export function MdEditor({ ed, placeholder, minHeight, ctx, autoFocus }) {
  const [mode, setMode] = useState('write');
  const mh = minHeight || 140;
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
          <MdToolbar onFmt={ed.fmt} />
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
      return wrap('**', '**', tr('félkövér'));
    case 'i':
      return wrap('_', '_', tr('dőlt'));
    case 's':
      return wrap('~~', '~~', tr('szöveg'));
    case 'code':
      return text.slice(a, b).includes('\n') ? wrap('```\n', '\n```', tr('kód')) : wrap('`', '`', tr('kód'));
    case 'link': {
      const label = text.slice(a, b) || tr('szöveg');
      const st = a + 1 + label.length + 2;
      return { text: `${text.slice(0, a)}[${label}](url)${text.slice(b)}`, start: st, end: st + 3 };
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

export function MdToolbar({ onFmt }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      style={styles.mdToolbar}
      contentContainerStyle={{ gap: 6, paddingRight: 6 }}
    >
      {MD_TOOLS.map((b) => (
        <Btn key={b.k} style={styles.mdTool} onPress={() => onFmt(b.k)}>
          {b.icon ? (
            <Ionicons name={b.icon} size={18} color={ic(b.icon)} />
          ) : (
            <Text style={[styles.mdToolText, b.st]}>{b.t}</Text>
          )}
        </Btn>
      ))}
    </ScrollView>
  );
}

const styles = themedStyles(() => ({
  mdToolbar: { marginTop: 8, flexGrow: 0 },
  mdTool: { minWidth: 38, height: 36, paddingHorizontal: 8, borderRadius: SQ, backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center' },
  mdToolText: { color: C.text, fontSize: 15 },
}));