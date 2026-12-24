import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, ScrollView, ActivityIndicator, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppModal as Modal, GlassPortal, useGlassStage } from './glass/GlassLayer';
import { LiquidPanel, PANEL_GLASS } from './glass/LiquidShine';
import { Btn } from './ui/Btn';
import { T2 } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { themedStyles, partKit } from '../theme/theme';

// Áthelyezés mappaválasztóval: koppintással kell a mappába lépni, útvonalat nem kell gépelni.
export function MoveDialog({ path, loadDirs, onClose, onSubmit }) {
  const parts = path.split('/');
  const fileName = parts.pop();
  const startDir = parts.join('/');
  const [dir, setDir] = useState(startDir);
  const [fileNameNew, setFileNameNew] = useState(fileName);
  const [dirs, setDirs] = useState(null); // null = töltés
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [made, setMade] = useState([]); // új mappák teljes útvonala (az áthelyezéskor jönnek létre)
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [err, setErr] = useState('');
  const cache = useRef({});
  const { height } = useWindowDimensions();
  const stage = useGlassStage();
  const glass = PANEL_GLASS && !!stage && partKit('dialog') === 'liquidglass';

  const join = (d, n) => (d ? `${d}/${n}` : n);
  const isNew = (d) => made.some((m) => d === m || d.startsWith(`${m}/`));

  useEffect(() => {
    let alive = true;
    setFailed(false);
    // A még nem létező mappát nem kérjük le.
    const known = isNew(dir) ? [] : cache.current[dir];
    if (known) {
      setDirs(known);
      return undefined;
    }
    setDirs(null);
    // Ha a lista lekérése bármiért elhasal, az ablakban jelenjen meg, ne dőljön el az app.
    Promise.resolve()
      .then(() => loadDirs(dir))
      .then((list) => {
        cache.current[dir] = list;
        if (alive) setDirs(list);
      })
      .catch((e) => {
        console.warn('Mappalista hiba:', e);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [dir, retry]);

  const go = (d) => {
    setDir(d);
    setAdding(false);
    setErr('');
  };
  const up = () => go(dir.split('/').slice(0, -1).join('/'));
  const back = () => (dir ? up() : onClose());

  const validName = (n) => !!n && n !== '.' && n !== '..' && !/[\\/]/.test(n);

  const addFolder = () => {
    const n = newName.trim();
    if (!validName(n)) {
      setErr(T2('Érvénytelen mappanév.', 'Invalid folder name.'));
      return;
    }
    const full = join(dir, n);
    if (!(dirs || []).includes(n)) setMade((m) => (m.includes(full) ? m : [...m, full]));
    setNewName('');
    go(full);
  };

  const target = join(dir, fileNameNew.trim());
  const same = target === path;
  const submit = () => {
    if (!validName(fileNameNew.trim())) {
      setErr(T2('Érvénytelen fájlnév.', 'Invalid file name.'));
      return;
    }
    if (!same) onSubmit(target);
  };

  const shownDirs = [
    ...new Set([
      ...(dirs || []),
      ...made.filter((m) => m.split('/').slice(0, -1).join('/') === dir).map((m) => m.split('/').pop()),
    ]),
  ];

  const row = (key, icon, label, onPress, chevron) => (
    <Btn key={key} style={styles.row} onPress={onPress}>
      <Ionicons name={icon} size={19} color={C.soft} />
      <Text style={styles.rowText} numberOfLines={1}>{label}</Text>
      {chevron && <Ionicons name="chevron-forward" size={15} color={C.muted} />}
    </Btn>
  );

  const content = (
    <View style={styles.back}>
      <View style={[styles.card, glass && styles.cardGlass]}>
        {glass && <LiquidPanel r={22} />}
        <Text style={styles.title} numberOfLines={1}>{T2('Hova tegyük?', 'Where to move it?')}</Text>
        <Text style={styles.hint}>
          {T2('Koppints egy mappára, majd nyomd meg az „Áthelyezés ide” gombot.', 'Tap a folder, then press “Move here”.')}
        </Text>
        <Text style={styles.where} numberOfLines={2}>
          {T2('Most itt vagy: ', 'You are in: ')}
          {dir || T2('főmappa', 'root folder')}
        </Text>
        <ScrollView style={{ maxHeight: Math.max(120, height * 0.3) }} keyboardShouldPersistTaps="handled">
          {!!dir && row('..', 'arrow-up-outline', T2('Vissza egy szinttel', 'Up one level'), up)}
          {dirs === null && !failed && <ActivityIndicator color={C.muted} style={{ marginVertical: 12 }} />}
          {failed && row('retry', 'refresh-outline', T2('Nem sikerült betölteni. Újra', 'Could not load. Retry'), () => setRetry((n) => n + 1))}
          {dirs !== null && !failed && shownDirs.map((n) => row(`d:${n}`, 'folder-outline', n, () => go(join(dir, n)), true))}
          {!adding && row('new', 'add-circle-outline', T2('Új mappa', 'New folder'), () => setAdding(true))}
        </ScrollView>
        {adding && (
          <View style={styles.newRow}>
            <TextInput
              style={[sharedStyles.commitInput, styles.newInput]}
              value={newName}
              onChangeText={(t) => {
                setNewName(t);
                setErr('');
              }}
              placeholder={T2('Mappa neve', 'Folder name')}
              placeholderTextColor={C.muted}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              selectionColor={C.soft}
              onSubmitEditing={addFolder}
            />
            <Btn style={[styles.btn, styles.okBtn]} onPress={addFolder}>
              <Text style={styles.btnText}>OK</Text>
            </Btn>
          </View>
        )}
        <Text style={styles.label}>{T2('Fájlnév (átírhatod)', 'File name (you can change it)')}</Text>
        <TextInput
          style={sharedStyles.commitInput}
          value={fileNameNew}
          onChangeText={(t) => {
            setFileNameNew(t);
            setErr('');
          }}
          autoCapitalize="none"
          autoCorrect={false}
          selectionColor={C.soft}
        />
        {!!err && <Text style={styles.err}>{err}</Text>}
        <View style={styles.btns}>
          <Btn style={styles.btn} onPress={onClose}>
            <Text style={styles.btnText}>{T2('Mégse', 'Cancel')}</Text>
          </Btn>
          <Btn style={[styles.btn, same && { opacity: 0.4 }]} onPress={submit} disabled={same}>
            <Text style={styles.btnText}>{T2('Áthelyezés ide', 'Move here')}</Text>
          </Btn>
        </View>
      </View>
    </View>
  );

  if (glass) return <GlassPortal onBack={back}>{content}</GlassPortal>;
  return (
    <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={back}>
      {content}
    </Modal>
  );
}

const styles = themedStyles(() => ({
  // Fentre igazítva, hogy a billentyűzet ne takarja el.
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', paddingHorizontal: 24, paddingTop: 60 },
  card: { width: '100%', maxWidth: 380, backgroundColor: C.card, borderRadius: 22, borderWidth: 1, borderColor: C.gray, padding: 18 },
  cardGlass: { backgroundColor: 'transparent', borderWidth: 0 },
  title: { color: C.text, fontSize: 18, fontWeight: '700' },
  hint: { color: C.muted, fontSize: 12.5, lineHeight: 17, marginTop: 8, marginBottom: 12 },
  where: { color: C.text, fontSize: 13.5, fontWeight: '700', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingHorizontal: 6 },
  rowText: { flex: 1, color: C.text, fontSize: 15, fontWeight: '600' },
  newRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  newInput: { flex: 1, marginBottom: 0 },
  okBtn: { flex: 0, paddingHorizontal: 18 },
  label: { color: C.muted, fontSize: 12.5, marginTop: 12, marginBottom: 6 },
  err: { color: C.red, fontSize: 13, marginBottom: 10 },
  btns: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, borderRadius: 12, backgroundColor: C.gray },
  btnText: { color: C.text, fontSize: 15, fontWeight: '700' },
}));
