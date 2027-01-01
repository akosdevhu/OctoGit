import React, { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SetGroup, SetShell } from '../../components/SettingsParts';
import { Btn } from '../../components/ui/Btn';
import { FluidSwitch } from '../../components/ui/FluidSwitch';
import { T2 } from '../../i18n/index';
import {
  adminErr,
  createPages,
  deletePages,
  deleteProtection,
  getPages,
  getProtection,
  putProtection,
  updatePages,
} from '../../services/repoAdmin';
import { sharedStyles } from '../../styles/shared';
import { C, GLASS, SQ } from '../../theme/colors';
import { ic } from '../../theme/icons';
import { themedStyles } from '../../theme/theme';
import { openExternal } from '../../utils/links';
import { HeadTextBtn, headHeight } from '../../components/glass/GlassTop';

function Chips({ options, value, onChange, disabled }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 14, paddingVertical: 10 }}>
      {options.map((o) => (
        <Btn key={o} style={[styles.chip, value === o && styles.chipOn, disabled && { opacity: 0.5 }]} onPress={() => onChange(o)} disabled={disabled} activeOpacity={0.7}>
          <Text style={[styles.chipText, value === o && { color: C.text }]} numberOfLines={1}>{o}</Text>
        </Btn>
      ))}
    </ScrollView>
  );
}

const SaveBtn = ({ busy, off, onPress }) => (
  <View style={[sharedStyles.setTopBtn, { minWidth: 92, alignItems: 'flex-end', height: headHeight() }]}>
    <HeadTextBtn style={styles.saveBtn} off={off} onPress={onPress} activeOpacity={0.8}>
      {busy ? <ActivityIndicator size="small" color={C.accent} /> : <Text style={styles.saveBtnText}>{T2('Mentés', 'Save')}</Text>}
    </HeadTextBtn>
  </View>
);

const sw = (label, value, onChange, off) => (
  <View style={sharedStyles.setRow}>
    <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{label}</Text>
    <FluidSwitch value={value} onValueChange={onChange} disabled={off} />
  </View>
);

const DEF_PROT = { reviews: false, count: 1, admins: false, linear: false, noForce: true, noDelete: true, convo: false };

export function ProtectionScreen({ repo, token, branches, defaultBranch, onClose }) {
  const { owner, name } = repo;
  const list = branches && branches.length ? branches : [defaultBranch || 'main'];
  const [branch, setBranch] = useState(defaultBranch && list.includes(defaultBranch) ? defaultBranch : list[0]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [prot, setProt] = useState(false);
  const [f, setF] = useState(DEF_PROT);
  const rawRef = useRef(null);
  const wasProt = useRef(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    setNote('');
    getProtection(owner, name, token, branch).then((r) => {
      if (!alive) return;
      rawRef.current = null;
      if (r.ok && r.data) {
        const d = r.data;
        rawRef.current = d;
        wasProt.current = true;
        setProt(true);
        const rv = d.required_pull_request_reviews;
        setF({
          reviews: !!rv,
          count: (rv && rv.required_approving_review_count) || 1,
          admins: !!(d.enforce_admins && d.enforce_admins.enabled),
          linear: !!(d.required_linear_history && d.required_linear_history.enabled),
          noForce: !(d.allow_force_pushes && d.allow_force_pushes.enabled),
          noDelete: !(d.allow_deletions && d.allow_deletions.enabled),
          convo: !!(d.required_conversation_resolution && d.required_conversation_resolution.enabled),
        });
      } else {
        wasProt.current = false;
        setProt(false);
        setF(DEF_PROT);
        if (r.status === 403) {
          setNote(T2('Az ágvédelem ennél a repónál nem érhető el (privát repóhoz fizetős csomag kell), vagy a tokenedből hiányzik a jogosultság.', 'Branch protection is not available for this repo (private repos need a paid plan), or your token lacks the permission.'));
        } else if (r.status && r.status !== 404) {
          setNote(adminErr({ status: r.status }, T2('Nem sikerült betölteni.', 'Could not load.')));
        }
      }
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [owner, name, token, branch]);

  const set = (k) => (v) => {
    setF((cur) => ({ ...cur, [k]: v }));
    setError('');
  };

  const save = async () => {
    if (busy || loading) return;
    setBusy(true);
    setError('');
    try {
      if (!prot) {
        if (wasProt.current) await deleteProtection(owner, name, token, branch);
      } else {
        const d = rawRef.current || {};
        const rv = d.required_pull_request_reviews || {};
        const sc = d.required_status_checks;
        const rs = d.restrictions;
        await putProtection(owner, name, token, branch, {
          // A már meglévő, itt nem szerkesztett szabályokat (státusz ellenőrzések, korlátozások) változatlanul visszaküldjük.
          required_status_checks: sc ? { strict: !!sc.strict, contexts: sc.contexts || [] } : null,
          enforce_admins: f.admins,
          required_pull_request_reviews: f.reviews
            ? {
                required_approving_review_count: f.count,
                dismiss_stale_reviews: !!rv.dismiss_stale_reviews,
                require_code_owner_reviews: !!rv.require_code_owner_reviews,
              }
            : null,
          restrictions: rs
            ? { users: (rs.users || []).map((u) => u.login), teams: (rs.teams || []).map((t) => t.slug), apps: (rs.apps || []).map((a) => a.slug) }
            : null,
          required_linear_history: f.linear,
          allow_force_pushes: !f.noForce,
          allow_deletions: !f.noDelete,
          required_conversation_resolution: f.convo,
        });
      }
      onClose();
    } catch (e) {
      setError(adminErr(e, T2('Nem sikerült menteni.', 'Could not save.')));
      setBusy(false);
    }
  };

  const off = busy || loading || (!!note && !prot);
  return (
    <SetShell title={T2('Ágvédelem', 'Branch protection')} onClose={onClose} right={<SaveBtn busy={busy} off={off} onPress={save} />}>
      <SetGroup title={T2('Ág', 'Branch')}>
        <Chips options={list} value={branch} onChange={setBranch} disabled={busy} />
      </SetGroup>
      {loading && <ActivityIndicator style={{ marginVertical: 16 }} color={C.soft} />}
      {!!note && <Text style={[sharedStyles.setFooter, { marginHorizontal: 16, marginBottom: 12 }]}>{note}</Text>}
      {!loading && (
        <>
          <SetGroup title={T2('Szabályok', 'Rules')} footer={T2('A bekapcsolt védelem csak a kiválasztott ágra vonatkozik. A GitHubon beállított további szabályok (státusz ellenőrzések, korlátozások) mentéskor megmaradnak.', 'Protection only applies to the selected branch. Other rules set on GitHub (status checks, restrictions) are kept when you save.')}>
            {sw(T2('Ág védelme', 'Protect this branch'), prot, setProt, off && !prot ? true : busy)}
            {prot && sw(T2('Pull request kötelező', 'Require a pull request'), f.reviews, set('reviews'), busy)}
            {prot && f.reviews && (
              <View style={sharedStyles.setRow}>
                <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{T2('Szükséges jóváhagyások', 'Required approvals')}</Text>
                <Btn style={styles.step} onPress={() => set('count')(Math.max(0, f.count - 1))} disabled={busy}>
                  <Ionicons name="remove" size={18} color={ic('remove')} />
                </Btn>
                <Text style={{ color: C.text, fontSize: 16, fontWeight: '700', minWidth: 18, textAlign: 'center' }}>{f.count}</Text>
                <Btn style={styles.step} onPress={() => set('count')(Math.min(6, f.count + 1))} disabled={busy}>
                  <Ionicons name="add" size={18} color={ic('add')} />
                </Btn>
              </View>
            )}
            {prot && sw(T2('Az adminokra is vonatkozik', 'Include administrators'), f.admins, set('admins'), busy)}
            {prot && sw(T2('Lineáris előzmény kötelező', 'Require linear history'), f.linear, set('linear'), busy)}
            {prot && sw(T2('Beszélgetések lezárása kötelező', 'Require conversation resolution'), f.convo, set('convo'), busy)}
            {prot && sw(T2('Force push tiltása', 'Block force pushes'), f.noForce, set('noForce'), busy)}
            {prot && sw(T2('Az ág törlésének tiltása', 'Block branch deletion'), f.noDelete, set('noDelete'), busy)}
          </SetGroup>
        </>
      )}
      {!!error && <Text style={[sharedStyles.formError, { paddingHorizontal: 30, marginBottom: 16 }]}>{error}</Text>}
    </SetShell>
  );
}

export function PagesScreen({ repo, token, branches, defaultBranch, onClose }) {
  const { owner, name } = repo;
  const list = branches && branches.length ? branches : [defaultBranch || 'main'];
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [on, setOn] = useState(false);
  const existed = useRef(false);
  const [branch, setBranch] = useState(defaultBranch && list.includes(defaultBranch) ? defaultBranch : list[0]);
  const [dir, setDir] = useState('/');
  const [url, setUrl] = useState('');

  useEffect(() => {
    let alive = true;
    getPages(owner, name, token).then((r) => {
      if (!alive) return;
      if (r.ok && r.data) {
        existed.current = true;
        setOn(true);
        setUrl(r.data.html_url || '');
        if (r.data.source) {
          if (r.data.source.branch) setBranch(r.data.source.branch);
          if (r.data.source.path) setDir(r.data.source.path);
        }
      } else if (r.status === 403) {
        setNote(T2('A GitHub Pages ennél a repónál nem érhető el (privát repóhoz fizetős csomag kell).', 'GitHub Pages is not available for this repo (private repos need a paid plan).'));
      }
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [owner, name, token]);

  const save = async () => {
    if (busy || loading) return;
    setBusy(true);
    setError('');
    try {
      if (on && !existed.current) await createPages(owner, name, token, branch, dir);
      else if (on) await updatePages(owner, name, token, branch, dir);
      else if (existed.current) await deletePages(owner, name, token);
      onClose();
    } catch (e) {
      setError(adminErr(e, T2('Nem sikerült menteni.', 'Could not save.')));
      setBusy(false);
    }
  };

  const off = busy || loading || !!note;
  return (
    <SetShell title="GitHub Pages" onClose={onClose} right={<SaveBtn busy={busy} off={off} onPress={save} />}>
      {loading && <ActivityIndicator style={{ marginVertical: 16 }} color={C.soft} />}
      {!!note && <Text style={[sharedStyles.setFooter, { marginHorizontal: 16, marginBottom: 12 }]}>{note}</Text>}
      {!loading && (
        <>
          <SetGroup title={T2('Közzététel', 'Publishing')}>
            {sw(T2('Pages bekapcsolva', 'Pages enabled'), on, setOn, off)}
            {!!url && on && (
              <Btn style={sharedStyles.setRow} onPress={() => openExternal(url)} activeOpacity={0.6}>
                <Text style={{ color: C.accent, fontSize: 14, flex: 1 }} numberOfLines={1}>{url}</Text>
                <Ionicons name="open-outline" size={17} color={C.muted} />
              </Btn>
            )}
          </SetGroup>
          {on && (
            <>
              <SetGroup title={T2('Forrás ág', 'Source branch')}>
                <Chips options={list} value={branch} onChange={setBranch} disabled={off} />
              </SetGroup>
              <SetGroup title={T2('Mappa', 'Folder')} footer={T2('A GitHub Pages csak a gyökérből (/) vagy a /docs mappából tud közzétenni.', 'GitHub Pages can only publish from the root (/) or the /docs folder.')}>
                <Chips options={['/', '/docs']} value={dir} onChange={setDir} disabled={off} />
              </SetGroup>
            </>
          )}
        </>
      )}
      {!!error && <Text style={[sharedStyles.formError, { paddingHorizontal: 30, marginBottom: 16 }]}>{error}</Text>}
    </SetShell>
  );
}

const styles = themedStyles(() => ({
  saveBtn: { backgroundColor: C.btn, ...GLASS, borderRadius: SQ, paddingHorizontal: 16, height: 40, minWidth: 76, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: C.green, fontSize: 15, lineHeight: 18, fontWeight: '700', textAlign: 'center', textAlignVertical: 'center', includeFontPadding: false },
  chip: { backgroundColor: C.btn, ...GLASS, borderRadius: SQ, paddingHorizontal: 12, paddingVertical: 7, maxWidth: 220 },
  chipOn: { backgroundColor: 'rgba(56,139,253,0.25)' },
  chipText: { color: C.soft, fontSize: 13, fontWeight: '600' },
  step: { backgroundColor: C.btn, ...GLASS, borderRadius: SQ, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
}));
