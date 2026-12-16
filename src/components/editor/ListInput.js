import React, { useState, useRef, useEffect } from 'react';
import { TextInput } from 'react-native';

// Sor eleji listajel: „-”, „*”, „+” (szóközzel vagy anélkül), „- [ ]”, „1.” vagy „1)”.
// A „---” elválasztó, a „**félkövér**” és az „1.5” nem számít listának.
const MARKER = /^(\s*)(?:([-+*])(?![-+*])([ \t]*)(\[[ xX]\][ \t]*)?|(\d+)([.)])(?!\d)([ \t]*))/;

const newlines = (s) => s.split('\n').length - 1;

// Hol van a most beírt Enter az új szövegben? -1, ha nem Enter volt.
// A telefonos billentyűzet Enterkor a szót is javíthatja (vagy szóközt tehet hozzá),
// ezért nem csak a pontosan egy karakteres változást fogadjuk el.
const enterPos = (prev, next, cursor) => {
  const fits = (p) => p >= 0 && next.length === prev.length + 1 && next[p] === '\n' && next === `${prev.slice(0, p)}\n${prev.slice(p)}`;
  // Sima Enter: először a kurzor helyét próbáljuk (több üres sornál csak ez egyértelmű).
  if (fits(cursor)) return cursor;
  if (fits(cursor - 1)) return cursor - 1;
  const max = Math.min(prev.length, next.length);
  let a = 0;
  while (a < max && prev[a] === next[a]) a += 1;
  let b = 0;
  while (b < max - a && prev[prev.length - 1 - b] === next[next.length - 1 - b]) b += 1;
  const removed = prev.slice(a, prev.length - b);
  const added = next.slice(a, next.length - b);
  // Beillesztett hosszabb szöveget nem piszkálunk.
  if (added.length > 40 || newlines(added) !== 1 || newlines(removed) !== 0) return -1;
  return a + added.indexOf('\n');
};

// A listát folytatja Enter után. null, ha nincs teendő.
export function continueList(prev, next, cursor) {
  const pos = enterPos(prev, next, cursor);
  if (pos < 0) return null;
  const start = next.lastIndexOf('\n', pos - 1) + 1;
  const line = pos > 0 ? next.slice(start, pos) : '';
  const m = line.match(MARKER);
  if (!m) return null;
  const [marker, indent, bullet, , box, num, delim] = m;
  const restOfLine = next.slice(pos + 1).split('\n')[0];
  // Kilépés a listából (a jel eltűnik): csak ha egy folytatott lista ÜRES elemén nyomsz Entert,
  // vagyis a fölötte lévő sor is listaelem. A magában beírt „-” jelet nem töröljük, hanem folytatjuk.
  const above = start > 0 ? next.slice(next.lastIndexOf('\n', start - 2) + 1, start - 1) : '';
  if (!line.slice(marker.length).trim() && !restOfLine.trim() && MARKER.test(above)) {
    return { text: next.slice(0, start) + next.slice(pos + 1), cursor: start };
  }
  // Az új jel után mindig teszünk szóközt, mert a Markdown csak így mutatja listának.
  const add = num ? `${indent}${Number(num) + 1}${delim} ` : `${indent}${bullet} ${box ? '[ ] ' : ''}`;
  return { text: `${next.slice(0, pos + 1)}${add}${next.slice(pos + 1)}`, cursor: pos + 1 + add.length };
}

// TextInput, amely többsoros módban folytatja a listákat.
export const ListInput = React.forwardRef(function ListInput({ value, onChangeText, onSelectionChange, selection, ...props }, ref) {
  const [forced, setForced] = useState(null);
  const cursor = useRef((value || '').length);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (next) => {
    const r = props.multiline ? continueList(value || '', next, cursor.current) : null;
    if (!r) {
      if (onChangeText) onChangeText(next);
      return;
    }
    cursor.current = r.cursor;
    if (onChangeText) onChangeText(r.text);
    // A kurzort rövid időre a listajel mögé rögzítjük, utána újra szabadon mozog.
    setForced({ start: r.cursor, end: r.cursor });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setForced(null), 100);
  };

  return (
    <TextInput
      {...props}
      ref={ref}
      value={value}
      onChangeText={change}
      selection={forced || selection}
      onSelectionChange={(e) => {
        cursor.current = e.nativeEvent.selection.start;
        if (onSelectionChange) onSelectionChange(e);
      }}
    />
  );
});