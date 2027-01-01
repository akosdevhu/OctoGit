import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { tr } from '../i18n/index';
import { MiniMd } from '../markdown/renderBlocks';
import { sharedStyles } from '../styles/shared';
import { C, SQ } from '../theme/colors';
import { ic } from '../theme/icons';
import { fmt, fmtDate, fmtSize } from '../utils/format';
import { openExternal } from '../utils/links';
import { encPath } from '../utils/path';
import { noBorders, themedStyles } from '../theme/theme';
import { useGo } from '../navigation/ghNav';
import { GlassCard } from './glass/GlassCard';

function RelBadges({ r, latest }) {
  return (
    <>
      {latest && (
        <View style={[styles.relBadge, { borderColor: C.green }]}>
          <Text style={[styles.relBadgeText, { color: C.green }]}>{tr('Legújabb')}</Text>
        </View>
      )}
      {!!r.prerelease && (
        <View style={[styles.relBadge, { borderColor: C.orange }]}>
          <Text style={[styles.relBadgeText, { color: C.orange }]}>{tr('Előzetes')}</Text>
        </View>
      )}
      {!!r.draft && (
        <View style={styles.relBadge}>
          <Text style={styles.relBadgeText}>{tr('Piszkozat')}</Text>
        </View>
      )}
    </>
  );
}

const relMetaText = (r) => [r.tag_name, fmtDate(r.published_at || r.created_at)].filter(Boolean).join('  ·  ');

const relDownloads = (r) => (r.assets || []).reduce((s, a) => s + (a.download_count || 0), 0);

export function ReleaseRow({ r, latest, first, open, onPress }) {
  const go = useGo();
  const author = r.author && r.author.login;
  return (
    <Btn style={[styles.relRow, !first && styles.relRowTop]} onPress={onPress}>
      <View style={{ flex: 1 }}>
        <View style={styles.relNameRow}>
          <Text style={styles.relName} numberOfLines={2}>{r.name || r.tag_name}</Text>
          <RelBadges r={r} latest={latest} />
        </View>
        <View style={styles.relMetaRow}>
          <Text style={[styles.relMeta, { marginTop: 0, flexShrink: 1 }]} numberOfLines={1}>
            {relMetaText(r)}
            {!!author && (
              <>
                {'  ·  '}
                <Text onPress={go.user(author)}>{author}</Text>
              </>
            )}
          </Text>
          <View style={styles.relDl}>
            <Ionicons name="download-outline" size={13} color={C.muted} />
            <Text style={styles.relDlText}>{fmt(relDownloads(r))}</Text>
          </View>
        </View>
      </View>
      <Ionicons name={open ? 'chevron-down' : 'chevron-forward'} size={16} color={C.muted} />
    </Btn>
  );
}

export function ReleasesBox({ releases, latest, onAll, onOpen, style }) {
  const cur = latest || releases[0];
  return (
    <GlassCard noShine rimInside as={View} style={[sharedStyles.relBox, style]}>
      <Btn style={sharedStyles.relHead} onPress={onAll}>
        <Ionicons name="pricetag-outline" size={17} color={ic('pricetag-outline')} />
        <Text style={sharedStyles.relTitle}>{tr('Kiadások')}</Text>
        <View style={sharedStyles.relCount}>
          <Text style={sharedStyles.relCountText}>{releases.length}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <Ionicons name="chevron-forward" size={16} color={C.muted} />
      </Btn>
      {!!cur && noBorders() && <View style={styles.relDivider} />}
      {!!cur && <ReleaseRow r={cur} latest={!!latest && latest.id === cur.id} first={false} onPress={() => onOpen(cur.id)} />}
    </GlassCard>
  );
}

export function ReleaseDetail({ r, latest, repoUrl, ctx, hideHead, onEdit }) {
  const assets = r.assets || [];
  const tag = encPath(r.tag_name || '');
  const row = (key, icon, label, size, url) => (
    <Btn key={key} style={styles.relAsset} onPress={() => openExternal(url)}>
      <Ionicons name={icon} size={18} color={ic(icon)} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.relAssetName, { flex: 0 }]}>{label}</Text>
        {!!size && <Text style={[sharedStyles.relAssetSize, { maxWidth: '100%', marginTop: 3 }]}>{size}</Text>}
      </View>
      <Ionicons name="download-outline" size={17} color={ic('download-outline')} />
    </Btn>
  );
  return (
    <View style={{ padding: 14 }}>
      {!!onEdit && (
        <Btn style={styles.relEditBtn} onPress={onEdit}>
          <Ionicons name="create-outline" size={16} color={ic('create-outline')} />
          <Text style={styles.relEditText}>{tr('Kiadás szerkesztése')}</Text>
        </Btn>
      )}
      {!hideHead && (
        <View>
          <View style={styles.relNameRow}>
            <Text style={styles.relName}>{r.name || r.tag_name}</Text>
            <RelBadges r={r} latest={latest} />
          </View>
          <Text style={styles.relMeta}>{relMetaText(r)}</Text>
        </View>
      )}
      {!!(r.body && r.body.trim()) && (
        <View style={sharedStyles.relNotes}>
          <MiniMd text={String(r.body || '').slice(0, 20000)} ctx={ctx} />
        </View>
      )}
      <Text style={styles.relFiles}>{tr('Fájlok')}</Text>
      <View style={styles.relAssets}>
        {assets.map((a) =>
          row(
            `a${a.id}`,
            'cube-outline',
            a.name,
            [fmtSize(a.size || 0), fmtDate(a.updated_at), `${a.download_count || 0} letöltés`].filter(Boolean).join('  ·  '),
            a.browser_download_url
          )
        )}
        {!r.draft && !!r.tag_name && row('zip', 'document-outline', tr('Forráskód (zip)'), '', `${repoUrl}/archive/refs/tags/${tag}.zip`)}
        {!r.draft && !!r.tag_name && row('tar', 'document-outline', tr('Forráskód (tar.gz)'), '', `${repoUrl}/archive/refs/tags/${tag}.tar.gz`)}
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  relEditBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.gray, borderRadius: SQ, paddingVertical: 10, marginBottom: 12 },
  relEditText: { color: C.text, fontSize: 14, fontWeight: '700' },
  relName: { color: C.text, fontSize: 16, fontWeight: '800', flexShrink: 1, marginRight: 8 },
  relBadge: { borderWidth: 1, borderColor: C.muted, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 1, marginRight: 6 },
  relBadgeText: { color: C.muted, fontSize: 11, fontWeight: '700' },
  relMeta: { color: C.muted, fontSize: 12.5, marginTop: 6 },
  relFiles: { color: C.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginTop: 14, marginBottom: 6 },
  relAssets: { borderWidth: 1, borderColor: C.gray, borderRadius: 12, overflow: 'hidden' },
  relAsset: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: 1, borderColor: C.gray },
  relAssetName: { flex: 1, color: C.text, fontSize: 14, fontWeight: '600' },
  relRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14 },
  relRowTop: { borderTopWidth: 1, borderColor: C.gray },
  relMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  relDl: { flexDirection: 'row', alignItems: 'center', gap: 3, marginLeft: 10 },
  relDlText: { color: C.muted, fontSize: 12.5, fontWeight: '600' },
  relNameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  // Material 3: a keretek ki vannak szedve, ezért a fejléc és a legújabb kiadás közé külön elválasztó kerül (M3 inset divider, outline variant).
  relDivider: { height: 1, backgroundColor: C.mdBorder, marginHorizontal: 14 },
}));