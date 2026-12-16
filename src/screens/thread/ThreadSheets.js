import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, ActivityIndicator } from 'react-native';
import { Btn } from '../../components/ui/Btn';
import { tr } from '../../i18n/index';
import { FormShell } from './ThreadParts';
import { ghGetAll, ghSend } from '../../services/githubApi';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { withDetail } from '../../utils/errors';
import { ListInput } from '../../components/editor/ListInput';

export function MergeSheet({ pr, repoInfo, owner, name, token, onClose, onDone }) {
  const base = `/repos/${owner}/${name}`;
  const methods = [
    { k: 'merge', l: 'Merge commit', ok: !repoInfo || repoInfo.allow_merge_commit !== false },
    { k: 'squash', l: 'Squash', ok: !repoInfo || repoInfo.allow_squash_merge !== false },
    { k: 'rebase', l: 'Rebase', ok: !repoInfo || repoInfo.allow_rebase_merge !== false },
  ].filter((m) => m.ok);
  const [method, setMethod] = useState(methods.length ? methods[0].k : 'merge');
  const [ct, setCt] = useState('');
  const [cm, setCm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const defTitle = method === 'squash' ? `${pr.title} (#${pr.number})` : `Merge pull request #${pr.number} from ${pr.head.label}`;
  const go = async () => {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      await ghSend('PUT', `${base}/pulls/${pr.number}/merge`, token, {
        merge_method: method,
        sha: pr.head.sha,
        ...(method !== 'rebase' && ct.trim() ? { commit_title: ct.trim() } : {}),
        ...(method !== 'rebase' && cm.trim() ? { commit_message: cm.trim() } : {}),
      });
      onDone();
    } catch (e) {
      if (alive.current) {
        setErr(withDetail(e));
        setBusy(false);
      }
    }
  };
  return (
    <FormShell overline={`${owner}/${name}  #${pr.number}`} title="Pull request egyesítése" onClose={onClose}>
      <Text style={sharedStyles.editLabel}>{tr('Egyesítés módja')}</Text>
      <View style={sharedStyles.cmpChips}>
        {methods.map((m) => (
          <Btn key={m.k} style={[sharedStyles.seg, method === m.k && sharedStyles.segOn]} onPress={() => setMethod(m.k)}>
            <Text style={sharedStyles.segText}>{m.l}</Text>
          </Btn>
        ))}
      </View>
      {method !== 'rebase' && (
        <View>
          <Text style={[sharedStyles.editLabel, { marginTop: 8 }]}>{tr('Commit címe')}</Text>
          <TextInput style={sharedStyles.commitInput} value={ct} onChangeText={setCt} placeholder={defTitle} placeholderTextColor={C.dim} />
          <Text style={sharedStyles.editLabel}>{tr('Commit leírása')}</Text>
          <ListInput
            style={[sharedStyles.commitInput, { minHeight: 90 }]}
            value={cm}
            onChangeText={setCm}
            placeholder={tr('Opcionális')}
            placeholderTextColor={C.dim}
            multiline
            textAlignVertical="top"
          />
        </View>
      )}
      <Text style={sharedStyles.cmpHint}>{`${pr.head.label} → ${pr.base.ref}`}</Text>
      {!!err && <Text style={sharedStyles.formError}>{tr(err)}</Text>}
      <Btn style={[sharedStyles.cmpGreen, { marginTop: 20 }, busy && { opacity: 0.6 }]} onPress={go}>
        {busy ? <ActivityIndicator size="small" color="#fff" /> : <Text style={sharedStyles.cmpGreenText}>{tr('Egyesítés megerősítése')}</Text>}
      </Btn>
    </FormShell>
  );
}

export function MetaSheet({ owner, name, number, token, issue, onClose, onDone }) {
  const base = `/repos/${owner}/${name}`;
  const [labels, setLabels] = useState(null);
  const [people, setPeople] = useState(null);
  const [selL, setSelL] = useState(() => new Set((issue.labels || []).map((l) => (typeof l === 'string' ? l : l.name))));
  const [selA, setSelA] = useState(() => new Set((issue.assignees || []).map((a) => a.login)));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    ghGetAll(`${base}/labels`, token, 3)
      .then((l) => alive.current && setLabels(l))
      .catch(() => alive.current && setLabels([]));
    ghGetAll(`${base}/assignees`, token, 3)
      .then((l) => alive.current && setPeople(l))
      .catch(() => alive.current && setPeople([]));
    return () => {
      alive.current = false;
    };
  }, [base, token]);
  const flip = (set, setter, v) =>
    setter(() => {
      const n = new Set(set);
      if (n.has(v)) n.delete(v);
      else n.add(v);
      return n;
    });
  const save = async () => {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      await ghSend('PATCH', `${base}/issues/${number}`, token, { labels: Array.from(selL), assignees: Array.from(selA) });
      onDone();
    } catch (e) {
      if (alive.current) {
        setErr(withDetail(e));
        setBusy(false);
      }
    }
  };
  return (
    <FormShell overline={`${owner}/${name}  #${number}`} title="Címkék és hozzárendeltek" onClose={onClose}>
      <Text style={sharedStyles.editLabel}>{tr('Címkék')}</Text>
      {labels === null ? (
        <ActivityIndicator color={C.muted} style={{ marginVertical: 14 }} />
      ) : labels.length === 0 ? (
        <Text style={sharedStyles.cmpHint}>{tr('Ebben a repóban még nincs címke.')}</Text>
      ) : (
        <View style={sharedStyles.cmpChips}>
          {labels.map((l) => (
            <Btn key={l.id} style={[sharedStyles.seg, selL.has(l.name) && sharedStyles.segOn]} onPress={() => flip(selL, setSelL, l.name)}>
              <View style={sharedStyles.rowCenter}>
                <View style={[sharedStyles.thLabelDot, { backgroundColor: `#${l.color || '888888'}` }]} />
                <Text style={sharedStyles.segText}>{l.name}</Text>
              </View>
            </Btn>
          ))}
        </View>
      )}
      <Text style={[sharedStyles.editLabel, { marginTop: 14 }]}>{tr('Hozzárendeltek')}</Text>
      {people === null ? (
        <ActivityIndicator color={C.muted} style={{ marginVertical: 14 }} />
      ) : (
        <View style={sharedStyles.cmpChips}>
          {people.map((p) => (
            <Btn key={p.login} style={[sharedStyles.seg, selA.has(p.login) && sharedStyles.segOn]} onPress={() => flip(selA, setSelA, p.login)}>
              <Text style={sharedStyles.segText}>{p.login}</Text>
            </Btn>
          ))}
        </View>
      )}
      {!!err && <Text style={sharedStyles.formError}>{tr(err)}</Text>}
      <Btn style={[sharedStyles.cmpGreen, { marginTop: 20 }, busy && { opacity: 0.6 }]} onPress={save}>
        {busy ? <ActivityIndicator size="small" color="#fff" /> : <Text style={sharedStyles.cmpGreenText}>{tr('Mentés')}</Text>}
      </Btn>
    </FormShell>
  );
}