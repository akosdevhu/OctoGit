import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { View, Text, ActivityIndicator, Platform, StatusBar } from 'react-native';
import { SlideModal, withSlide } from '../../components/PageModal';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from '../../components/AppAlert';
import { PullScroll } from '../../components/PullScroll';
import { Btn } from '../../components/ui/Btn';
import { MONO } from '../../config/constants';
import { AText } from '../../i18n/hooks';
import { CUR_LANG, T2, tr } from '../../i18n/index';
import { useGhLinks } from '../../navigation/ghLinks';
import { ThreadEditor } from './ThreadEditor';
import { CommentMenu } from './CommentMenu';
import { OpenMenuContext } from '../../components/ui/MorphIcon';
import { CommentCard, EventRow, PatchView, UserDot } from './ThreadParts';
import { JumpToBottom } from './JumpToBottom';
import { MergeSheet, MetaSheet } from './ThreadSheets';
import { threadState, useMe } from './shared';
import { ghGet, ghGetAll, ghSend } from '../../services/githubApi';
import { ghDelete } from '../../services/githubWrite';
import { sharedStyles } from '../../styles/shared';
import { C, SQ } from '../../theme/colors';
import { ic } from '../../theme/icons';
import { errText, withDetail } from '../../utils/errors';
import { agoStr } from '../../utils/format';
import { openExternal } from '../../utils/links';
import { apiToHtml, encPath } from '../../utils/path';
import { isDemoRepo } from '../../services/demo/demoData';
import { useInsets } from '../../theme/insets';
import { themedStyles } from '../../theme/theme';
import { GhNavContext, makeGo } from '../../navigation/ghNav';
import { Wallpaper } from '../../components/Wallpaper';
import { GlassTop, HeadBtn, glassTopHeight, liquidHead, useBackdropName } from '../../components/glass/GlassTop';
import { GlassPill, PillSourceContext } from '../../components/glass/GlassPill';
import { ListBackdrop } from '../../components/glass/ListBackdrop';
import { GlassCard } from '../../components/glass/GlassCard';

function ThreadScreenBase({ target, token, onClose, onFallback, onChanged }) {
  // A telefon alsó navigációs sávjának (gombok vagy gesztuscsík) magassága.
  const insets = useInsets();
  const navBottom = insets ? insets.bottom : 0;
  const me = useMe();
  const { owner, name } = target;
  // Liquid Glass módban nincs fejlécsáv: a tartalom a lebegő üvegelemek mögött görög.
  const liquid = liquidHead();
  const backdrop = useBackdropName();
  const headTop = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 52;
  const headInset = liquid ? glassTopHeight(headTop) : 0;
  const base = `/repos/${owner}/${name}`;
  const [number, setNumber] = useState(target.number || null);
  const [latestId, setLatestId] = useState(target.commentId || null);
  const [issue, setIssue] = useState(null);
  const [pr, setPr] = useState(null);
  const [events, setEvents] = useState([]);
  const [repoInfo, setRepoInfo] = useState(null);
  const [checks, setChecks] = useState(null);
  const [files, setFiles] = useState(null);
  const [tab, setTab] = useState('conv');
  const [openF, setOpenF] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [actErr, setActErr] = useState('');
  const [editor, setEditor] = useState(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);
  const [sheet, setSheet] = useState(null);
  const [child, setChild] = useState(null);
  const gh = useGhLinks();
  const go = useMemo(() => makeGo(gh.open), [gh.open]);
  const [busy, setBusy] = useState('');
  const scrollRef = useRef(null);
  const posRef = useRef({});
  // "Ugrás a legaljára" gomb: az alsó sáv magassága fölött lebeg.
  const jumpRef = useRef(null);
  const [barH, setBarH] = useState(0);
  const seq = useRef(0);
  const alive = useRef(true);
  const didScroll = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (number || !target.notif) return undefined;
    const n = target.notif;
    const quick = String(n.url || '').match(/\/(?:issues|pulls?)\/(\d+)(?:[/?#]|$)/);
    let off = false;
    (async () => {
      try {
        const th = await ghGet(`/notifications/threads/${encodeURIComponent(n.id)}`, token);
        if (off) return;
        const s = th.subject || {};
        const m = String(s.url || '').match(/\/(?:issues|pulls)\/(\d+)$/);
        if (m && (s.type === 'Issue' || s.type === 'PullRequest')) {
          const lc = String(s.latest_comment_url || '').match(/\/comments\/(\d+)$/);
          setLatestId(lc ? Number(lc[1]) : null);
          setNumber(Number(m[1]));
          return;
        }
        const rel = String(s.url || '').match(/\/releases\/(\d+)$/);
        onFallback && onFallback({ relId: rel ? Number(rel[1]) : null, url: apiToHtml(s.url, th.repository && th.repository.html_url) });
      } catch (e) {
        if (off) return;
        if (quick) setNumber(Number(quick[1]));
        else onFallback && onFallback({ url: null });
      }
    })();
    return () => {
      off = true;
    };
  }, [number, target.notif, token]);

  useEffect(() => {
    ghGet(base, token)
      .then((d) => alive.current && setRepoInfo(d))
      .catch(() => {});
  }, [base, token]);

  const loadChecks = useCallback(
    (sha, id) => {
      Promise.all([
        ghGet(`${base}/commits/${sha}/check-runs?per_page=100`, token).catch(() => null),
        ghGet(`${base}/commits/${sha}/status`, token).catch(() => null),
      ]).then(([cr, st]) => {
        if (!alive.current || id !== seq.current) return;
        let ok = 0;
        let bad = 0;
        let wait = 0;
        ((cr && cr.check_runs) || []).forEach((r) => {
          if (r.status !== 'completed') wait++;
          else if (['success', 'neutral', 'skipped'].includes(r.conclusion)) ok++;
          else bad++;
        });
        ((st && st.statuses) || []).forEach((s) => {
          if (s.state === 'success') ok++;
          else if (s.state === 'pending') wait++;
          else bad++;
        });
        setChecks(ok + bad + wait ? { ok, bad, wait } : null);
      });
    },
    [base, token]
  );

  const load = useCallback(
    async (silent) => {
      if (!number) return;
      const id = ++seq.current;
      if (!silent) setLoading(true);
      setError('');
      try {
        const iss = await ghGet(`${base}/issues/${number}`, token);
        if (id !== seq.current || !alive.current) return;
        setIssue(iss);
        const isPr = !!iss.pull_request;
        const tlP = ghGetAll(`${base}/issues/${number}/timeline`, token, 5).catch(() =>
          ghGetAll(`${base}/issues/${number}/comments`, token, 5).then((l) => l.map((c) => ({ ...c, event: 'commented' })))
        );
        const [tl, p] = await Promise.all([
          tlP,
          isPr ? ghGet(`${base}/pulls/${number}`, token).catch(() => null) : Promise.resolve(null),
        ]);
        if (id !== seq.current || !alive.current) return;
        setEvents(tl);
        setPr(p);
        if (p && p.state === 'open' && p.mergeable === null) {
          setTimeout(() => {
            if (!alive.current || id !== seq.current) return;
            ghGet(`${base}/pulls/${number}`, token)
              .then((q) => alive.current && setPr(q))
              .catch(() => {});
          }, 2500);
        }
        if (p && p.head && p.head.sha) loadChecks(p.head.sha, id);
        else setChecks(null);
      } catch (e) {
        if (id === seq.current && alive.current) setError(errText(e));
      } finally {
        if (id === seq.current && alive.current) setLoading(false);
      }
    },
    [number, base, token, loadChecks]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  useEffect(() => {
    if (tab !== 'files' || files || !number) return;
    ghGetAll(`${base}/pulls/${number}/files`, token, 3)
      .then((l) => alive.current && setFiles(l))
      .catch(() => alive.current && setFiles('err'));
  }, [tab, files, number, base, token]);

  useEffect(() => {
    if (didScroll.current || loading || !issue || !(target.notif || target.commentId)) return;
    didScroll.current = true;
    setTimeout(() => {
      const sc = scrollRef.current;
      if (!sc) return;
      const y = latestId ? posRef.current[`c${latestId}`] : null;
      if (y != null) sc.scrollTo({ y: Math.max(0, (posRef.current.top || 0) + (posRef.current.tl || 0) + y - 10 - headInset), animated: false });
      else sc.scrollToEnd({ animated: false });
    }, 400);
  }, [loading, issue, target.notif, target.commentId, latestId]);

  const ctx = useMemo(
    () => ({
      owner,
      name,
      token,
      dir: '',
      onLink: (href) => {
        const h = String(href || '').trim();
        const m = h.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/(?:issues|pull)\/(\d+)/i);
        if (m) setChild({ owner: m[1], name: m[2], number: Number(m[3]) });
        else if (h && !h.startsWith('#')) gh.open(h).catch(() => {});
      },
    }),
    [owner, name, token, gh.open]
  );

  const reviews = useMemo(() => {
    const by = {};
    events.forEach((e) => {
      if (e.event === 'reviewed' && e.user) {
        const s = String(e.state || '').toLowerCase();
        if (s === 'approved' || s === 'changes_requested') by[e.user.login] = s;
        else if (s === 'dismissed') delete by[e.user.login];
      }
    });
    const v = Object.keys(by).map((k) => by[k]);
    return { approved: v.filter((x) => x === 'approved').length, changes: v.filter((x) => x === 'changes_requested').length };
  }, [events]);

  const isPr = !!(issue && issue.pull_request);
  const canPush = !!(repoInfo && repoInfo.permissions && repoInfo.permissions.push);
  const mine = !!(issue && me && issue.user && issue.user.login === me);
  const canToggle = !!issue && (canPush || mine);
  const st = issue ? threadState(issue, pr) : null;
  const issueAuthor = issue && issue.user ? issue.user.login : '';
  // A fejléc frissítés gombja: újratölti a beszélgetést (válaszok, állapot, módosított fájlok).
  const [syncing, setSyncing] = useState(false);
  const reload = () => {
    if (syncing) return;
    setSyncing(true);
    setFiles(null);
    // Legalább egy pillanatig forog, hogy gyors hálózaton is látszódjon, hogy történt valami.
    Promise.all([load(true), new Promise((r) => setTimeout(r, 600))]).then(() => alive.current && setSyncing(false));
  };

  const changed = () => {
    load(true);
    onChanged && onChanged();
  };

  const quoteOf = (b) => {
    const t = String(b || '').trim();
    return t ? `${t.split('\n').map((l) => `> ${l}`).join('\n')}\n\n` : '';
  };
  const later = (fn) => {
    setSheet(null);
    setTimeout(fn, 350);
  };
  const confirmDelete = (c) => {
    appAlert(tr('Törlöd a hozzászólást?'), tr('Ez nem vonható vissza.'), [
      { text: tr('Mégse'), style: 'cancel' },
      {
        text: tr('Törlés'),
        style: 'destructive',
        onPress: async () => {
          try {
            await ghDelete(c.url, token);
            changed();
          } catch (e) {
            setActErr(withDetail(e));
          }
        },
      },
    ]);
  };
  const openMenu = (c, anchor) => {
    const own = !!(c.user && me && c.user.login === me);
    const items = [{ id: 'q', title: 'Idézés', icon: 'chatbox-ellipses-outline', onPress: () => later(() => setEditor({ mode: 'comment', initial: quoteOf(c.body) })) }];
    if (c.kind === 'body' && (own || canPush)) {
      items.push({ id: 'e', title: 'Szerkesztés', icon: 'create-outline', onPress: () => later(() => setEditor({ mode: 'edit-issue' })) });
    } else if ((c.kind === 'comment' || c.kind === 'review-comment') && (own || canPush)) {
      items.push({ id: 'e', title: 'Szerkesztés', icon: 'create-outline', onPress: () => later(() => setEditor({ mode: 'edit', target: c })) });
      items.push({ id: 'd', title: 'Törlés', icon: 'trash-outline', danger: true, onPress: () => later(() => confirmDelete(c)) });
    }
    setSheet({ items, anchor, key: c.id });
  };

  const updateBranch = async () => {
    if (busy || !pr) return;
    setBusy('update');
    setActErr('');
    try {
      await ghSend('PUT', `${base}/pulls/${number}/update-branch`, token, { expected_head_sha: pr.head.sha });
      setTimeout(() => alive.current && changed(), 2000);
    } catch (e) {
      setActErr(withDetail(e));
    }
    setBusy('');
  };
  const deleteBranch = () => {
    if (!pr) return;
    appAlert(tr('Törlöd az ágat?'), pr.head.ref, [
      { text: tr('Mégse'), style: 'cancel' },
      {
        text: tr('Törlés'),
        style: 'destructive',
        onPress: async () => {
          try {
            await ghDelete(`${base}/git/refs/heads/${encPath(pr.head.ref)}`, token);
            changed();
          } catch (e) {
            setActErr(withDetail(e));
          }
        },
      },
    ]);
  };

  const L = (hu, en) => (CUR_LANG === 'en' ? en : hu);
  const B = (s) => <Text style={styles.evBold}>{s}</Text>;
  // Kattintható felhasználónév az eseménysorokban.
  const U = (login) => (
    <Text style={styles.evBold} onPress={go.user(login)}>
      {login}
    </Text>
  );
  const eventView = (ev) => {
    const A = U((ev.actor && ev.actor.login) || 'ghost');
    switch (ev.event) {
      case 'labeled':
        return { icon: 'pricetag-outline', color: C.green, node: L(<>{A} címkét adott hozzá: {B(ev.label && ev.label.name)}</>, <>{A} added the {B(ev.label && ev.label.name)} label</>) };
      case 'unlabeled':
        return { icon: 'pricetag-outline', color: C.muted, node: L(<>{A} eltávolította a címkét: {B(ev.label && ev.label.name)}</>, <>{A} removed the {B(ev.label && ev.label.name)} label</>) };
      case 'assigned': {
        const a = ev.assignee && ev.assignee.login;
        const self = a && ev.actor && a === ev.actor.login;
        return { icon: 'person-add-outline', color: C.green, node: self ? L(<>{A} magához rendelte</>, <>{A} self-assigned this</>) : L(<>{A} hozzárendelte: {U(a)}</>, <>{A} assigned {U(a)}</>) };
      }
      case 'unassigned':
        return { icon: 'person-remove-outline', color: C.muted, node: L(<>{A} levette a hozzárendelést: {U(ev.assignee && ev.assignee.login)}</>, <>{A} unassigned {U(ev.assignee && ev.assignee.login)}</>) };
      case 'closed':
        return { icon: 'checkmark-circle-outline', color: isPr ? C.red : C.purple, node: L(<>{A} lezárta</>, <>{A} closed this</>) };
      case 'reopened':
        return { icon: 'refresh-outline', color: C.green, node: L(<>{A} újranyitotta</>, <>{A} reopened this</>) };
      case 'merged':
        return { icon: 'git-merge-outline', color: C.purple, node: L(<>{A} egyesítette a pull requestet</>, <>{A} merged this pull request</>) };
      case 'renamed':
        return { icon: 'create-outline', color: C.muted, node: L(<>{A} átnevezte: „{ev.rename && ev.rename.from}” → „{B(ev.rename && ev.rename.to)}”</>, <>{A} renamed this from “{ev.rename && ev.rename.from}” to “{B(ev.rename && ev.rename.to)}”</>) };
      case 'review_requested': {
        const r = (ev.requested_reviewer && ev.requested_reviewer.login) || (ev.requested_team && ev.requested_team.name);
        const R = ev.requested_reviewer ? U(r) : B(r);
        return { icon: 'eye-outline', color: C.purple, node: L(<>{A} review-t kért: {R}</>, <>{A} requested a review from {R}</>) };
      }
      case 'review_request_removed': {
        const r = (ev.requested_reviewer && ev.requested_reviewer.login) || (ev.requested_team && ev.requested_team.name);
        const R = ev.requested_reviewer ? U(r) : B(r);
        return { icon: 'eye-off-outline', color: C.muted, node: L(<>{A} visszavonta a review kérést: {R}</>, <>{A} removed the review request for {R}</>) };
      }
      case 'ready_for_review':
        return { icon: 'git-pull-request-outline', color: C.green, node: L(<>{A} véglegesítette (kész a review-ra)</>, <>{A} marked this as ready for review</>) };
      case 'convert_to_draft':
        return { icon: 'git-pull-request-outline', color: C.muted, node: L(<>{A} piszkozattá alakította</>, <>{A} marked this as a draft</>) };
      case 'head_ref_force_pushed':
        return { icon: 'git-branch-outline', color: C.orange, node: L(<>{A} force-pusholt az ágra</>, <>{A} force-pushed the branch</>) };
      case 'head_ref_deleted':
        return { icon: 'trash-outline', color: C.muted, node: L(<>{A} törölte az ágat</>, <>{A} deleted the branch</>) };
      case 'head_ref_restored':
        return { icon: 'git-branch-outline', color: C.green, node: L(<>{A} visszaállította az ágat</>, <>{A} restored the branch</>) };
      case 'milestoned':
        return { icon: 'flag-outline', color: C.blue, node: L(<>{A} mérföldkőhöz adta: {B(ev.milestone && ev.milestone.title)}</>, <>{A} added this to the {B(ev.milestone && ev.milestone.title)} milestone</>) };
      case 'demilestoned':
        return { icon: 'flag-outline', color: C.muted, node: L(<>{A} levette a mérföldkőről: {B(ev.milestone && ev.milestone.title)}</>, <>{A} removed this from the {B(ev.milestone && ev.milestone.title)} milestone</>) };
      case 'locked':
        return { icon: 'lock-closed-outline', color: C.orange, node: L(<>{A} zárolta a beszélgetést</>, <>{A} locked the conversation</>) };
      case 'unlocked':
        return { icon: 'lock-open-outline', color: C.muted, node: L(<>{A} feloldotta a beszélgetést</>, <>{A} unlocked the conversation</>) };
      case 'cross-referenced': {
        const si = ev.source && ev.source.issue;
        if (!si) return null;
        const full = (si.repository && si.repository.full_name) || `${owner}/${name}`;
        const [ro, rn] = full.split('/');
        return {
          icon: 'link-outline',
          color: C.muted,
          node: L(<>{A} hivatkozott erre: {B(`#${si.number}`)} {si.title}</>, <>{A} referenced this from {B(`#${si.number}`)} {si.title}</>),
          onPress: () => setChild({ owner: ro, name: rn, number: si.number }),
        };
      }
      default:
        return null;
    }
  };

  const renderEvent = (ev, i) => {
    const key = `${ev.event}-${ev.id || ev.node_id || ev.sha || i}`;
    if (ev.event === 'commented') {
      const c = { ...ev, assoc: ev.author_association, kind: 'comment', url: `${base}/issues/comments/${ev.id}` };
      return (
        <CommentCard
          key={key}
          c={c}
          issueAuthor={issueAuthor}
          ctx={ctx}
          token={token}
          reactBase={`${base}/issues/comments/${ev.id}`}
          onMenu={openMenu}
          tint={latestId === ev.id ? C.blue : undefined}
          onLayout={(e) => {
            posRef.current[`c${ev.id}`] = e.nativeEvent.layout.y;
          }}
        />
      );
    }
    if (ev.event === 'reviewed') {
      const s = String(ev.state || '').toLowerCase();
      const map = {
        approved: { icon: 'checkmark-circle-outline', color: C.green, hu: 'jóváhagyta', en: 'approved these changes' },
        changes_requested: { icon: 'close-circle-outline', color: C.red, hu: 'változtatást kért', en: 'requested changes' },
        dismissed: { icon: 'remove-circle-outline', color: C.muted, hu: 'review elvetve', en: 'review dismissed' },
        commented: { icon: 'chatbubble-outline', color: C.muted, hu: 'review-t írt', en: 'reviewed' },
      };
      const m = map[s] || map.commented;
      const who = (ev.user && ev.user.login) || 'ghost';
      if (!ev.body || !ev.body.trim()) {
        return (
          <EventRow key={key} icon={m.icon} color={m.color} time={agoStr(ev.submitted_at)}>
            {U(who)} {L(m.hu, m.en)}
          </EventRow>
        );
      }
      const c = { ...ev, created_at: ev.submitted_at, assoc: ev.author_association, kind: 'review' };
      return (
        <CommentCard key={key} c={c} issueAuthor={issueAuthor} ctx={ctx} token={token} onMenu={openMenu} headline={L(m.hu, m.en)} tint={m.color === C.muted ? undefined : m.color} />
      );
    }
    if (ev.event === 'line-commented') {
      return (
        <View key={key}>
          {(ev.comments || []).map((cm, k) => {
            const c = {
              ...cm,
              assoc: cm.author_association,
              kind: 'review-comment',
              path: k === 0 ? cm.path : null,
              hunk: k === 0 ? cm.diff_hunk : null,
              url: `${base}/pulls/comments/${cm.id}`,
            };
            return (
              <CommentCard
                key={`rc${cm.id}`}
                c={c}
                issueAuthor={issueAuthor}
                ctx={ctx}
                token={token}
                reactBase={`${base}/pulls/comments/${cm.id}`}
                onMenu={openMenu}
                tint={latestId === cm.id ? C.blue : undefined}
                onLayout={(e) => {
                  posRef.current[`c${cm.id}`] = e.nativeEvent.layout.y;
                }}
              />
            );
          })}
        </View>
      );
    }
    if (ev.event === 'committed') {
      const first = String(ev.message || '').split('\n')[0];
      const sha = String(ev.sha || '');
      return (
        <EventRow
          key={key}
          icon="git-commit-outline"
          color={C.muted}
          time={agoStr(ev.author && ev.author.date)}
          onPress={() => openExternal(ev.html_url || `https://github.com/${owner}/${name}/commit/${sha}`)}
        >
          {B(sha.slice(0, 7))} {first}
        </EventRow>
      );
    }
    const v = eventView(ev);
    if (!v) return null;
    return (
      <EventRow key={key} icon={v.icon} color={v.color} time={agoStr(ev.created_at)} onPress={v.onPress}>
        {v.node}
      </EventRow>
    );
  };

  const ms = pr && pr.mergeable_state;
  const mergeMsg =
    ms === 'clean' || ms === 'has_hooks'
      ? 'Készen áll az egyesítésre.'
      : ms === 'unstable'
      ? 'Nem minden ellenőrzés sikeres, de egyesíthető.'
      : ms === 'blocked'
      ? 'Az egyesítést blokkolja valami (review vagy kötelező ellenőrzés).'
      : ms === 'behind'
      ? 'Az ág le van maradva a cél ágtól.'
      : ms === 'dirty'
      ? 'Merge-ütközés van, ezt a GitHubon kell feloldani.'
      : ms === 'draft' || (pr && pr.draft)
      ? 'Ez egy piszkozat, a GitHubon tedd véglegessé.'
      : 'Az állapot ellenőrzése folyamatban…';
  const canMerge = !!pr && ms !== 'dirty' && ms !== 'draft' && !pr.draft;
  const sameRepoHead = !!(pr && pr.head && pr.head.repo && pr.head.repo.full_name === `${owner}/${name}`);
  const canDelBranch =
    !!pr && canPush && sameRepoHead && issue.state === 'closed' && pr.head.ref !== (repoInfo && repoInfo.default_branch) && !events.some((e) => e.event === 'head_ref_deleted');

  const headTitle = issue ? `${isPr ? 'Pull request' : 'Issue'} #${number}` : number ? `#${number}` : (target.notif && target.notif.title) || 'Értesítés';

  const headText = tr(headTitle);
  const overPath = (
    <>
        <Text onPress={go.user(owner)}>{owner}</Text>
        /
        <Text onPress={go.repo(owner, name)}>{name}</Text>
    </>
  );
  const headRight = (
    <>
          {!!issue && (
            <HeadBtn style={sharedStyles.roundBtn} onPress={reload} accessibilityLabel={tr('Frissítés')}>
              {syncing ? (
                <ActivityIndicator size="small" color={ic('refresh-outline')} />
              ) : (
                <Ionicons name="refresh-outline" size={19} color={ic('refresh-outline')} />
              )}
            </HeadBtn>
          )}
          {!!issue && (mine || canPush) && (
            <HeadBtn style={sharedStyles.roundBtn} onPress={() => setEditor({ mode: 'edit-issue' })}>
              <Ionicons name="create-outline" size={19} color={ic('create-outline')} />
            </HeadBtn>
          )}
          {!!issue && (
            <HeadBtn style={sharedStyles.roundBtn} onPress={() => openExternal(issue.html_url)}>
              <Ionicons name="open-outline" size={19} color={ic('open-outline')} />
            </HeadBtn>
          )}
    </>
  );

  return (
    <SlideModal animationType="slide" onRequestClose={() => (sheet ? setSheet(null) : onClose())} statusBarTranslucent>
      <GhNavContext.Provider value={go}>
      <View style={[sharedStyles.repoWrap, liquid && { paddingTop: 0 }]}>
        <Wallpaper />
        {!liquid && (
          <View style={sharedStyles.repoHead}>
            <Btn style={sharedStyles.roundBtn} onPress={onClose}>
              <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
            </Btn>
            <View style={{ flex: 1 }}>
              <Text style={sharedStyles.repoOver} numberOfLines={1}>
                {overPath}
              </Text>
              <Text style={sharedStyles.repoTitle} numberOfLines={1}>{headText}</Text>
            </View>
            {headRight}
          </View>
        )}

        <OpenMenuContext.Provider value={sheet ? sheet.key : null}>
        <ListBackdrop name={backdrop}>
        <PullScroll
          ref={scrollRef}
          topInset={headInset}
          onScroll={(e) => jumpRef.current && jumpRef.current.scroll(e)}
          onLayout={(e) => jumpRef.current && jumpRef.current.layout(e)}
          onContentSizeChange={(w, h) => jumpRef.current && jumpRef.current.content(w, h)}
          // Liquid Glass: az alsó sáv a lista fölött lebeg, ennyi hely kell alatta, hogy a vége is elérhető legyen.
          contentContainerStyle={[sharedStyles.repoBody, liquid && { paddingBottom: 76 + navBottom }]}
          showsVerticalScrollIndicator={false}
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            Promise.resolve(load(true)).then(() => alive.current && setRefreshing(false));
          }}
        >
          {(loading || (!number && !error)) && !issue && <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />}
          {!!error && (
            <View style={{ alignItems: 'center', paddingVertical: 20 }}>
              <Text style={sharedStyles.errorBanner}>{tr(error)}</Text>
              <Btn style={sharedStyles.primaryBtn} onPress={() => openExternal(`https://github.com/${owner}/${name}/issues/${number}`)}>
                <Text style={sharedStyles.primaryBtnText}>{tr('Megnyitás GitHubon')}</Text>
              </Btn>
            </View>
          )}
          {!!actErr && <Text style={sharedStyles.errorBanner}>{tr(actErr)}</Text>}

          {!!issue && !error && (
            <View
              onLayout={(e) => {
                posRef.current.top = e.nativeEvent.layout.y;
              }}
            >
              <AText style={styles.thTitle}>{issue.title}</AText>
              <View style={styles.thSubRow}>
                <View style={[styles.thBadge, { backgroundColor: st.color }]}>
                  <Ionicons name={st.icon} size={14} color="#000" />
                  <Text style={styles.thBadgeText}>{tr(st.label)}</Text>
                </View>
                <Text style={styles.thSub}>
                  <Text onPress={go.user(issue.user && issue.user.login)}>{(issue.user && issue.user.login) || 'ghost'}</Text>
                  {`  ·  ${tr(agoStr(issue.created_at))}`}
                </Text>
              </View>

              {isPr && !!pr && (
                <GlassCard as={View} style={sharedStyles.thBox}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.thBranchRow}>
                      <Text style={styles.thBranch} numberOfLines={1}>{pr.head.label}</Text>
                      <Ionicons name="arrow-forward" size={14} color={C.muted} />
                      <Text style={styles.thBranch} numberOfLines={1}>{pr.base.ref}</Text>
                    </View>
                    <Text style={[sharedStyles.thBoxText, { marginTop: 8 }]}>
                      {`${pr.commits} commit  ·  ${pr.changed_files} ${tr('fájl')}  ·  +${pr.additions} −${pr.deletions}`}
                    </Text>
                  </View>
                </GlassCard>
              )}

              {!!(issue.labels && issue.labels.length) && (
                <View style={styles.thLabels}>
                  {issue.labels.map((l) => (
                    <View key={l.id || l.name} style={[styles.thLabel, { borderColor: `#${l.color || '888888'}` }]}>
                      <View style={[sharedStyles.thLabelDot, { backgroundColor: `#${l.color || '888888'}` }]} />
                      <Text style={styles.thLabelText}>{l.name}</Text>
                    </View>
                  ))}
                </View>
              )}
              {!!(issue.assignees && issue.assignees.length) && (
                <View style={styles.thLabels}>
                  {issue.assignees.map((a) => (
                    <Btn key={a.login} style={styles.thAssignee} onPress={go.user(a.login)}>
                      <UserDot user={a} size={18} />
                      <Text style={styles.thLabelText}>{a.login}</Text>
                    </Btn>
                  ))}
                </View>
              )}
              {canPush && !!token && (
                <Btn style={styles.thMetaBtn} onPress={() => setMetaOpen(true)}>
                  <Ionicons name="pricetag-outline" size={15} color={ic('pricetag-outline')} />
                  <Text style={styles.thMetaBtnText}>{tr('Címkék és hozzárendeltek')}</Text>
                </Btn>
              )}

              {isPr && !!checks && (
                <GlassCard as={Btn} style={sharedStyles.thBox} onPress={() => openExternal(`${issue.html_url}/checks`)}>
                  <Ionicons
                    name={checks.bad ? 'close-circle' : checks.wait ? 'time-outline' : 'checkmark-circle'}
                    size={19}
                    color={checks.bad ? C.red : checks.wait ? C.yellow : C.green}
                  />
                  <Text style={[sharedStyles.thBoxText, { flex: 1 }]}>
                    {checks.bad
                      ? `${checks.bad}/${checks.ok + checks.bad + checks.wait} ${T2('ellenőrzés sikertelen', 'checks failing')}`
                      : checks.wait
                      ? `${checks.wait}/${checks.ok + checks.bad + checks.wait} ${T2('ellenőrzés folyamatban', 'checks pending')}`
                      : `${T2('Minden ellenőrzés sikeres', 'All checks passed')} (${checks.ok})`}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={C.muted} />
                </GlassCard>
              )}
              {isPr && (reviews.approved > 0 || reviews.changes > 0) && (
                <GlassCard as={View} style={sharedStyles.thBox}>
                  <Ionicons name="eye-outline" size={18} color={reviews.changes ? C.red : C.green} />
                  <Text style={[sharedStyles.thBoxText, { flex: 1 }]}>
                    {[
                      reviews.changes ? `${reviews.changes} ${T2('változtatást kért', 'requested changes')}` : '',
                      reviews.approved ? `${reviews.approved} ${T2('jóváhagyás', 'approved')}` : '',
                    ]
                      .filter(Boolean)
                      .join('  ·  ')}
                  </Text>
                </GlassCard>
              )}

              {isPr && !!pr && issue.state === 'open' && canPush && !!token && (
                <GlassCard as={View} style={[sharedStyles.thBox, { flexDirection: 'column', alignItems: 'stretch' }]}>
                  <Text style={sharedStyles.thBoxText}>{tr(mergeMsg)}</Text>
                  <View style={[sharedStyles.rowCenter, { gap: 8, marginTop: 10, flexWrap: 'wrap' }]}>
                    <Btn style={[sharedStyles.cmpGreen, { paddingVertical: 10, paddingHorizontal: 16 }, !canMerge && { opacity: 0.4 }]} onPress={() => canMerge && setMergeOpen(true)}>
                      <Text style={sharedStyles.cmpGreenText}>{tr('Egyesítés…')}</Text>
                    </Btn>
                    {ms === 'behind' && (
                      <Btn style={[styles.thGhost, busy === 'update' && { opacity: 0.5 }]} onPress={updateBranch}>
                        <Text style={styles.thGhostText}>{tr('Ág frissítése')}</Text>
                      </Btn>
                    )}
                  </View>
                </GlassCard>
              )}
              {canDelBranch && (
                <GlassCard as={View} style={sharedStyles.thBox}>
                  <Text style={[sharedStyles.thBoxText, { flex: 1 }]}>{pr.head.ref}</Text>
                  <Btn style={styles.thGhost} onPress={deleteBranch}>
                    <Text style={styles.thGhostText}>{tr('Ág törlése')}</Text>
                  </Btn>
                </GlassCard>
              )}

              {isPr && (
                <View style={[sharedStyles.segRow, { marginTop: 4 }]}>
                  <Btn style={[sharedStyles.seg, tab === 'conv' && sharedStyles.segOn]} onPress={() => setTab('conv')}>
                    <Text style={sharedStyles.segText}>{tr('Beszélgetés')}</Text>
                  </Btn>
                  <Btn style={[sharedStyles.seg, tab === 'files' && sharedStyles.segOn]} onPress={() => setTab('files')}>
                    <Text style={sharedStyles.segText}>{`${tr('Fájlok')}${pr ? ` (${pr.changed_files})` : ''}`}</Text>
                  </Btn>
                </View>
              )}

              {tab === 'conv' ? (
                <View>
                  <CommentCard
                    c={{ id: 'body', user: issue.user, body: issue.body, created_at: issue.created_at, updated_at: issue.updated_at, assoc: issue.author_association, reactions: issue.reactions, kind: 'body' }}
                    issueAuthor={issueAuthor}
                    ctx={ctx}
                    token={token}
                    reactBase={`${base}/issues/${number}`}
                    onMenu={openMenu}
                  />
                  <View
                    onLayout={(e) => {
                      posRef.current.tl = e.nativeEvent.layout.y;
                    }}
                  >
                    {events.map(renderEvent)}
                  </View>
                </View>
              ) : files === null ? (
                <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />
              ) : files === 'err' ? (
                <Text style={sharedStyles.repoNote}>{tr('Nem sikerült betölteni a fájlokat.')}</Text>
              ) : files.length === 0 ? (
                <Text style={sharedStyles.repoNote}>{tr('Nincs módosított fájl.')}</Text>
              ) : (
                <GlassCard as={View} style={sharedStyles.fileList}>
                  {files.map((f, i) => {
                    const icon =
                      f.status === 'added' ? 'add-circle-outline' : f.status === 'removed' ? 'remove-circle-outline' : f.status === 'renamed' ? 'swap-horizontal-outline' : 'create-outline';
                    const open = openF === f.filename;
                    return (
                      <View key={f.filename} style={i === files.length - 1 && !open ? null : { borderBottomWidth: 1, borderColor: C.gray }}>
                        <Btn style={[sharedStyles.fileRow, { borderBottomWidth: 0 }]} onPress={() => setOpenF(open ? null : f.filename)}>
                          <Ionicons name={icon} size={19} color={ic(icon)} />
                          <Text style={sharedStyles.fileName} numberOfLines={1} ellipsizeMode="head">{f.filename}</Text>
                          <Text style={styles.diffStatAdd}>{`+${f.additions}`}</Text>
                          <Text style={styles.diffStatDel}>{`−${f.deletions}`}</Text>
                        </Btn>
                        {open && (f.patch ? <PatchView patch={f.patch} /> : <Text style={sharedStyles.repoNote}>{tr('Nincs megjeleníthető diff (bináris vagy túl nagy fájl).')}</Text>)}
                      </View>
                    );
                  })}
                </GlassCard>
              )}
            </View>
          )}
        </PullScroll>
        </ListBackdrop>
        </OpenMenuContext.Provider>
        {liquid && <GlassTop source={backdrop} top={headTop} over={overPath} title={headText} onBack={onClose} right={headRight} />}

        {!!issue && !error && (!!token || isDemoRepo(owner, name)) && (
          <PillSourceContext.Provider value={backdrop}>
          <View
            pointerEvents="box-none"
            style={[styles.thBar, liquid && styles.thBarLiquid, { paddingBottom: 10 + navBottom }]}
            onLayout={(e) => setBarH(e.nativeEvent.layout.height)}
          >
            {issue.locked && !canPush ? (
              <View style={[styles.thReply, liquid && styles.thReplyLiquid, { opacity: 0.6 }]}>
                {liquid && <GlassPill r={REPLY_H / 2} />}
                <View style={styles.thReplyInner}>
                  <Ionicons name="lock-closed-outline" size={17} color={liquid ? '#ffffff' : ic('lock-closed-outline')} />
                  <Text style={[styles.thReplyText, liquid && styles.thReplyTextLiquid]}>{tr('A beszélgetés zárolva van.')}</Text>
                </View>
              </View>
            ) : (
              <Btn style={[styles.thReply, liquid && styles.thReplyLiquid]} noGlass={liquid} onPress={() => setEditor({ mode: 'comment' })}>
                {liquid && <GlassPill r={REPLY_H / 2} />}
                <View style={styles.thReplyInner}>
                  <Ionicons name="chatbubble-outline" size={17} color={liquid ? '#ffffff' : ic('chatbubble-outline')} />
                  <Text style={[styles.thReplyText, liquid && styles.thReplyTextLiquid]}>{tr('Hozzászólás írása…')}</Text>
                </View>
              </Btn>
            )}
            {isPr && st.key !== 'merged' && (
              <HeadBtn style={sharedStyles.roundBtn} onPress={() => setEditor({ mode: 'review' })}>
                <Ionicons name="eye-outline" size={19} color={ic('eye-outline')} />
              </HeadBtn>
            )}
          </View>
          </PillSourceContext.Provider>
        )}

        {/* Mindig fel van csatolva, hogy a lista első méreteit is megkapja. */}
        <JumpToBottom
          ref={jumpRef}
          hidden={tab !== 'conv' || !issue || !!error}
          scrollRef={scrollRef}
          source={backdrop}
          bottom={!!token || isDemoRepo(owner, name) ? barH + 8 : 14 + navBottom}
        />

        {!!editor && !!issue && (
          <ThreadEditor
            cfg={editor}
            owner={owner}
            name={name}
            number={number}
            token={token}
            issue={issue}
            isPr={isPr}
            canToggle={canToggle}
            canPush={canPush}
            isPrivate={!!(repoInfo && repoInfo.private)}
            ctx={ctx}
            onClose={() => setEditor(null)}
            onDone={() => {
              setEditor(null);
              changed();
              setTimeout(() => scrollRef.current && editor.mode !== 'edit' && editor.mode !== 'edit-issue' && scrollRef.current.scrollToEnd({ animated: true }), 700);
            }}
          />
        )}
        {mergeOpen && !!pr && (
          <MergeSheet
            pr={pr}
            repoInfo={repoInfo}
            owner={owner}
            name={name}
            token={token}
            onClose={() => setMergeOpen(false)}
            onDone={() => {
              setMergeOpen(false);
              changed();
            }}
          />
        )}
        {metaOpen && !!issue && (
          <MetaSheet
            owner={owner}
            name={name}
            number={number}
            token={token}
            issue={issue}
            onClose={() => setMetaOpen(false)}
            onDone={() => {
              setMetaOpen(false);
              changed();
            }}
          />
        )}
        <CommentMenu menu={sheet} onClose={() => setSheet(null)} />
        {!!child && <ThreadScreen target={child} token={token} onClose={() => setChild(null)} />}
        {gh.layer}
      </View>
      </GhNavContext.Provider>
    </SlideModal>
  );
}

// Ugyanolyan magas, mint a fejléc üvegkapszulája.
const REPLY_H = 46;

const styles = themedStyles(() => ({
  thTitle: { color: C.text, fontSize: 22, fontWeight: '800', lineHeight: 28 },
  thSubRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 10, marginBottom: 14 },
  thBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  thBadgeText: { color: '#000', fontSize: 12.5, fontWeight: '800' },
  thSub: { color: C.muted, fontSize: 13 },
  thBranchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  thBranch: { color: C.blue, fontFamily: MONO, fontSize: 12.5, backgroundColor: C.gray, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, overflow: 'hidden', flexShrink: 1 },
  thLabels: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  thLabel: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 },
  thLabelText: { color: C.text, fontSize: 12.5, fontWeight: '600' },
  thAssignee: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.gray, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  thMetaBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: C.gray, borderRadius: SQ, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12 },
  thMetaBtnText: { color: C.text, fontSize: 13, fontWeight: '700' },
  thGhost: { backgroundColor: C.gray, borderRadius: SQ, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center' },
  thGhostText: { color: C.text, fontSize: 14, fontWeight: '700' },
  thBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderColor: C.gray, backgroundColor: C.bg },
  thReply: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.gray, borderRadius: SQ, paddingHorizontal: 16, paddingVertical: 12 },
  thReplyText: { color: C.muted, fontSize: 14.5 },
  // Fehér felirat halvány árnyékkal, hogy az üveg mögé görgő világos tartalmon is olvasható maradjon.
  thReplyTextLiquid: { color: '#ffffff', fontWeight: '600', textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  thReplyInner: { flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 1 },
  // Liquid Glass: nincs sávháttér és elválasztó, a gomb a fejléc elemeivel azonos üveget kap, teljesen lekerekítve.
  thBarLiquid: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 4, borderTopWidth: 0, backgroundColor: 'transparent' },
  thReplyLiquid: { height: REPLY_H, borderRadius: REPLY_H / 2, paddingVertical: 0, backgroundColor: 'transparent', borderWidth: 0, elevation: 0, shadowOpacity: 0 },
  evBold: { color: C.text, fontWeight: '800' },
  diffStatAdd: { color: C.green, fontSize: 12, fontWeight: '700' },
  diffStatDel: { color: C.red, fontSize: 12, fontWeight: '700' },
}));

export const ThreadScreen = withSlide(ThreadScreenBase);
