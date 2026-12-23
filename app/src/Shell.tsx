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

  const choose = (v: string) => { setTab(v as TabKey); localStorageSet('tab', v); };

  return (
    <AppShell mobileNav={false}>
      <Layout
        contentWidth={640}
        header={<LayoutHeader padding={3} hasDivider><Brand /></LayoutHeader>}
        content={
          <LayoutContent padding={4}>
            {tab === 'today' && <Today name={name || 'there'} />}
            {tab === 'log' && <Placeholder title="Log a meal" description="Photograph a meal and the AI estimates it. Arrives in phase 3." />}
            {tab === 'coach' && <Placeholder title="Coach" description="Ask about your meals and glucose. Arrives in phase 5." />}
            {tab === 'insights' && <Placeholder title="Insights" description="What each meal and walk did to your glucose, and your weekly report. Arrives in phase 4." />}
            {tab === 'me' && <Me session={session} onProfileChange={loadName} />}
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
