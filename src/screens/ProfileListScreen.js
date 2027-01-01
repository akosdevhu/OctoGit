import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, FlatList, ActivityIndicator, Platform, StatusBar } from 'react-native';
import { SlideModal, withSlide } from '../components/PageModal';
import { Ionicons } from '@expo/vector-icons';
import { GhAvatar } from '../components/GhAvatar';
import { RepoCard } from '../components/RepoCard';
import { Btn } from '../components/ui/Btn';
import { EmptyText } from '../components/ui/EmptyText';
import { REPOS } from '../data/mock';
import { T2, tr } from '../i18n/index';
import { GhLinkContext } from '../navigation/ghLinkContext';
import { ghGet } from '../services/githubApi';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { themedStyles } from '../theme/theme';
import { errText } from '../utils/errors';
import { fmt, fmtDate } from '../utils/format';
import { OwnerScreen } from './OwnerScreen';
import { RepoScreen } from './RepoScreen';
import { MetaItem } from '../components/ui/MetaItem';
import { GhHost, useGo } from '../navigation/ghNav';
import { openExternal } from '../utils/links';
import { Wallpaper } from '../components/Wallpaper';
import { GlassCard } from '../components/glass/GlassCard';
import { BounceScroll } from '../components/glass/BounceScroll';
import { ListBackdrop } from '../components/glass/ListBackdrop';
import { GlassTop, glassTopHeight, liquidHead, useBackdropName } from '../components/glass/GlassTop';

const PER = 30;

// Bemutató módban (token nélkül) minta emberek.
const demoPeople = (count) =>
  ['octocat', 'mona', 'hubot', 'gaearon', 'torvalds'].slice(0, count).map((login, i) => ({ id: `demo-${i}`, login, type: 'User' }));

const toRepo = (r, login) => ({
  id: String(r.id),
  owner: (r.owner && r.owner.login) || login,
  name: r.name,
  desc: r.description || '',
  lang: r.language || '–',
  stars: r.stargazers_count || 0,
  forks: r.forks_count || 0,
  updated: fmtDate(r.pushed_at || r.updated_at),
  isPrivate: !!r.private,
  url: r.html_url,
});

// A profil statisztikáiból nyíló lista (és a repó csillagozóinak listája).
//   kind : 'repos' | 'followers' | 'following' | 'stargazers' | 'forks' | 'branches'
//   user : akinek a profilját nézzük ({ login, followers, following, type }); csillagozóknál, forkolóknál és ágaknál nem kell
//   repo : csak 'stargazers', 'forks' és 'branches' esetén: { owner, name }
//   defaultBranch : csak 'branches' esetén, az alapértelmezett ág neve (megjelöljük a listában)
//   own  : a saját profilod-e (csak ekkor látszanak a privát repók)
function ProfileListScreenBase({ kind, user, repo, own, defaultBranch, onClose }) {
  const { token, starredSet, onToggleStar } = React.useContext(GhLinkContext);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openRepo, setOpenRepo] = useState(null);
  const [openUser, setOpenUser] = useState(null);
  const page = useRef(0);
  const more = useRef(true);
  const busy = useRef(false);
  const alive = useRef(true);

  const isRepos = kind === 'repos';
  const isStars = kind === 'stargazers';
  const isForks = kind === 'forks';
  const isBranches = kind === 'branches';
  const title = isBranches
    ? T2('Ágak', 'Branches')
    : isForks
      ? T2('Forkok', 'Forks')
      : kind === 'repos'
      ? T2('Repók', 'Repositories')
      : kind === 'followers'
        ? T2('Követők', 'Followers')
        : isStars
          ? T2('Csillagozók', 'Stargazers')
          : T2('Követettek', 'Following');

  const loadNext = useCallback(async () => {
    if (busy.current || !more.current) return;
    busy.current = true;
    setLoading(true);
    setError('');
    try {
      let list;
      if (!token && isBranches) {
        list = [defaultBranch || 'main', 'dev'].filter((n, i, a) => a.indexOf(n) === i).map((n) => ({ id: n, name: n, isProtected: false }));
        more.current = false;
      } else if (!token && isForks) {
        list = demoPeople(5).map((p) => ({
          id: p.id,
          owner: p.login,
          name: repo.name,
          desc: '',
          lang: '–',
          stars: 0,
          forks: 0,
          updated: '',
          isPrivate: false,
          url: `https://github.com/${p.login}/${repo.name}`,
        }));
        more.current = false;
      } else if (!token && (own || !isRepos)) {
        list = isRepos
          ? REPOS.filter((r) => r.scope.includes('mine'))
          : demoPeople(isStars ? 5 : kind === 'followers' ? user.followers : user.following);
        more.current = false;
      } else {
        const who = encodeURIComponent(user ? user.login : '');
        let base;
        if (isBranches) base = `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/branches?`;
        else if (isForks) base = `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/forks?sort=newest&`;
        else if (isStars) base = `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/stargazers?`;
        else if (!isRepos) base = `/users/${who}/${kind}?`;
        // Saját profil: privát repók is. Másnál csak a nyilvánosak (a GitHub ezeken a címeken csak azokat adja).
        else if (own) base = '/user/repos?affiliation=owner&sort=pushed&';
        else if (user.type === 'Organization') base = `/orgs/${who}/repos?type=public&sort=pushed&`;
        else base = `/users/${who}/repos?type=owner&sort=pushed&`;
        const data = await ghGet(`${base}per_page=${PER}&page=${page.current + 1}`, token);
        const raw = Array.isArray(data) ? data : [];
        more.current = raw.length === PER;
        if (isBranches) list = raw.map((b) => ({ id: b.name, name: b.name, isProtected: !!b.protected }));
        else if (isForks) list = raw.map((r) => ({ ...toRepo(r), avatar: r.owner && r.owner.avatar_url, ownerType: r.owner && r.owner.type }));
        else if (!isRepos) list = raw;
        // Biztonság kedvéért másnál a privátokat ki is szűrjük.
        else list = raw.filter((r) => own || !r.private).map((r) => toRepo(r, user.login));
      }
      if (!alive.current) return;
      page.current += 1;
      setItems((cur) => cur.concat(list));
    } catch (e) {
      if (alive.current) setError(errText(e));
    } finally {
      busy.current = false;
      if (alive.current) setLoading(false);
    }
  }, [token, kind, isRepos, isStars, isForks, isBranches, user, repo, own, defaultBranch]);

  useEffect(() => {
    alive.current = true;
    loadNext();
    return () => {
      alive.current = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const renderItem = ({ item }) =>
    isBranches ? (
      <BranchRow item={item} isDefault={item.name === defaultBranch} repo={repo} />
    ) : isForks ? (
      <ForkRow item={item} onOpen={setOpenRepo} />
    ) : isRepos ? (
      <RepoCard repo={item} onPress={setOpenRepo} />
    ) : (
      <GlassCard as={Btn} style={[sharedStyles.card, styles.person]} onPress={() => setOpenUser(item.login)} activeOpacity={0.8}>
        <GhAvatar uri={item.avatar_url} login={item.login} size={42} square={item.type === 'Organization'} />
        <Text style={[sharedStyles.cardTitle, styles.personName]} numberOfLines={1}>
          {item.login}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={C.muted} />
      </GlassCard>
    );

  // Hiba esetén itt lehet újrapróbálni.
  const footer = loading ? (
    <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />
  ) : error ? (
    <View>
      <EmptyText>{error}</EmptyText>
      <Btn style={styles.retry} onPress={loadNext}>
        <Text style={styles.retryText}>{T2('Újra', 'Retry')}</Text>
      </Btn>
    </View>
  ) : null;

  const liquid = liquidHead();
  const backdrop = useBackdropName();
  const top = (Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 44) + 8;

  return (
    <SlideModal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <GhHost self={isRepos ? user.login : undefined}>
      <View style={[sharedStyles.repoWrap, liquid && { paddingTop: 0 }]}>
        <Wallpaper />
        {!liquid && (
        <View style={sharedStyles.repoHead}>
          <Btn style={sharedStyles.roundBtn} onPress={onClose}>
            <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
          </Btn>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.repoOver} numberOfLines={1}>
              {repo ? <RepoOver repo={repo} /> : <UserOver login={user.login} />}
            </Text>
            <Text style={sharedStyles.repoTitle} numberOfLines={1}>
              {title}
            </Text>
          </View>
        </View>
        )}

        <ListBackdrop name={backdrop}>
        <BounceScroll as={FlatList}
          data={items}
          keyExtractor={(it) => String(it.id)}
          renderItem={renderItem}
          contentContainerStyle={[sharedStyles.repoBody, liquid && { paddingTop: glassTopHeight(top) }]}
          showsVerticalScrollIndicator={false}
          onEndReached={() => {
            if (!error && items.length > 0) loadNext();
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={footer}
          ListEmptyComponent={!loading && !error ? <EmptyText>{tr('Nincs találat.')}</EmptyText> : null}
        />
        </ListBackdrop>
        {liquid && (
          <GlassTop
            source={backdrop}
            top={top}
            over={repo ? <RepoOver repo={repo} /> : <UserOver login={user.login} />}
            title={title}
            onBack={onClose}
          />
        )}
      </View>
      {!!openRepo && (
        <RepoScreen
          repo={openRepo}
          token={token}
          starredSet={starredSet}
          onToggleStar={onToggleStar}
          onClose={() => setOpenRepo(null)}
        />
      )}
      {!!openUser && (
        <OwnerScreen
          login={openUser}
          token={token}
          starredSet={starredSet}
          onToggleStar={onToggleStar}
          onClose={() => setOpenUser(null)}
        />
      )}
      </GhHost>
    </SlideModal>
  );
}

// Egy ág: neve, jelzések (alapértelmezett / védett); koppintásra megnyílik GitHubon.
function BranchRow({ item, isDefault, repo }) {
  return (
    <GlassCard as={Btn}
      style={[sharedStyles.card, styles.person]}
      onPress={() => openExternal(`https://github.com/${repo.owner}/${repo.name}/tree/${item.name.split('/').map(encodeURIComponent).join('/')}`)}
      activeOpacity={0.8}
    >
      <Ionicons name="git-branch-outline" size={20} color={ic('git-branch-outline')} />
      <Text style={[sharedStyles.cardTitle, styles.personName]} numberOfLines={1}>
        {item.name}
      </Text>
      {isDefault && <Text style={styles.branchTag}>{T2('alapértelmezett', 'default')}</Text>}
      {item.isProtected && <Ionicons name="lock-closed-outline" size={16} color={ic('lock-closed-outline')} />}
      <Ionicons name="chevron-forward" size={18} color={C.muted} />
    </GlassCard>
  );
}

// Egy fork: ki forkolta (profilkép + név -> profil) és az ő repója (-> repó).
function ForkRow({ item, onOpen }) {
  const go = useGo();
  const openUser = go.user(item.owner);
  return (
    <GlassCard as={Btn} style={sharedStyles.card} onPress={() => onOpen(item)} activeOpacity={0.8}>
      <View style={{ flex: 1 }}>
        <View style={styles.forkUser}>
          <Btn style={styles.forkWho} onPress={openUser}>
            <GhAvatar uri={item.avatar} login={item.owner} size={34} square={item.ownerType === 'Organization'} />
            <Text style={[sharedStyles.cardTitle, styles.forkLogin]} numberOfLines={1}>
              {item.owner}
            </Text>
          </Btn>
        </View>
        <View style={styles.forkRepo}>
          <Ionicons name="git-network-outline" size={15} color={ic('git-network-outline')} />
          <Text style={styles.forkName} numberOfLines={1}>
            {item.name}
          </Text>
        </View>
        {!!item.desc && (
          <Text style={styles.forkDesc} numberOfLines={2}>
            {item.desc}
          </Text>
        )}
        <View style={sharedStyles.metaRow}>
          <MetaItem icon="star-outline" text={fmt(item.stars)} />
          {!!item.updated && <Text style={sharedStyles.metaText}>{tr(item.updated)}</Text>}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={C.muted} />
    </GlassCard>
  );
}

// A fejléc kis felirata is kattintható.
function RepoOver({ repo }) {
  const go = useGo();
  return (
    <>
      <Text onPress={go.user(repo.owner)}>{repo.owner}</Text>
      /
      <Text onPress={go.repo(repo.owner, repo.name)}>{repo.name}</Text>
    </>
  );
}

function UserOver({ login }) {
  const go = useGo();
  return <Text onPress={go.user(login)}>@{login}</Text>;
}

const styles = themedStyles(() => ({
  forkUser: { flexDirection: 'row' },
  forkWho: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  forkLogin: { flexShrink: 1 },
  forkRepo: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  forkName: { color: C.blue, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  forkDesc: { color: C.soft, fontSize: 13, lineHeight: 18, marginTop: 4 },
  branchTag: { color: C.muted, fontSize: 12, fontWeight: '700' },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  personName: { flex: 1 },
  retry: { padding: 14, alignItems: 'center' },
  retryText: { color: C.muted, fontSize: 14 },
}));

export const ProfileListScreen = withSlide(ProfileListScreenBase);
