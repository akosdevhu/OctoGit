import React from 'react';
import { C } from '../../theme/colors';

export const MeContext = React.createContext('');

export const useMe = () => React.useContext(MeContext);

export const REACTIONS = [
  { k: '+1', e: '👍' },
  { k: '-1', e: '👎' },
  { k: 'laugh', e: '😄' },
  { k: 'hooray', e: '🎉' },
  { k: 'confused', e: '😕' },
  { k: 'heart', e: '❤️' },
  { k: 'rocket', e: '🚀' },
  { k: 'eyes', e: '👀' },
];

export const ASSOC = {
  OWNER: 'Tulajdonos',
  MEMBER: 'Tag',
  COLLABORATOR: 'Közreműködő',
  CONTRIBUTOR: 'Hozzájáruló',
};

export function threadState(issue, pr) {
  const isPr = !!(issue && issue.pull_request);
  if (isPr) {
    const merged = (pr && pr.merged) || !!(issue.pull_request && issue.pull_request.merged_at);
    if (merged) return { key: 'merged', label: 'Egyesítve', color: C.purple, icon: 'git-merge-outline' };
    if (issue.state === 'closed') return { key: 'closed', label: 'Lezárva', color: C.red, icon: 'git-pull-request-outline' };
    if (pr && pr.draft) return { key: 'draft', label: 'Piszkozat', color: '#8a8a8a', icon: 'git-pull-request-outline' };
    return { key: 'open', label: 'Nyitott', color: C.green, icon: 'git-pull-request-outline' };
  }
  if (issue.state === 'closed') {
    const np = issue.state_reason === 'not_planned';
    return { key: 'closed', label: np ? 'Nem tervezett' : 'Lezárva', color: np ? '#8a8a8a' : C.purple, icon: 'checkmark-circle-outline' };
  }
  return { key: 'open', label: 'Nyitott', color: C.green, icon: 'alert-circle-outline' };
}
