/**
 * "Getting set up": the first-days checklist on Today. Each step ticks itself off from real data (a Health Connect
 * connection, sensor readings arriving, reminders on, a first meal, a first finger-prick, a goal, a family link), so nobody has to mark anything.
 * Optional steps can be skipped; the whole card can be hidden; it disappears once everything is done.
 */
import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {CheckCircleIcon} from '@heroicons/react/24/solid';
import {supabase} from '../lib/supabase';
import {canRemind, readSettings} from '../lib/reminders';
import {track} from '../lib/analytics';

type Go = (tab: 'log' | 'me', panel?: 'meal' | 'reading') => void;
type Step = {key: string; title: string; detail: string; done: boolean; optional?: boolean; action?: {label: string; go: 'log' | 'me'; panel?: 'meal' | 'reading'}};

const get = (k: string) => { try { return localStorage.getItem('te-setup-' + k); } catch { return null; } };
const set = (k: string) => { try { localStorage.setItem('te-setup-' + k, '1'); } catch { /* private mode */ } };

export function SetupChecklist({uid, onGo, refreshKey = 0}: {uid: string; onGo: Go; refreshKey?: number}) {
  const [state, setState] = useState<{hc: boolean; cgm: boolean; meal: boolean; finger: boolean; goal: boolean; family: boolean} | null>(null);
  const [hidden, setHidden] = useState(() => get('hidden') === '1');
  const [skips, setSkips] = useState(() => ({cgm: get('skip-cgm') === '1', finger: get('skip-finger') === '1', family: get('skip-family') === '1', goal: get('skip-goal') === '1'}));

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 14 * 864e5).toISOString();
    const [hc, cgm, meal, finger, goal, fam] = await Promise.all([
      supabase.from('connections').select('status').eq('user_id', uid).eq('provider', 'health_connect').maybeSingle(),
      supabase.from('glucose_readings').select('id').eq('user_id', uid).in('source', ['health_connect', 'dexcom_api', 'clarity_csv']).gte('measured_at', since).limit(1),
      supabase.from('meals').select('id').eq('user_id', uid).limit(1),
      supabase.from('glucose_readings').select('id').eq('user_id', uid).eq('source', 'fingerprick').limit(1),
      supabase.from('goals').select('id').eq('user_id', uid).limit(1),
      supabase.from('family_links').select('id').or(`owner_id.eq.${uid},viewer_id.eq.${uid}`).eq('status', 'accepted').limit(1),
    ]);
    setState({hc: ['connected', 'error'].includes(hc.data?.status ?? ''), cgm: !!cgm.data?.length, meal: !!meal.data?.length, finger: !!finger.data?.length, goal: !!goal.data?.length, family: !!fam.data?.length});
  }, [uid]);
  useEffect(() => { load(); }, [load, refreshKey]);

  if (hidden || !state) return null;
  const phone = canRemind();
  const steps: Step[] = [
    {key: 'hc', title: 'Connect Health Connect', done: state.hc, action: {label: 'Go to Me', go: 'me'},
      detail: phone ? 'Me → Connect Health Connect, and allow everything. Brings in steps, sleep, heart rate and glucose.' : 'Only in the phone app.'},
    {key: 'cgm', title: 'Share your Dexcom readings', done: state.cgm || skips.cgm, optional: true,
      detail: 'In the Dexcom app: Settings → Connections → Health Connect, turn it on. Readings arrive about 3 hours later.'},
    {key: 'rem', title: 'Switch on meal reminders', done: phone && readSettings().on, action: {label: 'Go to Me', go: 'me'},
      detail: phone ? 'A nudge at breakfast, lunch and dinner to photograph your plate.' : 'Only in the phone app.'},
    {key: 'meal', title: 'Log your first meal', done: state.meal, action: {label: 'Log a meal', go: 'log', panel: 'meal'},
      detail: 'Photograph your plate before you eat, with a coin beside it.'},
    {key: 'finger', title: 'Add your first finger-prick', done: state.finger || skips.finger, optional: true, action: {label: 'Add a reading', go: 'log', panel: 'reading'},
      detail: 'Photograph your meter screen or type the number in. It shows beside your sensor on Today, so you can see how the two compare.'},
    {key: 'goal', title: 'Set a goal', done: state.goal || skips.goal, optional: true, action: {label: 'Go to Me', go: 'me'},
      detail: 'Me → Your goals. Pick a habit like a walk after dinner, or add a target your doctor gave you.'},
    {key: 'family', title: 'Join your family', done: state.family || skips.family, optional: true, action: {label: 'Go to Me', go: 'me'},
      detail: 'Me → Family: create an invite code, or enter one from family.'},
  ];
  const doneCount = steps.filter(s => s.done).length;
  if (doneCount === steps.length) return null;

  const skip = (k: 'cgm' | 'finger' | 'goal' | 'family') => { set('skip-' + k); setSkips(s => ({...s, [k]: true})); track('setup_step_skipped', {source: k}); };

  return (
    <Card padding={4}>
      <VStack gap={3}>
        <HStack justify="between" vAlign="center">
          <VStack gap={0.5}>
            <Heading level={2}>Getting set up</Heading>
            <Text type="supporting">{doneCount} of {steps.length} done</Text>
          </VStack>
          <Button variant="ghost" size="sm" label="Hide" clickAction={() => { set('hidden'); setHidden(true); track('setup_hidden', {count: doneCount}); }} />
        </HStack>
        {steps.map(s => (
          <HStack key={s.key} gap={3} vAlign="start">
            {s.done ? <Icon icon={CheckCircleIcon} size="lg" color="accent" /> : <EmptyCircle />}
            <VStack gap={1} style={{flex: 1, minWidth: 0}}>
              <Text weight="semibold" color={s.done ? 'secondary' : 'primary'}>{s.title}{s.optional ? ' (optional)' : ''}</Text>
              {!s.done && <Text type="supporting">{s.detail}</Text>}
              {!s.done && (s.action || s.optional) && (
                <HStack gap={2} wrap="wrap">
                  {s.action && <Button size="sm" label={s.action.label} clickAction={() => onGo(s.action!.go, s.action!.panel)} />}
                  {s.key === 'cgm' && <Button variant="ghost" size="sm" label="I don't wear a sensor" clickAction={() => skip('cgm')} />}
                  {s.key === 'finger' && <Button variant="ghost" size="sm" label="I don't use a meter" clickAction={() => skip('finger')} />}
                  {s.key === 'goal' && <Button variant="ghost" size="sm" label="Not now" clickAction={() => skip('goal')} />}
                  {s.key === 'family' && <Button variant="ghost" size="sm" label="Skip" clickAction={() => skip('family')} />}
                </HStack>
              )}
            </VStack>
          </HStack>
        ))}
      </VStack>
    </Card>
  );
}

/** A step still to do: an empty ring the size of the tick icon. */
function EmptyCircle() {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="var(--color-text-secondary)" strokeWidth="1.75" />
    </svg>
  );
}
