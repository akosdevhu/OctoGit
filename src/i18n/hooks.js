import React, { useState, useMemo, useEffect } from 'react';
import { Text } from 'react-native';
import { CUR_LANG, tr, useLang } from './index';
import {
  strHash,
  TR_BUSY,
  TR_CACHE,
  translateMd,
  translatePlain,
  TRMD,
  TRMD_BUSY,
  TRMD_ERR,
  TRMD_FAIL,
} from './translateService';
import { mdSlug } from '../markdown/renderBlocks';

function useTranslated(text) {
  useLang();
  const [, bump] = useState(0);
  const t = typeof text === 'string' ? text : '';
  const lang = CUR_LANG;
  const key = `${lang}\u0001${t}`;
  const hit = TR_CACHE.get(key);
  useEffect(() => {
    if (!t.trim() || TR_CACHE.has(key)) return undefined;
    let alive = true;
    let p = TR_BUSY.get(key);
    if (!p) {
      p = translatePlain(t, lang)
        .then((r) => {
          TR_CACHE.set(key, r);
        })
        .catch(() => {})
        .then(() => {
          TR_BUSY.delete(key);
        });
      TR_BUSY.set(key, p);
    }
    p.then(() => alive && bump((n) => n + 1));
    return () => {
      alive = false;
    };
  }, [key]);
  return hit === undefined ? t : hit;
}

export function AText({ children, ...props }) {
  const s = typeof children === 'string' ? children : '';
  const dict = tr(s);
  const out = useTranslated(dict !== s ? '' : s);
  return <Text {...props}>{dict !== s ? dict : out}</Text>;
}

export function useTranslatedMd(text) {
  useLang();
  const [, bump] = useState(0);
  const [retryN, setRetryN] = useState(0);
  const t = typeof text === 'string' ? text : '';
  const lang = CUR_LANG;
  const key = `${lang}|${t.length}|${strHash(t)}`;
  const hit = TRMD.get(key);
  useEffect(() => {
    if (!t.trim() || TRMD.has(key)) return undefined;
    let alive = true;
    let p = TRMD_BUSY.get(key);
    if (!p) {
      p = translateMd(t, lang)
        .then((r) => {
          TRMD.set(key, r);
        })
        .catch((e) => {
          TRMD_FAIL.add(key);
          TRMD_ERR.set(key, String((e && e.message) || e).slice(0, 80));
        })
        .then(() => {
          TRMD_BUSY.delete(key);
        });
      TRMD_BUSY.set(key, p);
    }
    p.then(() => alive && bump((n) => n + 1));
    return () => {
      alive = false;
    };
  }, [key, retryN]);
  const alias = useMemo(() => {
    const m = new Map();
    if (hit)
      hit.heads.forEach(([o, n]) => {
        const a = mdSlug(n);
        const b = mdSlug(o);
        if (a && b && a !== b) m.set(a, b);
      });
    return m;
  }, [hit]);
  const failed = !hit && !!t.trim() && TRMD_FAIL.has(key);
  const retry = () => {
    TRMD_FAIL.delete(key);
    TRMD_BUSY.delete(key);
    setRetryN((n) => n + 1);
  };
  return { text: hit ? hit.text : t, alias, busy: !hit && !!t.trim() && !failed, failed, retry, err: TRMD_ERR.get(key) || '' };
}
