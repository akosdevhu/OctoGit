import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, ScrollView, ActivityIndicator } from 'react-native';
import { AppModal as Modal } from '../../components/glass/GlassLayer';
import { appAlert } from '../../components/AppAlert';
import { HistoryBtns, MdEditor, useMdEditor } from '../../components/editor/MdEditor';
import { AttachButtons } from '../../components/editor/AttachButtons';
import { ATTACH_BRANCH } from '../../services/attachments';
import { Btn } from '../../components/ui/Btn';
import { FluidSwitch } from '../../components/ui/FluidSwitch';
import { T2, tr } from '../../i18n/index';
import { FormShell } from './ThreadParts';
import { useMe } from './shared';
import { ghGet, ghGetAll, ghSend } from '../../services/githubApi';
import { bumpWrapped } from '../../storage/wrapped';
import { formToBody, getIssueTemplates, initialValues, ISSUE_TYPES, missingField, peekIssueTemplates } from '../../services/issueTemplates';
import { IssueChooser } from './IssueChooser';
import { IssueFormFields } from './IssueFormFields';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { withDetail } from '../../utils/errors';
import { encPath } from '../../utils/path';
import { GlassCard } from '../../components/glass/GlassCard';

// Új issue esetén előbb a sablonválasztó jön (ha a repónak van sablonja), utána az űrlap.
export function ThreadComposer(props) {
  const { kind, owner, name, token, canPush, onClose } = props;
  const [data, setData] = useState(() => (kind === 'issue' ? peekIssueTemplates(owner, name, token) : null)); // null: még tölt
  const [picked, setPicked] = useState(undefined); // undefined: még nem választott, null: üres issue

  useEffect(() => {
    if (kind !== 'issue') return undefined;
    let alive = true;
    getIssueTemplates(owner, name, token).then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [kind, owner, name, token]);

  if (kind !== 'issue') return <ThreadForm {...props} template={null} />;
  // Amíg nem tudjuk, van-e sablon, csak egy töltésjelző látszik, választóablak nem.
  if (!data) {
    return (
      <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color="#fff" />
        </View>
      </Modal>
    );
  }
  if (!data.templates.length) return <ThreadForm {...props} template={null} />;
  if (picked === undefined) return <IssueChooser data={data} canPush={canPush} onPick={setPicked} onClose={onClose} />;
  return <ThreadForm {...props} template={picked} />;
}

function ThreadForm({ kind, owner, name, token, info, canPush, ctx, template, onClose, onDone }) {
  const isPr = kind === 'pr';
  const me = useMe();
  const base = `/repos/${owner}/${name}`;
  const initialBody = (template && template.body) || '';
  const initialTitle = (template && template.title) || '';
  const fields = (template && template.fields) || null;
  const [values, setValues] = useState(() => (fields ? initialValues(fields) : []));
  const touchedFields = useRef(false);
  const ed = useMdEditor(initialBody);
  const setBody = ed.setText;
  const [title, setTitle] = useState(initialTitle);
  const touched = useRef(false);
  const [branches, setBranches] = useState([]);
  const [labelList, setLabelList] = useState([]);
  const [selL] = useState(() => new Set((template && template.labels) || []));
  const [assignMe, setAssignMe] = useState(false);
  const defBranch = (info && info.default_branch) || '';
  const [baseB, setBaseB] = useState(defBranch);
  const [head, setHead] = useState('');
  const [draft, setDraft] = useState(false);
  const [cmp, setCmp] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const alive = useRef(true);
  const [type, setType] = useState(null);
  const [uploading, setUploading] = useState(0);
  const onUploading = (d) => alive.current && setUploading((n) => n + d);
  const target = { owner, name, token, canPush, isPrivate: !!(info && info.private) };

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
        .then((l) => alive.current && setBranches(l.map((b) => b.name).filter((b) => b !== ATTACH_BRANCH)))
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

  const dirty = title !== initialTitle || ed.text !== initialBody || touchedFields.current;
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
    if (uploading) {
      setErr(T2('Várd meg, amíg a feltöltés befejeződik.', 'Wait for the upload to finish.'));
      return;
    }
    const t = title.trim();
    if (!t) {
      setErr('Adj meg egy címet.');
      return;
    }
    if (isPr && !head.trim()) {
      setErr('Válaszd ki a forrás ágat.');
      return;
    }
    const missing = fields ? missingField(fields, values) : null;
    if (missing) {
      setErr(`${T2('Töltsd ki ezt a mezőt', 'Please fill in')}: ${missing}`);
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
        const picked = ISSUE_TYPES.find((x) => x.key === type);
        const labels = new Set(selL);
        const assignees = new Set((template && template.assignees) || []);
        if (assignMe && me) assignees.add(me);
        let finalTitle = t;
        if (picked && canPush) {
          // Ha a repóban már van ilyen címke (akár más kis/nagybetűkkel), azt használjuk.
          const existing = labelList.find((l) => l.name.toLowerCase() === picked.label);
          labels.add(existing ? existing.name : picked.label);
        } else if (picked && !t.startsWith('[')) {
          // Jogosultság nélkül a GitHub eldobja a címkét, ezért a cím elejére kerül a típus.
          finalTitle = `[${picked.prefix}] ${t}`;
        }
        res = await ghSend('POST', `${base}/issues`, token, {
          title: finalTitle,
          body: fields ? formToBody(fields, values) : ed.text,
          // Címkét, felelőst és típust a GitHub csak írási joggal fogad el.
          ...(canPush && labels.size ? { labels: Array.from(labels) } : {}),
          ...(canPush && assignees.size ? { assignees: Array.from(assignees) } : {}),
          ...(canPush && template && template.issueType ? { type: template.issueType } : {}),
        });
      }
      bumpWrapped(isPr ? 'prs' : 'issues', `${owner}/${name}`);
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
    <FormShell overline={`${owner}/${name}`} title={isPr ? 'Új pull request' : template ? template.name : 'Új issue'} onClose={close} headerRight={<HistoryBtns h={ed.hist} />}>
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
            <GlassCard as={View} style={sharedStyles.thBox}>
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
            </GlassCard>
          )}
        </View>
      )}

      {!isPr && !template && (
        <View>
          <Text style={sharedStyles.editLabel}>{T2('Típus', 'Type')}</Text>
          <View style={sharedStyles.cmpChips}>
            {ISSUE_TYPES.map((x) => (
              <Btn key={x.key} style={[sharedStyles.seg, type === x.key && sharedStyles.segOn]} onPress={() => setType(type === x.key ? null : x.key)}>
                <View style={sharedStyles.rowCenter}>
                  <View style={[sharedStyles.thLabelDot, { backgroundColor: x.color }]} />
                  <Text style={sharedStyles.segText}>{x.name()}</Text>
                </View>
              </Btn>
            ))}
          </View>
          {!canPush && !!type && (
            <Text style={sharedStyles.cmpHint}>
              {T2('Ebben a repóban nem adhatsz címkét, ezért a típus a cím elejére kerül.', 'You can’t add labels in this repo, so the type goes at the start of the title.')}
            </Text>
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
      />

      {fields ? (
        <IssueFormFields
          fields={fields}
          values={values}
          ctx={ctx}
          onChange={(i, v) => {
            touchedFields.current = true;
            setValues((cur) => cur.map((x, k) => (k === i ? v : x)));
          }}
          target={target}
          onBusy={onUploading}
          onAttach={(i, file) => {
            touchedFields.current = true;
            setValues((cur) =>
              cur.map((x, k) => {
                if (k !== i) return x;
                if (Array.isArray(x)) return [...x, file];
                const prev = x.replace(/\n+$/, '');
                return prev ? `${prev}\n\n${file.md}` : file.md;
              })
            );
          }}
        />
      ) : (
        <View>
        <Text style={sharedStyles.editLabel}>{tr('Leírás')}</Text>
        <MdEditor ed={ed} ctx={ctx} minHeight={180} placeholder={isPr ? 'Mit változtat ez a pull request?' : 'Írd le a problémát vagy az ötletet…'} />
        <AttachButtons target={target} onBusy={onUploading} onAdd={(f) => ed.insert(f.md)} />
        </View>
      )}

      {!isPr && canPush && !!me && (
        <View style={sharedStyles.switchRow}>
          <Text style={sharedStyles.switchLabel}>{tr('Hozzám rendelem')}</Text>
          <FluidSwitch value={assignMe} onValueChange={setAssignMe} trackColor={{ false: C.grayHi, true: C.green }} thumbColor={C.thumb} />
        </View>
      )}
      {isPr && (
        <View style={sharedStyles.switchRow}>
          <Text style={sharedStyles.switchLabel}>{tr('Piszkozat pull request')}</Text>
          <FluidSwitch value={draft} onValueChange={setDraft} trackColor={{ false: C.grayHi, true: C.green }} thumbColor={C.thumb} />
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