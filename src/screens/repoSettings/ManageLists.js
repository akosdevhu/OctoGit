import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from '../../components/AppAlert';
import { SetField, SetGroup, SetShell } from '../../components/SettingsParts';
import { Btn } from '../../components/ui/Btn';
import { T2, tr } from '../../i18n/index';
import {
  adminErr,
  addCollaborator,
  cancelInvitation,
  createHook,
  createKey,
  createLabel,
  createVariable,
  deleteHook,
  deleteKey,
  deleteLabel,
  deleteVariable,
  listCollaborators,
  listHooks,
  listInvitations,
  listKeys,
  listLabels,
  listVariables,
  patchHook,
  removeCollaborator,
  testHook,
  updateLabel,
  updateVariable,
} from '../../services/repoAdmin';
import { sharedStyles } from '../../styles/shared';
import { C, GLASS, SQ } from '../../theme/colors';
import { ic } from '../../theme/icons';
import { themedStyles } from '../../theme/theme';
import { fmtDate } from '../../utils/format';

const emptyValues = (fields) => {
  const v = {};
  fields.forEach((f) => {
    v[f.k] = f.def !== undefined ? f.def : '';
  });
  return v;
};

// Általános „lista + hozzáadás” képernyő a repó beállításaihoz.
//  load()              -> elemek tömbje
//  rows(items)         -> [{ key, icon, iconColor, title, sub, actions: [{ text, style, run, fill, editRef }] }]
//  fields              -> az űrlap mezői ({ k, label, placeholder, multiline, keyboardType, req, choice: [{ v, label }], def })
//  onSubmit(values, editRef) -> létrehozás vagy módosítás (editRef: a szerkesztett elem, ha van)
function ManageList({ title, onClose, load, rows, fields, onSubmit, addLabel, editLabel, footer, intro, empty }) {
  const [items, setItems] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [values, setValues] = useState(() => emptyValues(fields));
  const [editRef, setEditRef] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const alive = useRef(true);

  const reload = useCallback(async () => {
    try {
      const d = await load();
      if (!alive.current) return;
      setItems(d);
      setLoadErr('');
    } catch (e) {
      if (!alive.current) return;
      setItems((cur) => cur || []);
      setLoadErr(adminErr(e, T2('Nem sikerült betölteni a listát.', 'Could not load the list.')));
    }
  }, [load]);

  useEffect(() => {
    alive.current = true;
    reload();
    return () => {
      alive.current = false;
    };
  }, [reload]);

  const set = (k, v) => {
    setValues((cur) => ({ ...cur, [k]: v }));
    setError('');
  };
  const resetForm = () => {
    setValues(emptyValues(fields));
    setEditRef(null);
  };

  const guarded = async (fn) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fn();
      await reload();
    } catch (e) {
      if (alive.current) setError(adminErr(e, T2('A művelet nem sikerült.', 'The action failed.')));
    }
    if (alive.current) setBusy(false);
  };

  const submit = () => {
    const missing = fields.find((f) => f.req && !String(values[f.k] || '').trim());
    if (missing) {
      setError(`${T2('Kötelező mező: ', 'Required: ')}${missing.label}`);
      return;
    }
    guarded(async () => {
      await onSubmit(values, editRef);
      resetForm();
    });
  };

  const runAction = (a) => {
    if (a.fill) {
      setValues({ ...emptyValues(fields), ...a.fill });
      setEditRef(a.editRef || null);
      setError('');
      return;
    }
    const go = () => guarded(a.run);
    if (a.style === 'destructive') {
      appAlert(a.confirmTitle || T2('Biztosan?', 'Are you sure?'), a.confirmText || '', [
        { text: tr('Mégse'), style: 'cancel' },
        { text: a.text, style: 'destructive', onPress: go },
      ]);
    } else go();
  };

  const openRow = (r) => {
    const acts = r.actions || [];
    if (!acts.length) return;
    appAlert(r.title, r.sub || '', [
      ...acts.map((a) => ({ text: a.text, style: a.style, onPress: () => runAction(a) })),
      { text: tr('Mégse'), style: 'cancel' },
    ]);
  };

  const list = items ? rows(items) : [];
  return (
    <SetShell title={title} onClose={onClose} onRefresh={reload}>
      {!!intro && <Text style={[sharedStyles.setFooter, { marginHorizontal: 16, marginBottom: 12 }]}>{intro}</Text>}
      {items === null && <ActivityIndicator style={{ marginVertical: 16 }} color={C.soft} />}
      {!!loadErr && <Text style={[sharedStyles.formError, { paddingHorizontal: 30, marginBottom: 12 }]}>{loadErr}</Text>}
      {items !== null && (
        <SetGroup title={`${title} (${list.length})`}>
          {list.length === 0 ? (
            <View style={sharedStyles.setRow}>
              <Text style={[sharedStyles.setLabel, { width: undefined, flex: 1 }]}>{empty || T2('Nincs elem.', 'Nothing here.')}</Text>
            </View>
          ) : (
            list.map((r) => (
              <Btn key={r.key} style={sharedStyles.setRow} activeOpacity={0.6} onPress={() => openRow(r)} disabled={busy}>
                <Ionicons name={r.icon || 'ellipse-outline'} size={19} color={r.iconColor || ic(r.icon || 'ellipse-outline')} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.text, fontSize: 15, fontWeight: '600' }} numberOfLines={1}>{r.title}</Text>
                  {!!r.sub && <Text style={{ color: C.muted, fontSize: 12.5, marginTop: 2 }} numberOfLines={2}>{r.sub}</Text>}
                </View>
                {!!(r.actions && r.actions.length) && <Ionicons name="ellipsis-horizontal" size={17} color={C.muted} />}
              </Btn>
            ))
          )}
        </SetGroup>
      )}
      <SetGroup title={editRef ? editLabel || T2('Szerkesztés', 'Edit') : addLabel} footer={footer}>
        {fields.map((f) =>
          f.choice ? (
            <View key={f.k} style={[sharedStyles.setRow, { flexWrap: 'wrap' }]}>
              <Text style={sharedStyles.setLabel}>{f.label}</Text>
              <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {f.choice.map((o) => (
                  <Btn key={o.v} style={[styles.chip, values[f.k] === o.v && styles.chipOn]} onPress={() => set(f.k, o.v)} activeOpacity={0.7}>
                    <Text style={[styles.chipText, values[f.k] === o.v && { color: C.text }]}>{o.label}</Text>
                  </Btn>
                ))}
              </View>
            </View>
          ) : (
            <SetField
              key={f.k}
              label={f.label}
              value={String(values[f.k] === undefined ? '' : values[f.k])}
              onChangeText={(t) => set(f.k, t)}
              placeholder={f.placeholder}
              multiline={f.multiline}
              keyboardType={f.keyboardType}
              autoCapitalize="none"
            />
          )
        )}
        <Btn style={[sharedStyles.setRow, { justifyContent: 'center', opacity: busy ? 0.5 : 1 }]} onPress={submit} activeOpacity={0.6} disabled={busy}>
          {busy ? (
            <ActivityIndicator size="small" color={C.soft} />
          ) : (
            <>
              <Ionicons name={editRef ? 'checkmark' : 'add'} size={18} color={ic(editRef ? 'checkmark' : 'add')} />
              <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>{editRef ? T2('Mentés', 'Save') : addLabel}</Text>
            </>
          )}
        </Btn>
        {!!editRef && (
          <Btn style={[sharedStyles.setRow, { justifyContent: 'center' }]} onPress={resetForm} activeOpacity={0.6}>
            <Text style={{ color: C.muted, fontSize: 15, fontWeight: '600' }}>{T2('Szerkesztés elvetése', 'Cancel editing')}</Text>
          </Btn>
        )}
      </SetGroup>
      {!!error && <Text style={[sharedStyles.formError, { paddingHorizontal: 30, marginTop: -4, marginBottom: 16 }]}>{error}</Text>}
    </SetShell>
  );
}

const getPerms = () => [
  { v: 'pull', label: T2('Olvasás', 'Read') },
  { v: 'triage', label: 'Triage' },
  { v: 'push', label: T2('Írás', 'Write') },
  { v: 'maintain', label: T2('Karbantartó', 'Maintain') },
  { v: 'admin', label: 'Admin' },
];
const permOf = (c) => (c.role_name === 'write' ? 'push' : c.role_name === 'read' ? 'pull' : c.role_name) || 'push';

export function CollaboratorsScreen({ repo, token, onClose }) {
  const { owner, name } = repo;
  const load = useCallback(async () => {
    const [cs, inv] = await Promise.all([listCollaborators(owner, name, token), listInvitations(owner, name, token).catch(() => [])]);
    return [...cs.filter((c) => c.login.toLowerCase() !== owner.toLowerCase()).map((c) => ({ t: 'c', c })), ...inv.map((i) => ({ t: 'i', i }))];
  }, [owner, name, token]);
  const rows = (items) =>
    items.map((it) => {
      if (it.t === 'i') {
        const i = it.i;
        const who = (i.invitee && i.invitee.login) || '?';
        return {
          key: `i${i.id}`,
          icon: 'mail-outline',
          title: who,
          sub: `${T2('Meghívó függőben', 'Invitation pending')} · ${i.permissions}`,
          actions: [
            {
              text: T2('Meghívó visszavonása', 'Cancel invitation'),
              style: 'destructive',
              confirmText: who,
              run: () => cancelInvitation(owner, name, token, i.id),
            },
          ],
        };
      }
      const c = it.c;
      return {
        key: `c${c.login}`,
        icon: 'person-outline',
        title: c.login,
        sub: c.role_name || '',
        actions: [
          { text: T2('Jogosultság módosítása', 'Change permission'), fill: { user: c.login, permission: permOf(c) }, editRef: c },
          { text: T2('Eltávolítás', 'Remove'), style: 'destructive', confirmText: c.login, run: () => removeCollaborator(owner, name, token, c.login) },
        ],
      };
    });
  return (
    <ManageList
      title={T2('Munkatársak', 'Collaborators')}
      onClose={onClose}
      load={load}
      rows={rows}
      fields={[
        { k: 'user', label: T2('Felhasználó', 'Username'), placeholder: 'github-login', req: true },
        { k: 'permission', label: T2('Jogosultság', 'Permission'), choice: getPerms(), def: 'push' },
      ]}
      addLabel={T2('Meghívás', 'Invite')}
      onSubmit={(v) => addCollaborator(owner, name, token, v.user.trim().replace(/^@/, ''), v.permission)}
      footer={T2('Személyes repónál csak írási jogosultság adható; a szervezeti repóknál mind az öt szint. A meghívást a másik félnek el kell fogadnia.', 'Personal repos only support write access; organization repos support all five levels. The invitee has to accept the invitation.')}
      empty={T2('Még nincs munkatárs.', 'No collaborators yet.')}
    />
  );
}

const HOOK_EVENTS = (raw) =>
  String(raw || 'push')
    .split(/[\s,]+/)
    .filter(Boolean);

export function WebhooksScreen({ repo, token, onClose }) {
  const { owner, name } = repo;
  const load = useCallback(() => listHooks(owner, name, token), [owner, name, token]);
  const rows = (items) =>
    items.map((h) => ({
      key: String(h.id),
      icon: 'link-outline',
      title: (h.config && h.config.url) || `Hook #${h.id}`,
      sub: `${(h.events || []).join(', ')}${h.active ? '' : ` · ${T2('kikapcsolva', 'disabled')}`}`,
      actions: [
        {
          text: h.active ? T2('Kikapcsolás', 'Disable') : T2('Bekapcsolás', 'Enable'),
          run: () => patchHook(owner, name, token, h.id, { active: !h.active }),
        },
        { text: T2('Teszt (push esemény)', 'Test (push event)'), run: () => testHook(owner, name, token, h.id) },
        { text: T2('Törlés', 'Delete'), style: 'destructive', confirmText: (h.config && h.config.url) || '', run: () => deleteHook(owner, name, token, h.id) },
      ],
    }));
  return (
    <ManageList
      title="Webhooks"
      onClose={onClose}
      load={load}
      rows={rows}
      fields={[
        { k: 'url', label: 'URL', placeholder: 'https://', keyboardType: 'url', req: true },
        { k: 'secret', label: T2('Titok', 'Secret'), placeholder: T2('Opcionális', 'Optional') },
        { k: 'events', label: T2('Események', 'Events'), placeholder: 'push, pull_request', def: 'push' },
      ]}
      addLabel={T2('Webhook hozzáadása', 'Add webhook')}
      onSubmit={(v) => createHook(owner, name, token, { url: v.url.trim(), secret: v.secret.trim(), events: HOOK_EVENTS(v.events) })}
      footer={T2('Az események vesszővel elválasztva; az összes eseményhez: *', 'Comma-separated events; use * for all events.')}
      empty={T2('Még nincs webhook.', 'No webhooks yet.')}
    />
  );
}

export function KeysScreen({ repo, token, onClose }) {
  const { owner, name } = repo;
  const load = useCallback(() => listKeys(owner, name, token), [owner, name, token]);
  const rows = (items) =>
    items.map((k) => ({
      key: String(k.id),
      icon: 'key-outline',
      title: k.title,
      sub: `${k.read_only ? T2('csak olvasás', 'read-only') : T2('írási jog', 'write access')}${k.created_at ? ` · ${fmtDate(k.created_at)}` : ''}`,
      actions: [{ text: T2('Törlés', 'Delete'), style: 'destructive', confirmText: k.title, run: () => deleteKey(owner, name, token, k.id) }],
    }));
  return (
    <ManageList
      title={T2('Deploy kulcsok', 'Deploy keys')}
      onClose={onClose}
      load={load}
      rows={rows}
      fields={[
        { k: 'title', label: T2('Név', 'Title'), placeholder: 'CI server', req: true },
        { k: 'key', label: T2('Nyilvános kulcs', 'Public key'), placeholder: 'ssh-ed25519 AAAA…', multiline: true, req: true },
        { k: 'access', label: T2('Hozzáférés', 'Access'), choice: [{ v: 'ro', label: T2('Csak olvasás', 'Read-only') }, { v: 'rw', label: T2('Írás is', 'Read/write') }], def: 'ro' },
      ]}
      addLabel={T2('Kulcs hozzáadása', 'Add key')}
      onSubmit={(v) => createKey(owner, name, token, { title: v.title.trim(), key: v.key.trim(), readOnly: v.access !== 'rw' })}
      empty={T2('Még nincs deploy kulcs.', 'No deploy keys yet.')}
    />
  );
}

export function VariablesScreen({ repo, token, onClose }) {
  const { owner, name } = repo;
  const load = useCallback(() => listVariables(owner, name, token), [owner, name, token]);
  const rows = (items) =>
    items.map((v) => ({
      key: v.name,
      icon: 'code-slash-outline',
      title: v.name,
      sub: v.value,
      actions: [
        { text: T2('Érték módosítása', 'Edit value'), fill: { name: v.name, value: v.value }, editRef: v },
        { text: T2('Törlés', 'Delete'), style: 'destructive', confirmText: v.name, run: () => deleteVariable(owner, name, token, v.name) },
      ],
    }));
  return (
    <ManageList
      title={T2('Actions változók', 'Actions variables')}
      onClose={onClose}
      load={load}
      rows={rows}
      fields={[
        { k: 'name', label: T2('Név', 'Name'), placeholder: 'MY_VARIABLE', req: true },
        { k: 'value', label: T2('Érték', 'Value'), placeholder: T2('Érték', 'Value'), multiline: true, req: true },
      ]}
      addLabel={T2('Változó hozzáadása', 'Add variable')}
      onSubmit={(v, ref) =>
        ref ? updateVariable(owner, name, token, ref.name, v.value) : createVariable(owner, name, token, v.name.trim(), v.value)
      }
      intro={T2('A titkos értékek (secrets) kezeléséhez a GitHub titkosítást kér a kliens oldalon, ezért azokat az app nem kezeli; a változók nem titkosak, és olvashatók.', 'Secrets need client-side encryption, so the app does not manage them; variables are plain values and are readable.')}
      empty={T2('Még nincs változó.', 'No variables yet.')}
    />
  );
}

export function LabelsScreen({ repo, token, onClose }) {
  const { owner, name } = repo;
  const load = useCallback(() => listLabels(owner, name, token), [owner, name, token]);
  const rows = (items) =>
    items.map((l) => ({
      key: String(l.id || l.name),
      icon: 'pricetag',
      iconColor: `#${l.color || 'ededed'}`,
      title: l.name,
      sub: l.description || '',
      actions: [
        { text: T2('Szerkesztés', 'Edit'), fill: { lname: l.name, color: l.color || '', description: l.description || '' }, editRef: l },
        { text: T2('Törlés', 'Delete'), style: 'destructive', confirmText: l.name, run: () => deleteLabel(owner, name, token, l.name) },
      ],
    }));
  return (
    <ManageList
      title={T2('Címkék', 'Labels')}
      onClose={onClose}
      load={load}
      rows={rows}
      fields={[
        { k: 'lname', label: T2('Név', 'Name'), placeholder: 'bug', req: true },
        { k: 'color', label: T2('Szín', 'Color'), placeholder: 'ededed' },
        { k: 'description', label: T2('Leírás', 'Description'), placeholder: T2('Opcionális', 'Optional') },
      ]}
      addLabel={T2('Címke hozzáadása', 'Add label')}
      onSubmit={(v, ref) =>
        ref
          ? updateLabel(owner, name, token, ref.name, { new_name: v.lname.trim(), color: String(v.color || 'ededed').replace(/^#/, ''), description: v.description })
          : createLabel(owner, name, token, { lname: v.lname.trim(), color: v.color, description: v.description })
      }
      footer={T2('A szín hexa kód, # nélkül (pl. d73a4a).', 'Color is a hex code without # (e.g. d73a4a).')}
      empty={T2('Még nincs címke.', 'No labels yet.')}
    />
  );
}

const styles = themedStyles(() => ({
  chip: { backgroundColor: C.btn, ...GLASS, borderRadius: SQ, paddingHorizontal: 11, paddingVertical: 6 },
  chipOn: { backgroundColor: 'rgba(56,139,253,0.25)' },
  chipText: { color: C.soft, fontSize: 13, fontWeight: '600' },
}));
