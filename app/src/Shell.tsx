import {useCallback, useEffect, useState} from 'react';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {HomeIcon, CameraIcon, ChatBubbleLeftRightIcon, ChartBarIcon, UserCircleIcon} from '@heroicons/react/24/outline';
import {HomeIcon as HomeSolid, CameraIcon as CameraSolid, ChatBubbleLeftRightIcon as ChatSolid, ChartBarIcon as ChartSolid,
  UserCircleIcon as UserSolid} from '@heroicons/react/24/solid';
import type {Session} from '@supabase/supabase-js';
import {BottomNav, type NavItem} from './components/BottomNav';
import {Today} from './screens/Today';
import {Me} from './screens/Me';
import {Log} from './screens/Log';
import {Insights} from './screens/Insights';
import {Coach} from './screens/Coach';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {track} from './lib/analytics';
import {UnitProvider} from './lib/units';
import {supabase} from './lib/supabase';
import * as hc from './lib/healthSync';
import {onReminderTapped, planReminders} from './lib/reminders';

type TabKey = 'today' | 'log' | 'coach' | 'insights' | 'me';
const NAV: NavItem[] = [
  {value: 'today', label: 'Today', icon: HomeIcon, selectedIcon: HomeSolid},
  {value: 'log', label: 'Log', icon: CameraIcon, selectedIcon: CameraSolid},
  {value: 'coach', label: 'Coach', icon: ChatBubbleLeftRightIcon, selectedIcon: ChatSolid},
  {value: 'insights', label: 'Insights', icon: ChartBarIcon, selectedIcon: ChartSolid},
  {value: 'me', label: 'Me', icon: UserCircleIcon, selectedIcon: UserSolid},
];

export function Shell({session}: {session: Session}) {
  const [tab, setTab] = useState<TabKey>(() => (localStorageGet('tab') as TabKey) || 'today');
  const [name, setName] = useState('');

  const loadName = useCallback(async () => {
    const {data} = await supabase.from('profiles').select('display_name').eq('id', session.user.id).maybeSingle();
    setName(data?.display_name ?? '');
  }, [session.user.id]);
  useEffect(() => { loadName(); }, [loadName]);

  // Health Connect: sync quietly when the app opens or comes back to the front (at most every 15 minutes).
  const [refreshKey, setRefreshKey] = useState(0);
  const bump = useCallback(() => setRefreshKey(k => k + 1), []);
  useEffect(() => {
    if (!hc.isNative()) return;
    let last = 0;
    const maybeSync = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 15 * 60e3) return;
      last = Date.now();
      const {data} = await supabase.from('connections').select('status').eq('provider', 'health_connect').maybeSingle();
      if (data?.status !== 'connected' && data?.status !== 'error') return;
      try { await hc.sync(session.user.id); bump(); } catch { /* shown on the Me tab */ }
    };
    maybeSync();
    document.addEventListener('visibilitychange', maybeSync);
    return () => document.removeEventListener('visibilitychange', maybeSync);
  }, [session.user.id, bump]);

  // Family: people who share their day with me. Today and Insights can show theirs, read-only.
  type Sharer = {id: string; name: string; glucose: boolean; meals: boolean; activity: boolean};
  const [sharers, setSharers] = useState<Sharer[]>([]);
  const [viewing, setViewing] = useState<string>(session.user.id);
  const loadSharers = useCallback(async () => {
    const {data: links} = await supabase.from('family_links').select('owner_id, share_glucose, share_meals, share_activity')
      .eq('viewer_id', session.user.id).eq('status', 'accepted');
    const ls = (links as {owner_id: string; share_glucose: boolean; share_meals: boolean; share_activity: boolean}[]) ?? [];
    if (!ls.length) { setSharers([]); return; }
    const {data: ps} = await supabase.from('profiles').select('id, display_name').in('id', ls.map(l => l.owner_id));
    const names = Object.fromEntries(((ps as {id: string; display_name: string | null}[]) ?? []).map(p => [p.id, p.display_name || 'Family member']));
    setSharers(ls.map(l => ({id: l.owner_id, name: names[l.owner_id] ?? 'Family member', glucose: l.share_glucose, meals: l.share_meals, activity: l.share_activity})));
  }, [session.user.id]);
  useEffect(() => { loadSharers(); }, [loadSharers, refreshKey]);
  useEffect(() => { if (viewing !== session.user.id && !sharers.some(s => s.id === viewing)) setViewing(session.user.id); }, [sharers, viewing, session.user.id]);
  const other = sharers.find(s => s.id === viewing) ?? null;

  // Meal reminders: re-plan when the app opens, comes back, or a meal is saved; a tap opens the meal panel.
  // A panel on Log to open once (from a reminder or the setup checklist), then cleared.
  const [logPanel, setLogPanel] = useState<'meal' | 'reading' | null>(null);
  const panelOpened = useCallback(() => setLogPanel(null), []);
  useEffect(() => { planReminders(session.user.id); }, [session.user.id, refreshKey]);
  useEffect(() => {
    const again = () => { if (document.visibilityState === 'visible') planReminders(session.user.id); };
    document.addEventListener('visibilitychange', again);
    const off = onReminderTapped(() => { setTab('log'); localStorageSet('tab', 'log'); setLogPanel('meal'); track('reminder_opened'); });
    return () => { document.removeEventListener('visibilitychange', again); off(); };
  }, [session.user.id]);

  useEffect(() => { track('screen_viewed', {tab}); }, [tab]);
  const choose = (v: string) => { setTab(v as TabKey); localStorageSet('tab', v); };
  const go = (v: 'log' | 'me', panel?: 'meal' | 'reading') => { choose(v); if (panel) setLogPanel(panel); };

  const switcher = sharers.length > 0 && (tab === 'today' || tab === 'insights') && (
    <VStack gap={1}>
      <SegmentedControl label="Whose day" value={viewing} size="sm" layout="fill"
        onChange={v => { setViewing(v); track('family_view_switched', {tab}); }}>
        <SegmentedControlItem value={session.user.id} label="Me" />
        {sharers.map(s => <SegmentedControlItem key={s.id} value={s.id} label={s.name} />)}
      </SegmentedControl>
      {other && (
        <Text size="sm" color="secondary">
          {other.name} shares {[other.glucose && 'glucose', other.meals && 'meals', other.activity && 'activity'].filter(Boolean).join(', ') || 'nothing right now'}. Read only.
        </Text>
      )}
    </VStack>
  );

  return (
    <UnitProvider uid={session.user.id}>
    <AppShell mobileNav={false}>
      <Layout
        contentWidth={640}
        content={
          <LayoutContent padding={4}>
            {switcher}
            {tab === 'today' && (other
              ? <Today key={other.id} name={other.name} uid={other.id} viewingOther refreshKey={refreshKey} />
              : <Today name={name || 'there'} uid={session.user.id} refreshKey={refreshKey} onGo={go} />)}
            {tab === 'log' && <Log uid={session.user.id} onSaved={bump} openPanel={logPanel} onPanelOpened={panelOpened} />}
            {tab === 'coach' && <Coach uid={session.user.id} />}
            {tab === 'insights' && <Insights key={viewing} uid={viewing} viewingOther={!!other} name={other?.name} refreshKey={refreshKey} />}
            {tab === 'me' && <Me session={session} onProfileChange={loadName} onDataChange={bump} />}
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider padding={0.5}>
            <BottomNav value={tab} onChange={choose} items={NAV} />
          </LayoutFooter>
        }
      />
    </AppShell>
    </UnitProvider>
  );
}

function localStorageGet(k: string) { try { return localStorage.getItem('te-' + k); } catch { return null; } }
function localStorageSet(k: string, v: string) { try { localStorage.setItem('te-' + k, v); } catch { /* private mode */ } }
