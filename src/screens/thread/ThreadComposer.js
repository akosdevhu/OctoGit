import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, ActivityIndicator } from 'react-native';
import { appAlert } from '../../components/AppAlert';
import { HistoryBtns, MdEditor, useMdEditor } from '../../components/editor/MdEditor';
import { Btn } from '../../components/ui/Btn';
import { FluidSwitch } from '../../components/ui/FluidSwitch';
import { tr } from '../../i18n/index';
import { FormShell } from './ThreadParts';
import { useMe } from './shared';
import { ghGet, ghGetAll, ghSend } from '../../services/githubApi';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { withDetail } from '../../utils/errors';
import { encPath } from '../../utils/path';

export function ThreadComposer({ kind, owner, name, token, info, canPush, ctx, onClose, onDone }) {
  const isPr = kind === 'pr';
  const me = useMe();
  const base = `/repos/${owner}/${name}`;
  const ed = useMdEditor('');
  const setBody = ed.setText;
  const [title, setTitle] = useState('');
  const touched = useRef(false);
  const [branches, setBranches] = useState([]);
  const [labelList, setLabelList] = useState([]);
  const [selL, setSelL] = useState(() => new Set());
  const [assignMe, setAssignMe] = useState(false);
  const defBranch = (info && info.default_branch) || '';
  const [baseB, setBaseB] = useState(defBranch);
  const [head, setHead] = useState('');
  const [draft, setDraft] = useState(false);
  const [cmp, setCmp] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!baseB && defBranch) setBaseB(defBranch);
  }, [defBranch, baseB]);

  useEffect(() => {
    if (isPr) {
      ghGetAll(`${base}/branches`, token, 3)
        .then((l) => alive.current && setBranches(l.map((b) => b.name)))
        .catch(() => {});
    } else if (canPush) {
      ghGetAll(`${base}/labels`, token, 3)
        .then((l) => alive.current && setLabelList(l))
        .catch(() => {});
    }
  }, [isPr, canPush, base, token]);

  useEffect(() => {
    if (!isPr || !baseB || !head.trim()) {
      setCmp(null);
      return undefined;
    }
    let off = false;
    setCmp({ loading: true });
    const t = setTimeout(async () => {
      try {
        const d = await ghGet(`${base}/compare/${encPath(baseB)}...${encPath(head.trim())}`, token);
        if (off) return;
        const files = d.files || [];
        setCmp({
          commits: d.total_commits != null ? d.total_commits : (d.commits || []).length,
          files: files.length,
          add: files.reduce((s, f) => s + (f.additions || 0), 0),
          del: files.reduce((s, f) => s + (f.deletions || 0), 0),
        });
        if (!touched.current) {
          const cs = d.commits || [];
          if (cs.length === 1) {
            const lines = String((cs[0].commit && cs[0].commit.message) || '').split('\n');
            setTitle(lines[0]);
            const rest = lines.slice(1).join('\n').trim();
            if (rest) setBody(rest);
          } else {
            const h = head.trim().split(':').pop().replace(/[-_]+/g, ' ').trim();
            setTitle(h ? h[0].toUpperCase() + h.slice(1) : '');
          }
        }
      } catch (e) {
        if (!off) setCmp({ error: true });
      }
    }, 450);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, [isPr, baseB, head, base, token, setBody]);

  const dirty = !!title.trim() || !!ed.text.trim();
  const close = () => {
    if (!dirty || busy) {
      onClose();
      return;
    }
    appAlert(tr('Elveted a piszkozatot?'), tr('A nem mentett változtatások elvesznek.'), [
      { text: tr('Mégse'), style: 'cancel' },
      { text: tr('Elvetés'), style: 'destructive', onPress: onClose },
    ]);
  };

  const create = async () => {
    if (busy) return;
    const t = title.trim();
    if (!t) {
      setErr('Adj meg egy címet.');
      return;
    }
    if (isPr && !head.trim()) {
      setErr('Válaszd ki a forrás ágat.');
      return;
    }
    setErr('');
    setBusy(true);
    try {
      let res;
      if (isPr) {
        res = await ghSend('POST', `${base}/pulls`, token, {
          title: t,
          head: head.trim(),
          base: baseB,
          body: ed.text,
          draft,
          maintainer_can_modify: true,
        });
      } else {
        res = await ghSend('POST', `${base}/issues`, token, {
          title: t,
          body: ed.text,
          ...(selL.size ? { labels: Array.from(selL) } : {}),
          ...(assignMe && me ? { assignees: [me] } : {}),
        });
      }
      onDone(res);
    } catch (e) {
      if (alive.current) {
        setErr(withDetail(e));
        setBusy(false);
      }
    }
  };

  const chipsRow = (list, value, onPick) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingBottom: 4 }} style={{ flexGrow: 0, marginBottom: 8 }}>
      {list.map((b) => (
        <Btn key={b} style={[sharedStyles.seg, value === b && sharedStyles.segOn]} onPress={() => onPick(b)}>
          <Text style={sharedStyles.segText}>{b}</Text>
        </Btn>
      ))}
    </ScrollView>
  );

  return (
    <FormShell overline={`${owner}/${name}`} title={isPr ? 'Új pull request' : 'Új issue'} onClose={close} headerRight={<HistoryBtns h={ed.hist} />}>
      {isPr && (
        <View>
          <Text style={sharedStyles.editLabel}>{tr('Cél ág (base)')}</Text>
          {chipsRow(branches.length ? branches : baseB ? [baseB] : [], baseB, setBaseB)}
          <Text style={[sharedStyles.editLabel, { marginTop: 8 }]}>{tr('Forrás ág (compare)')}</Text>
          {canPush ? (
            chipsRow(branches.filter((b) => b !== baseB), head, setHead)
          ) : (
            <View>
              <TextInput
                style={sharedStyles.commitInput}
                value={head}
                onChangeText={setHead}
                placeholder={tr('felhasználó:ág-neve')}
                placeholderTextColor={C.dim}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
              />
              <Text style={sharedStyles.cmpHint}>{tr('Forkból nyitsz pull requestet: add meg felhasználónév:ág formában.')}</Text>
            </View>
          )}
          {!!cmp && (
            <View style={sharedStyles.thBox}>
              {cmp.loading ? (
                <ActivityIndicator size="small" color={C.muted} />
              ) : cmp.error ? (
                <Text style={sharedStyles.thBoxText}>{tr('Nem hasonlítható össze a két ág (nem létező ág?).')}</Text>
              ) : cmp.commits === 0 ? (
                <Text style={sharedStyles.thBoxText}>{tr('Nincs mit egyesíteni: a két ág megegyezik.')}</Text>
              ) : (
                <Text style={sharedStyles.thBoxText}>
                  {`${cmp.commits} commit  ·  ${cmp.files} ${tr('fájl')}  ·  +${cmp.add} −${cmp.del}`}
                </Text>
              )}
            </View>
          )}
        </View>
      )}

      <Text style={[sharedStyles.editLabel, { marginTop: 12 }]}>{tr('Cím')}</Text>
      <TextInput
        style={sharedStyles.commitInput}
        value={title}
        onChangeText={(v) => {
          touched.current = true;
          setTitle(v);
        }}
        placeholder={tr('Cím')}
        placeholderTextColor={C.dim}
        autoFocus={!isPr}
      />

      <Text style={sharedStyles.editLabel}>{tr('Leírás')}</Text>
      <MdEditor ed={ed} ctx={ctx} minHeight={180} placeholder={isPr ? 'Mit változtat ez a pull request?' : 'Írd le a problémát vagy az ötletet…'} />

      {!isPr && canPush && labelList.length > 0 && (
        <View>
          <Text style={[sharedStyles.editLabel, { marginTop: 14 }]}>{tr('Címkék')}</Text>
          <View style={sharedStyles.cmpChips}>
            {labelList.map((l) => {
              const on = selL.has(l.name);
              return (
                <Btn
                  key={l.id}
                  style={[sharedStyles.seg, on && sharedStyles.segOn]}
                  onPress={() =>
                    setSelL((s) => {
                      const n = new Set(s);
                      if (n.has(l.name)) n.delete(l.name);
                      else n.add(l.name);
                      return n;
                    })
                  }
                >
                  <View style={sharedStyles.rowCenter}>
                    <View style={[sharedStyles.thLabelDot, { backgroundColor: `#${l.color || '888888'}` }]} />
                    <Text style={sharedStyles.segText}>{l.name}</Text>
                  </View>
                </Btn>
              );
            })}
          </View>
        </View>
      )}

      {!isPr && canPush && !!me && (
        <View style={sharedStyles.switchRow}>
          <Text style={sharedStyles.switchLabel}>{tr('Hozzám rendelem')}</Text>
          <FluidSwitch value={assignMe} onValueChange={setAssignMe} trackColor={{ false: C.grayHi, true: '#4ade80' }} thumbColor={C.text} />
        </View>
      )}
      {isPr && (
        <View style={sharedStyles.switchRow}>
          <Text style={sharedStyles.switchLabel}>{tr('Piszkozat pull request')}</Text>
          <FluidSwitch value={draft} onValueChange={setDraft} trackColor={{ false: C.grayHi, true: '#4ade80' }} thumbColor={C.text} />
        </View>
      )}

      {!!err && <Text style={sharedStyles.formError}>{tr(err)}</Text>}
      <Btn style={[sharedStyles.cmpGreen, { marginTop: 20 }, busy && { opacity: 0.6 }]} onPress={create}>
        {busy ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={sharedStyles.cmpGreenText}>{tr(isPr ? 'Pull request létrehozása' : 'Issue létrehozása')}</Text>
        )}
      </Btn>
    </FormShell>
  );
}
