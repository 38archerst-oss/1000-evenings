import {useCallback, useEffect, useState} from 'react';
import {AppShell} from '@astryxdesign/core/AppShell';
import {Layout, LayoutContent, LayoutFooter, LayoutHeader} from '@astryxdesign/core/Layout';
import {HomeIcon, CameraIcon, ChatBubbleLeftRightIcon, ChartBarIcon, UserCircleIcon} from '@heroicons/react/24/outline';
import {HomeIcon as HomeSolid, CameraIcon as CameraSolid, ChatBubbleLeftRightIcon as ChatSolid, ChartBarIcon as ChartSolid,
  UserCircleIcon as UserSolid} from '@heroicons/react/24/solid';
import type {Session} from '@supabase/supabase-js';
import {Brand} from './components/Brand';
import {BottomNav, type NavItem} from './components/BottomNav';
import {Today} from './screens/Today';
import {Me} from './screens/Me';
import {Placeholder} from './screens/Placeholder';
import {supabase} from './lib/supabase';
import * as hc from './lib/healthSync';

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

  const choose = (v: string) => { setTab(v as TabKey); localStorageSet('tab', v); };

  return (
    <AppShell mobileNav={false}>
      <Layout
        contentWidth={640}
        header={<LayoutHeader padding={3} hasDivider><Brand /></LayoutHeader>}
        content={
          <LayoutContent padding={4}>
            {tab === 'today' && <Today name={name || 'there'} uid={session.user.id} refreshKey={refreshKey} />}
            {tab === 'log' && <Placeholder title="Log a meal" description="Photograph a meal and the AI estimates it. Arrives in phase 3." />}
            {tab === 'coach' && <Placeholder title="Coach" description="Ask about your meals and glucose. Arrives in phase 5." />}
            {tab === 'insights' && <Placeholder title="Insights" description="What each meal and walk did to your glucose, and your weekly report. Arrives in phase 4." />}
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
  );
}

function localStorageGet(k: string) { try { return localStorage.getItem('te-' + k); } catch { return null; } }
function localStorageSet(k: string, v: string) { try { localStorage.setItem('te-' + k, v); } catch { /* private mode */ } }
