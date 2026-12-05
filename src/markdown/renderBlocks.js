import React, { useState, useRef, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from '../components/ui/Btn';
import { MD_MAX_LINES, MONO } from '../config/constants';
import { tr } from '../i18n/index';
import { Inline } from './Inline';
import { MdTable } from './MdTable';
import { highlightCode } from './highlight';
import { htmlToMd, mapOutsideFences, splitDetails } from './html';
import { sharedStyles } from '../styles/shared';

function MdDetails({ summary, body, ctx }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.mdDetails}>
      <Btn style={styles.mdSummary} onPress={() => setOpen((o) => !o)}>
        <Ionicons name={open ? 'caret-down' : 'caret-forward'} size={14} color="#f0f6fc" />
        <Text style={styles.mdSummaryText}>{summary || tr('Részletek')}</Text>
      </Btn>
      {open && (
        <View style={{ paddingTop: 8 }}>
          <MiniMd text={body} ctx={ctx} />
        </View>
      )}
    </View>
  );
}

const MD_ALERTS = {
  NOTE: { label: 'Note', icon: 'information-circle-outline', color: '#4493f8', line: '#1f6feb' },
  TIP: { label: 'Tip', icon: 'bulb-outline', color: '#3fb950', line: '#238636' },
  IMPORTANT: { label: 'Important', icon: 'chatbox-ellipses-outline', color: '#ab7df8', line: '#8957e5' },
  WARNING: { label: 'Warning', icon: 'warning-outline', color: '#d29922', line: '#9e6a03' },
  CAUTION: { label: 'Caution', icon: 'stop-circle-outline', color: '#f85149', line: '#da3633' },
};

function renderBlocks(text, ctx, kp, tstyle) {
  const lines = text.replace(/\r/g, '').split('\n').slice(0, MD_MAX_LINES);
  const out = [];
  const stack = [];
  let para = [];
  let indents = [];
  let k = 0;
  let afterList = false;
  const center = () => stack.some(Boolean);
  const endList = () => {
    indents = [];
    if (afterList) {
      out.push(<View key={`${kp}s${k++}`} style={{ height: 14 }} />);
      afterList = false;
    }
  };
  const pushHeading = (txt, lv) => {
    const size = [32, 24, 20, 16, 14, 13.6][lv - 1];
    const slug = mdSlug(txt);
    const reg = (r) => {
      if (!r || !ctx.anchors) return;
      let s = slug;
      let n = 0;
      while (ctx.anchors.has(s) && ctx.anchors.get(s) !== r) s = `${slug}-${++n}`;
      ctx.anchors.set(s, r);
      const al = ctx.slugAlias && ctx.slugAlias.get(slug);
      if (al && !ctx.anchors.has(al)) ctx.anchors.set(al, r);
    };
    out.push(
      <View
        key={`${kp}h${k++}`}
        ref={reg}
        collapsable={false}
        style={[
          styles.mdHWrap,
          kp === 'm0' && out.length === 0 && { marginTop: 0 },
          lv <= 2 && styles.mdHBorder,
          lv <= 2 && { paddingBottom: Math.round(size * 0.3 * 10) / 10 },
        ]}
      >
        <Inline
          text={txt}
          ctx={ctx}
          center={center()}
          textStyle={[styles.mdH, { fontSize: size, lineHeight: Math.round(size * 1.25) }, lv === 6 && { color: '#9198a1' }]}
        />
      </View>
    );
  };
  const flushPara = () => {
    if (!para.length) return;
    let s = '';
    para.forEach((l, idx) => {
      if (idx > 0) s += /( {2,}|\\)$/.test(para[idx - 1]) ? '\n' : ' ';
      s += l.trim();
    });
    out.push(
      <View key={`${kp}p${k++}`} style={styles.mdBlock}>
        <Inline text={s} ctx={ctx} center={center()} textStyle={tstyle} />
      </View>
    );
    para = [];
  };
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    if (raw.startsWith('\u0001')) {
      flushPara();
      const c = raw[1];
      if (c === 'C') stack.push(true);
      else if (c === 'O') stack.push(false);
      else stack.pop();
      i++;
      continue;
    }
    const f = raw.match(/^\s*(```+|~~~+)\s*([\w+#.-]*)/);
    if (f) {
      flushPara();
      endList();
      const code = [];
      const closer = new RegExp('^\\s*' + (f[1][0] === '`' ? '`' : '~') + '{' + f[1].length + ',}\\s*$');
      i++;
      while (i < lines.length && !closer.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      i++;
      out.push(
        <ScrollView
          key={`${kp}c${k++}`}
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.mdCode}
          contentContainerStyle={{ padding: 16 }}
        >
          <Text style={styles.mdCodeText} selectable>{highlightCode(code.join('\n'), f[2])}</Text>
        </ScrollView>
      );
      continue;
    }
    if (!raw.trim()) {
      flushPara();
      i++;
      continue;
    }
    if (para.length && /^\s{0,3}(=+|-{2,})\s*$/.test(raw)) {
      const lv = raw.trim()[0] === '=' ? 1 : 2;
      const txt = para.map((l) => l.trim()).join(' ');
      para = [];
      endList();
      pushHeading(txt, lv);
      i++;
      continue;
    }
    const h = raw.match(/^\s{0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/);
    if (h) {
      flushPara();
      endList();
      pushHeading(h[2], h[1].length);
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(raw)) {
      flushPara();
      endList();
      out.push(<View key={`${kp}r${k++}`} style={styles.mdHr} />);
      i++;
      continue;
    }
    if (/^\s*>/.test(raw)) {
      flushPara();
      endList();
      const q = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        q.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      const am = q.length ? q[0].match(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i) : null;
      const alert = am ? MD_ALERTS[am[1].toUpperCase()] : null;
      if (alert) q[0] = am[2];
      const qk = `${kp}q${k++}`;
      const inner = renderBlocks(q.join('\n'), ctx, qk, alert ? undefined : styles.mdQuoteText);
      const lastCh = inner.length ? String(inner[inner.length - 1].key).charAt(qk.length) : '';
      const trim = inner.length && lastCh !== 'l' && lastCh !== 'r' ? -16 : 0;
      out.push(
        <View key={qk} style={alert ? [styles.mdAlert, { borderColor: alert.line }] : styles.mdQuote}>
          {!!alert && (
            <View style={styles.mdAlertTitle}>
              <Ionicons name={alert.icon} size={16} color={alert.color} />
              <Text style={[styles.mdAlertTitleText, { color: alert.color }]}>{alert.label}</Text>
            </View>
          )}
          <View style={{ marginBottom: trim }}>{inner}</View>
        </View>
      );
      continue;
    }
    if (
      raw.includes('|') &&
      i + 1 < lines.length &&
      lines[i + 1].includes('|') &&
      /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1])
    ) {
      flushPara();
      endList();
      const split = (l) => {
        let s = l.trim();
        if (s.startsWith('|')) s = s.slice(1);
        if (s.endsWith('|')) s = s.slice(0, -1);
        return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      };
      const head = split(raw);
      const aligns = split(lines[i + 1]).map((s) => (/^:-+:$/.test(s) ? 'center' : /^-+:$/.test(s) ? 'right' : 'left'));
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(split(lines[i]));
        i++;
      }
      out.push(<MdTable key={`${kp}t${k++}`} head={head} rows={rows} aligns={aligns} ctx={ctx} />);
      continue;
    }
    const li = raw.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
    if (li) {
      flushPara();
      const n = li[1].replace(/\t/g, '    ').length;
      while (indents.length && indents[indents.length - 1] > n) indents.pop();
      if (!indents.length || indents[indents.length - 1] < n) indents.push(n);
      const level = Math.min(indents.length - 1, 5);
      afterList = true;
      const ordered = /\d/.test(li[2]);
      const num = ordered ? li[2].replace(/[.)]/, '') : null;
      let body = li[3];
      i++;
      while (
        i < lines.length &&
        lines[i].trim() &&
        /^\s{2,}\S/.test(lines[i]) &&
        !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i]) &&
        !/^\s*(```|~~~)/.test(lines[i])
      ) {
        body += ' ' + lines[i].trim();
        i++;
      }
      let task = null;
      const tm = body.match(/^\[( |x|X)\]\s+(.*)$/);
      if (tm) {
        task = tm[1] !== ' ';
        body = tm[2];
      }
      out.push(
        <View key={`${kp}l${k++}`} style={[styles.mdBullet, { paddingLeft: level * 32 }]}>
          <View style={styles.mdMarker}>
            {task !== null ? (
              <Ionicons name={task ? 'checkbox' : 'square-outline'} size={16} color={task ? '#1f6feb' : '#9198a1'} style={{ marginTop: 4 }} />
            ) : (
              <Text style={[sharedStyles.mdP, tstyle]}>{ordered ? `${num}.` : level === 0 ? '•' : level === 1 ? '◦' : '▪'}</Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Inline text={body} ctx={ctx} textStyle={tstyle} />
          </View>
        </View>
      );
      continue;
    }
    if (!para.length) endList();
    para.push(raw);
    i++;
  }
  flushPara();
  return out;
}

export function MiniMd({ text, ctx }) {
  const nodes = useMemo(() => {
    const segs = splitDetails(String(text || ''));
    return segs.map((s, idx) =>
      s.md !== undefined ? (
        <View key={`m${idx}`}>{renderBlocks(mapOutsideFences(s.md, htmlToMd), ctx, `m${idx}`)}</View>
      ) : (
        <MdDetails key={`d${idx}`} summary={s.summary} body={s.body} ctx={ctx} />
      )
    );
  }, [text, ctx]);
  return <View style={styles.mdRoot}>{nodes}</View>;
}

export const mdSlug = (t) =>
  String(t || '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*`~]/g, '')
    .toLowerCase()
    .replace(/[\uD800-\uDFFF\u2000-\u2BFF\uFE0F]/g, '')
    .replace(/[^\w\s\-\u00C0-\uFFFF]/g, '')
    .replace(/\s/g, '-');

export function GhReadme({ text, ctx, scrollRef }) {
  const anchors = useMemo(() => new Map(), [text]);
  const jumpRef = useRef(null);
  jumpRef.current = (raw) => {
    let id = String(raw || '');
    try {
      id = decodeURIComponent(id);
    } catch (e) {}
    id = id.toLowerCase().replace(/^user-content-/, '');
    const target = anchors.get(id);
    const sc = scrollRef && scrollRef.current;
    if (!target || !sc) return;
    try {
      const inner = sc.getInnerViewRef ? sc.getInnerViewRef() : sc.getInnerViewNode && sc.getInnerViewNode();
      if (inner) target.measureLayout(inner, (_x, top) => sc.scrollTo({ y: Math.max(0, top - 8), animated: true }), () => {});
    } catch (e) {}
  };
  const rctx = useMemo(
    () => ({
      ...ctx,
      anchors,
      onLink: (href) => {
        const h = String(href || '').trim();
        if (h.startsWith('#')) jumpRef.current(h.slice(1));
        else ctx.onLink(href);
      },
    }),
    [ctx, anchors]
  );
  return (
    <View collapsable={false} style={styles.ghMd}>
      <MiniMd text={text} ctx={rctx} />
    </View>
  );
}

const styles = StyleSheet.create({
  mdRoot: { width: '100%', overflow: 'hidden' },
  ghMd: { backgroundColor: '#101010', padding: 16 },
  mdMarker: { width: 32, alignItems: 'flex-end', paddingRight: 8 },
  mdAlert: { borderLeftWidth: 4, paddingVertical: 8, paddingLeft: 16, marginBottom: 16 },
  mdAlertTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  mdAlertTitleText: { fontSize: 16, fontWeight: '500' },
  mdH: { color: '#f0f6fc', fontWeight: '600' },
  mdHWrap: { marginTop: 24, marginBottom: 16 },
  mdHBorder: { borderBottomWidth: 1, borderColor: 'rgba(61,68,77,0.7)' },
  mdBlock: { marginBottom: 16 },
  mdQuoteText: { color: '#9198a1' },
  mdBullet: { flexDirection: 'row', marginVertical: 2 },
  mdCode: { backgroundColor: '#151b23', borderRadius: 6, marginBottom: 16 },
  mdCodeText: { color: '#f0f6fc', fontFamily: MONO, fontSize: 13.6, lineHeight: 20 },
  mdQuote: { borderLeftWidth: 4, borderColor: '#3d444d', paddingLeft: 16, marginBottom: 16 },
  mdHr: { height: 4, backgroundColor: '#3d444d', marginVertical: 24 },
  mdDetails: { marginBottom: 16 },
  mdSummary: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 2 },
  mdSummaryText: { color: '#f0f6fc', fontSize: 16, flex: 1 },
});
