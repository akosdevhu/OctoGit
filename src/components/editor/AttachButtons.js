import React, { useState, useRef, useEffect } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from '../AppAlert';
import { Btn } from '../ui/Btn';
import { T2, tr } from '../../i18n/index';
import { uploadAttachment } from '../../services/attachments';
import { pickFiles, pickImages } from '../../services/pickers';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { ic } from '../../theme/icons';
import { themedStyles } from '../../theme/theme';
import { withDetail } from '../../utils/errors';

const IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp'];

// Fájl- és képfeltöltő gombpár (mint a kiadás szerkesztőjében).
//   target  : { owner, name, token, canPush, isPrivate }
//   onAdd   : minden sikeres feltöltés után hívódik ({ name, url, md })
//   onBusy  : +1 a feltöltés indulásakor, -1 a végén
//   accept  : az issue-sablon „accept” listája, pl. ".png,.jpg,.log"
export function AttachButtons({ target, onAdd, onBusy, accept }) {
  const [progress, setProgress] = useState('');
  const [err, setErr] = useState('');
  const alive = useRef(true);
  const agreed = useRef(false);
  const running = useRef(false);
  const addRef = useRef(onAdd);
  addRef.current = onAdd;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const exts = String(accept || '')
    .toLowerCase()
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  const allowed = (n) => !exts.length || exts.some((x) => String(n || '').toLowerCase().endsWith(x));
  const showImages = !exts.length || exts.some((x) => IMAGE_EXTS.includes(x));

  // Írási jog nélkül a fájl nyilvános helyre kerül, ezt előre jóvá kell hagyni.
  const confirmPublic = () =>
    target.canPush || agreed.current
      ? Promise.resolve(true)
      : new Promise((resolve) => {
          appAlert(
            T2('Nyilvános feltöltés', 'Public upload'),
            (target.isPrivate ? T2('Figyelem: ez a repó privát. ', 'Note: this repo is private. ') : '') +
              T2(
                'Ehhez a repóhoz nincs írási jogod, ezért a fájl a saját, nyilvános octogit-attachments repódba kerül, ahol bárki láthatja.',
                'You can’t write to this repo, so the file goes to your own public octogit-attachments repo, where anyone can see it.'
              ),
            [
              { text: tr('Mégse'), style: 'cancel', onPress: () => resolve(false) },
              {
                text: T2('Feltöltés', 'Upload'),
                onPress: () => {
                  agreed.current = true;
                  resolve(true);
                },
              },
            ]
          );
        });

  const pick = (images) => async () => {
    if (running.current) return;
    setErr('');
    if (!target.token) {
      setErr(T2('Demó módban nem lehet fájlt feltölteni.', 'You can’t upload files in demo mode.'));
      return;
    }
    if (!(await confirmPublic())) return;
    let list;
    try {
      list = images ? await pickImages() : await pickFiles();
    } catch (e) {
      setErr(
        e && e.message === 'noperm'
          ? T2('Nincs engedély a fotókhoz. Engedélyezd a beállításokban.', 'No permission for photos. Allow it in settings.')
          : T2('Nem sikerült a kiválasztás.', 'Couldn’t pick the files.')
      );
      return;
    }
    if (!list.length || !alive.current) return;
    const ok = list.filter((f) => allowed(f.name));
    if (ok.length < list.length) setErr(`${T2('Ez a mező csak ilyen fájlt fogad', 'This field only accepts')}: ${exts.join(', ')}`);
    if (!ok.length) return;
    running.current = true;
    onBusy && onBusy(1);
    try {
      for (let i = 0; i < ok.length && alive.current; i++) {
        setProgress(`${tr('Feltöltés')} ${i + 1}/${ok.length}…`);
        const done = await uploadAttachment(target, ok[i]);
        if (alive.current) addRef.current(done);
      }
    } catch (e) {
      if (alive.current) setErr(e && e.status ? withDetail(e) : (e && e.message) || T2('A feltöltés nem sikerült.', 'Upload failed.'));
    } finally {
      running.current = false;
      onBusy && onBusy(-1);
      if (alive.current) setProgress('');
    }
  };

  return (
    <View>
      <View style={styles.row}>
        <Btn style={[sharedStyles.cmpDrop, styles.btn, !!progress && { opacity: 0.5 }]} onPress={pick(false)}>
          <Ionicons name="document-attach-outline" size={24} color={ic('document-attach-outline')} />
          <Text style={sharedStyles.cmpDropText}>{tr('Fájlok')}</Text>
        </Btn>
        {showImages && (
          <Btn style={[sharedStyles.cmpDrop, styles.btn, !!progress && { opacity: 0.5 }]} onPress={pick(true)}>
            <Ionicons name="image-outline" size={24} color={ic('image-outline')} />
            <Text style={sharedStyles.cmpDropText}>{tr('Képek')}</Text>
          </Btn>
        )}
      </View>
      {!!progress && (
        <View style={styles.progress}>
          <ActivityIndicator size="small" color={C.muted} />
          <Text style={sharedStyles.cmpHint}>{progress}</Text>
        </View>
      )}
      {!!err && <Text style={sharedStyles.formError}>{err}</Text>}
    </View>
  );
}

const styles = themedStyles(() => ({
  row: { flexDirection: 'row', gap: 10, marginTop: 8 },
  btn: { flex: 1, marginTop: 0, marginBottom: 0, paddingVertical: 12 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 8 },
}));
