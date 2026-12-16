import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { MONO } from '../config/constants';
import { MdImage } from './MdImage';
import { parseInline } from './parseInline';
import { sharedStyles } from '../styles/shared';
import { decodeEnt } from '../utils/text';
import { themedStyles } from '../theme/theme';

export function Inline({ text, ctx, center, textStyle }) {
  const groups = useMemo(() => {
    let nodes = parseInline(String(text), {}, []);
    if (nodes.some((n) => n.img)) nodes = nodes.filter((n) => n.img || (n.text && n.text.trim()));
    const g = [];
    nodes.forEach((n) => {
      const t = n.img ? 'img' : 'text';
      const last = g[g.length - 1];
      if (last && last.t === t) last.items.push(n);
      else g.push({ t, items: [n] });
    });
    return g;
  }, [text]);
  if (!groups.length) return null;
  return (
    <View style={{ width: '100%' }}>
      {groups.map((g, gi) =>
        g.t === 'img' ? (
          <View key={gi} style={[styles.mdImgRow, center && { justifyContent: 'center' }]}>
            {g.items.map((im, ii) => (
              <MdImage key={ii} src={im.src} alt={im.alt} width={im.width} href={im.href} ctx={ctx} center={center} />
            ))}
          </View>
        ) : (
          <Text key={gi} style={[sharedStyles.mdP, textStyle, center && { textAlign: 'center' }]}>
            {g.items.map((n, ni) => (
              <Text
                key={ni}
                style={[
                  n.bold && sharedStyles.mdBold,
                  n.ital && styles.mdItal,
                  n.strike && styles.mdStrike,
                  n.code && styles.mdInlineCode,
                  n.href && styles.mdLink,
                ]}
                onPress={n.href ? () => ctx.onLink(n.href) : undefined}
              >
                {n.code ? n.text : decodeEnt(n.text)}
              </Text>
            ))}
          </Text>
        )
      )}
    </View>
  );
}

const styles = themedStyles(() => ({
  mdItal: { fontStyle: 'italic' },
  mdStrike: { textDecorationLine: 'line-through' },
  mdInlineCode: { fontFamily: MONO, backgroundColor: '#656c7633', fontSize: 13.6 },
  mdLink: { color: '#4493f8' },
  mdImgRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginVertical: 2, width: '100%' },
}));
