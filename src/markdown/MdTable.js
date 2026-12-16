import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Inline } from './Inline';
import { sharedStyles } from '../styles/shared';
import { themedStyles } from '../theme/theme';
import { C } from '../theme/colors';

const mdPlainCell = (s) =>
  String(s || '')
    .replace(/!\[[^\]]*\]\([^)]*\)|<img[^>]*>/g, 'WWWWWWW')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*`_~]/g, '');

export function MdTable({ head, rows, aligns, ctx }) {
  const hasHead = head.some((h) => String(h || '').trim());
  const all = useMemo(() => (hasHead ? [head, ...rows] : rows), [head, rows, hasHead]);
  const cols = head.length;
  const [avail, setAvail] = useState(0);
  const [nat, setNat] = useState(null);
  const [late, setLate] = useState(false);

  const probes = useMemo(() => {
    const l = [];
    for (let c = 0; c < cols; c++) {
      const idx = all
        .map((r, ri) => [ri, mdPlainCell(r[c]).length])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map((x) => x[0]);
      if (!idx.includes(0)) idx.push(0);
      idx.forEach((ri) => l.push({ c, ri, t: mdPlainCell(all[ri][c]) }));
    }
    return l;
  }, [all, cols]);
  const got = useMemo(() => ({}), [probes]);
  const onProbe = (i, c, w) => {
    got[i] = [c, w];
    if (Object.keys(got).length === probes.length) {
      const m = new Array(cols).fill(0);
      Object.keys(got).forEach((key) => {
        m[got[key][0]] = Math.max(m[got[key][0]], got[key][1]);
      });
      setNat({ probes, m });
    }
  };
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 300);
    return () => clearTimeout(t);
  }, []);

  const est = [];
  for (let c = 0; c < cols; c++) {
    const longest = Math.max(...all.map((r) => mdPlainCell(r[c]).length));
    est.push(Math.min(320, Math.max(64, longest * 8.6 + 28)));
  }
  const measured = !!nat && nat.probes === probes;
  const natW = measured ? nat.m.map((w) => Math.max(40, Math.ceil(w) + 28)) : est;
  const total = natW.reduce((a, b) => a + b, 0);
  const room = avail ? avail - 2 : 0;
  let widths = natW;
  if (room && total > room) {
    const minW = natW.map((w) => Math.min(w, 110));
    const slack = natW.reduce((s, w, i) => s + w - minW[i], 0);
    const kk = slack > 0 ? Math.min(1, (total - room) / slack) : 0;
    widths = natW.map((w, i) => Math.round(w - (w - minW[i]) * kk));
  }
  const tableW = widths.reduce((a, b) => a + b, 0) + 2;

  return (
    <View style={{ marginBottom: 16 }} onLayout={(e) => setAvail(Math.round(e.nativeEvent.layout.width))}>
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        style={{ width: avail ? Math.min(tableW, avail) : tableW, opacity: measured || late ? 1 : 0 }}
      >
        <View style={styles.mdTableWrap}>
          {all.map((r, ri) => (
            <View
              key={ri}
              style={[
                styles.mdTr,
                hasHead && ri === 0 && styles.mdTrHead,
                (hasHead ? ri > 0 && ri % 2 === 0 : ri % 2 === 1) && styles.mdTrAlt,
                ri === all.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              {widths.map((w, ci) => {
                const a = (aligns && aligns[ci]) || 'left';
                return (
                  <View key={ci} style={[styles.mdTd, { width: w }, ci === widths.length - 1 && { borderRightWidth: 0 }]}>
                    <Inline
                      text={r[ci] || ''}
                      ctx={ctx}
                      center={a === 'center'}
                      textStyle={[styles.mdCell, hasHead && ri === 0 && sharedStyles.mdBold, { textAlign: a }]}
                    />
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 3000, opacity: 0 }}>
        {probes.map((p, i) => (
          <View key={i} style={{ alignSelf: 'flex-start' }} onLayout={(e) => onProbe(i, p.c, e.nativeEvent.layout.width)}>
            <Text style={[sharedStyles.mdP, styles.mdCell, hasHead && p.ri === 0 && sharedStyles.mdBold]}>{p.t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  mdCell: { fontSize: 16, lineHeight: 24 },
  mdTrAlt: { backgroundColor: C.mdCodeBg },
  mdTableWrap: { borderWidth: 1, borderColor: C.mdBorder },
  mdTr: { flexDirection: 'row', borderBottomWidth: 1, borderColor: C.mdBorder },
  mdTrHead: { backgroundColor: C.card },
  mdTd: { paddingVertical: 6, paddingHorizontal: 13, borderRightWidth: 1, borderColor: C.mdBorder },
}), { keepBorders: true });