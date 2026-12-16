import React from 'react';
import { Text } from 'react-native';
import { C } from '../theme/colors';

const HL_COL = {
  get c() {
    return C.hlC;
  },
  get s() {
    return C.hlS;
  },
  get n() {
    return C.hlN;
  },
  get k() {
    return C.hlK;
  },
  get f() {
    return C.hlF;
  },
};

const HL_KW = new Set(
  (
    'abstract and as assert async await break case catch class const continue def default defer del do elif else enum except export extends final finally fn for from func function go if impl implements import in instanceof interface is lambda let match mod namespace new not of or package pass private protected pub public raise return static struct super switch throw trait try type typeof use using val var void where while with yield'
  ).split(' ')
);

const HL_CONST = new Set('true false null nil none undefined this self True False None NULL'.split(' '));

const HL_HASH = /^(sh|bash|zsh|shell|python|py|ruby|rb|yaml|yml|toml|dockerfile|makefile|perl|ini|conf|powershell|ps1|r|elixir|ex)$/i;

const HL_DASH = /^(sql|lua|hs|haskell)$/i;

const HL_PLAIN = /^(text|txt|plain|plaintext|log|console|output|markdown|md|html|xml|svg|vue)$/i;

const HL_C_COM = /\/\/[^\n]*|\/\*[\s\S]*?\*\//;

const HL_D_COM = /--[^\n]*|\/\*[\s\S]*?\*\//;

const HL_H_COM = /(?<=^|\s)#[^\n]*/;

const HL_STR = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/;

const HL_NUM = /\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b/;

const HL_WORD = /[A-Za-z_$][\w$]*/;

export function highlightCode(code, lang) {
  const l = String(lang || '').toLowerCase();
  if (!l || HL_PLAIN.test(l)) return code;
  if (l === 'diff' || l === 'patch') {
    const ls = code.split('\n');
    return ls.map((ln, i) => {
      const add = ln.startsWith('+') && !ln.startsWith('+++');
      const del = ln.startsWith('-') && !ln.startsWith('---');
      return (
        <Text
          key={i}
          style={add ? { color: '#aff5b4', backgroundColor: '#033a16' } : del ? { color: '#ffdcd7', backgroundColor: '#67060c' } : null}
        >
          {ln + (i < ls.length - 1 ? '\n' : '')}
        </Text>
      );
    });
  }
  const com = HL_HASH.test(l) ? HL_H_COM : HL_DASH.test(l) ? HL_D_COM : HL_C_COM;
  const re = new RegExp(`(${com.source})|(${HL_STR.source})|(${HL_NUM.source})|(${HL_WORD.source})`, 'gm');
  const out = [];
  let last = 0;
  let n = 0;
  let m;
  const put = (t, col) => {
    if (!t) return;
    out.push(col ? <Text key={n++} style={{ color: col }}>{t}</Text> : t);
  };
  while ((m = re.exec(code))) {
    if (m[0] === '') {
      re.lastIndex++;
      continue;
    }
    put(code.slice(last, m.index));
    let col = null;
    if (m[1]) col = HL_COL.c;
    else if (m[2]) col = HL_COL.s;
    else if (m[3]) col = HL_COL.n;
    else if (HL_KW.has(m[4])) col = HL_COL.k;
    else if (HL_CONST.has(m[4])) col = HL_COL.n;
    else if (code.charAt(re.lastIndex) === '(') col = HL_COL.f;
    put(m[0], col);
    last = re.lastIndex;
  }
  put(code.slice(last));
  return out;
}
