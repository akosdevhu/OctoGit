import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, ActivityIndicator } from 'react-native';
import { appAlert } from '../../components/AppAlert';
import { HistoryBtns, MdEditor, useMdEditor } from '../../components/editor/MdEditor';
import { AttachButtons } from '../../components/editor/AttachButtons';
import { Btn } from '../../components/ui/Btn';
import { T2, tr } from '../../i18n/index';
import { FormShell } from './ThreadParts';
import { useMe } from './shared';
import { ghSend } from '../../services/githubApi';
import { bumpWrapped } from '../../storage/wrapped';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { withDetail } from '../../utils/errors';

export function ThreadEditor({ cfg, owner, name, number, token, issue, isPr, canToggle, canPush, isPrivate, ctx, onClose, onDone }) {
  const me = useMe();
  const mode = cfg.mode;
  const base = `/repos/${owner}/${name}`;
  const initialText =
    mode === 'edit' ? (cfg.target && cfg.target.body) || '' : mode === 'edit-issue' ? issue.body || '' : cfg.initial || '';
  const initialTitle = mode === 'edit-issue' ? issue.title || '' : '';
  const ed = useMdEditor(initialText);
  const [title, setTitle] = useState(initialTitle);
  const [event, setEvent] = useState('COMMENT');
  const [reason, setReason] = useState('completed');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [uploading, setUploading] = useState(0);
  const posted = useRef(false);
  const alive = useRef(true);
  const closed = issue.state === 'closed';
  const own = !!(me && issue.user && issue.user.login === me);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const dirty = ed.text !== initialText || title !== initialTitle;
  const close = () => {
    if (!dirty || busy) {
      onClose();
      return;
    }
    appAlert(tr('Elveted a módosításokat?'), tr('A nem mentett változtatások elvesznek.'), [
      { text: tr('Mégse'), style: 'cancel' },
      { text: tr('Elvetés'), style: 'destructive', onPress: onClose },
    ]);
  };

  const submit = async (toggle) => {
    if (busy) return;
    if (uploading) {
      setErr(T2('Várd meg, amíg a feltöltés befejeződik.', 'Wait for the upload to finish.'));
      return;
    }
    setErr('');
    const body = ed.text.trim();
    try {
      if (mode === 'comment') {
        if (!body && !toggle) {
          setErr('Írj valamit a hozzászólás elé.');
          return;
        }
        setBusy(toggle ? 'toggle' : 'send');
        if (body && !posted.current) {
          await ghSend('POST', `${base}/issues/${number}/comments`, token, { body: ed.text });
          posted.current = true;
          bumpWrapped('comments', `${owner}/${name}`);
        }
        if (toggle) {
          await ghSend(
            'PATCH',
            `${base}/issues/${number}`,
            token,
            closed ? { state: 'open' } : { state: 'closed', ...(isPr ? {} : { state_reason: reason }) }
          );
        }
      } else if (mode === 'edit') {
        if (!body) {
          setErr('A hozzászólás nem lehet üres.');
          return;
        }
        setBusy('send');
        await ghSend('PATCH', cfg.target.url, token, { body: ed.text });
      } else if (mode === 'edit-issue') {
        if (!title.trim()) {
          setErr('Adj meg egy címet.');
          return;
        }
        setBusy('send');
        await ghSend('PATCH', `${base}/issues/${number}`, token, { title: title.trim(), body: ed.text });
      } else if (mode === 'review') {
        if (event !== 'APPROVE' && !body) {
          setErr('Ehhez a review-hoz írj egy üzenetet is.');
          return;
        }
        setBusy('send');
        await ghSend('POST', `${base}/pulls/${number}/reviews`, token, { event, ...(body ? { body: ed.text } : {}) });
      }
      onDone();
    } catch (e) {
      if (alive.current) {
        setErr(withDetail(e));
        setBusy('');
      }
    }
  };

  const heading =
    mode === 'comment' ? 'Új hozzászólás' : mode === 'edit' ? 'Hozzászólás szerkesztése' : mode === 'edit-issue' ? 'Szerkesztés' : 'Review leadása';
  const sendLabel =
    mode === 'comment' ? 'Hozzászólás' : mode === 'review' ? 'Review elküldése' : 'Mentés';
  const text = ed.text.trim();
  const toggleLabel = closed
    ? text
      ? 'Újranyitás hozzászólással'
      : 'Újranyitás'
    : text
    ? isPr
      ? 'Lezárás hozzászólással'
      : 'Lezárás hozzászólással'
    : 'Lezárás';

  return (
    <FormShell overline={`${owner}/${name}  #${number}`} title={heading} onClose={close} headerRight={<HistoryBtns h={ed.hist} />}>
      {mode === 'edit-issue' && (
        <View>
          <Text style={sharedStyles.editLabel}>{tr('Cím')}</Text>
          <TextInput style={sharedStyles.commitInput} value={title} onChangeText={setTitle} placeholder={tr('Cím')} placeholderTextColor={C.dim} />
        </View>
      )}
      {mode === 'review' && (
        <View>
          <View style={sharedStyles.cmpChips}>
            {[
              { k: 'COMMENT', l: 'Hozzászólás' },
              { k: 'APPROVE', l: 'Jóváhagyás' },
              { k: 'REQUEST_CHANGES', l: 'Változtatás kérése' },
            ].map((o) => {
              const off = own && o.k !== 'COMMENT';
              return (
                <Btn key={o.k} style={[sharedStyles.seg, event === o.k && sharedStyles.segOn, off && { opacity: 0.4 }]} onPress={() => !off && setEvent(o.k)}>
                  <Text style={sharedStyles.segText}>{tr(o.l)}</Text>
                </Btn>
              );
            })}
          </View>
          {own && <Text style={sharedStyles.cmpHint}>{tr('A saját pull requestedet nem hagyhatod jóvá, és változtatást sem kérhetsz rajta.')}</Text>}
        </View>
      )}
      <Text style={[sharedStyles.editLabel, { marginTop: 8 }]}>{tr(mode === 'review' ? 'Üzenet' : 'Szöveg')}</Text>
      <MdEditor ed={ed} ctx={ctx} minHeight={mode === 'review' ? 140 : 200} autoFocus={mode !== 'edit-issue'} placeholder="Írj valamit…" />
      <AttachButtons
        target={{ owner, name, token, canPush, isPrivate }}
        onBusy={(d) => alive.current && setUploading((n) => n + d)}
        onAdd={(f) => ed.insert(f.md)}
      />

      {mode === 'comment' && canToggle && !closed && !isPr && (
        <View>
          <Text style={[sharedStyles.editLabel, { marginTop: 14 }]}>{tr('Lezárás oka')}</Text>
          <View style={sharedStyles.cmpChips}>
            {[
              { k: 'completed', l: 'Befejezett' },
              { k: 'not_planned', l: 'Nem tervezett' },
            ].map((o) => (
              <Btn key={o.k} style={[sharedStyles.seg, reason === o.k && sharedStyles.segOn]} onPress={() => setReason(o.k)}>
                <Text style={sharedStyles.segText}>{tr(o.l)}</Text>
              </Btn>
            ))}
          </View>
        </View>
      )}

      {!!err && <Text style={sharedStyles.formError}>{tr(err)}</Text>}
      <Btn style={[sharedStyles.cmpGreen, { marginTop: 20 }, !!busy && { opacity: 0.6 }]} onPress={() => submit(false)}>
        {busy === 'send' ? <ActivityIndicator size="small" color="#fff" /> : <Text style={sharedStyles.cmpGreenText}>{tr(sendLabel)}</Text>}
      </Btn>
      {mode === 'comment' && canToggle && (
        <Btn style={[sharedStyles.cmpGhost, !!busy && { opacity: 0.6 }]} onPress={() => submit(true)}>
          {busy === 'toggle' ? <ActivityIndicator size="small" color={C.muted} /> : <Text style={sharedStyles.cmpGhostText}>{tr(toggleLabel)}</Text>}
        </Btn>
      )}
    </FormShell>
  );
}
