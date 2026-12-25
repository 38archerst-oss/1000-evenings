/**
 * Insights: "Your goals", how the last 7 days went against each goal the person set. Counts and averages only; numbers
 * from a doctor are shown beside the readings, never judged. Private to the person, so not shown when viewing family.
 */
import {useEffect, useMemo, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {List, ListItem} from '@astryxdesign/core/List';
import {challengeWindow, goalProgress, type GoalInputs} from '../../lib/glucoseMetrics';
import {challengeText, challengeTitle, defOf, loadGoals, progressText, setBy, targetText, type Goal} from '../../lib/goals';
import {loadBody, loadLabs, type BodyRow, type LabResultRow} from '../../lib/health';
import {PREVIEW, sampleBody, sampleLabs} from '../../lib/previewData';
import type {Insights} from '../../lib/insightsData';
import {useUnits} from '../../lib/units';
import {dayOfLocal, hourOfLocal} from './charts';
import {GoalsSetup} from '../Goals';
import {TapCue} from '../TapCue';

const DAY = 864e5;
const a1cUnit = (u: string | null) => (u?.includes('%') ? '%' : u?.toLowerCase().includes('mmol') ? 'mmol/mol' : null);

export function GoalsSection({uid, data, refreshKey}: {uid: string; data: Insights; refreshKey: number}) {
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [body, setBody] = useState<BodyRow[]>([]);
  const [labs, setLabs] = useState<LabResultRow[]>([]);
  const [open, setOpen] = useState(false);
  const [bump, setBump] = useState(0);
  const {unit} = useUnits();

  useEffect(() => {
    loadGoals(uid).then(setGoals, () => setGoals([]));
    if (PREVIEW) { setBody(sampleBody()); setLabs(sampleLabs()); return; }
    loadBody(uid).then(setBody, () => {});
    loadLabs(uid).then(l => setLabs(l.results), () => {});
  }, [uid, refreshKey, bump]);

  const inputs = useMemo<Omit<GoalInputs, 'hba1c'>>(() => {
    const to = Date.now();
    const w = body.find(r => r.weight_kg != null);
    return {
      from: to - 7 * DAY, to,
      meals: data.meals.map(m => ({t: Date.parse(m.eaten_at), mealType: m.meal_type, walkedAfter: m.walkedAfter})),
      days: data.activityDays.map(a => ({day: a.day, steps: a.steps, sleepMinutes: a.sleep})),
      fingers: data.fingers, series: data.series,
      weight: w ? {kg: w.weight_kg!, at: w.measured_at} : null,
    };
  }, [data, body]);

  if (!goals) return null;
  const midnight = (day: string) => new Date(`${day}T00:00:00`).getTime();
  const rows = goals.flatMap(g => {
    // HbA1c is only placed beside a target in the same unit.
    const a1c = labs.find(r => r.test_key === 'hba1c' && r.value != null && a1cUnit(r.unit) === g.unit);
    const w = challengeWindow(g, inputs.to, midnight);
    // Finished challenges stay for a week, then drop off the list (they're still on Me).
    if (w?.finished && inputs.to - w.to > 7 * DAY) return [];
    const inp = {...inputs, ...(w ? {from: w.from, to: w.to} : {}), hba1c: a1c ? {value: a1c.value!, unit: a1c.unit, on: a1c.collected_on} : null};
    const p = goalProgress(g, inp, hourOfLocal, dayOfLocal);
    return [{g, ...(w ? challengeText(g, p, w) : progressText(g, p, unit))}];
  });

  return (
    <VStack gap={3}>
      <VStack gap={1}>
        <Heading level={2}>Your goals</Heading>
        <Text type="supporting">{goals.length ? 'How the last 7 days went.' : 'Set a goal so you have something to aim for. Pick a habit, or add a target your doctor gave you.'}</Text>
      </VStack>
      {rows.length > 0 && (
        <List edge="outset">
          {rows.map(({g, line, figure}) => (
            <ListItem key={g.id} label={g.kind === 'custom' ? g.text ?? '' : g.ends_on ? challengeTitle(g) : `${defOf(g.kind).title}: ${targetText(g, unit)}`}
              description={g.kind === 'custom' ? [setBy(g), g.note].filter(Boolean).join('. ') : g.ends_on ? line : `${line}${line.endsWith('.') ? '' : '.'} ${setBy(g)}.`}
              endContent={<TapCue>{figure ? <Text type="code">{figure}</Text> : undefined}</TapCue>} onClick={() => setOpen(true)} />
          ))}
        </List>
      )}
      <HStack><Button variant={goals.length ? 'ghost' : 'primary'} label={goals.length ? 'Change goals' : 'Set a goal'} clickAction={() => setOpen(true)} /></HStack>
      <BottomSheet isOpen={open} onOpenChange={o => { if (!o) { setOpen(false); setBump(b => b + 1); } }} label="Your goals" purpose="form" padding={4} height="tall">
        <VStack gap={3}>
          <HStack justify="between" vAlign="center"><Heading level={2}>Your goals</Heading><Button variant="ghost" label="Done" clickAction={() => { setOpen(false); setBump(b => b + 1); }} /></HStack>
          <GoalsSetup uid={uid} compact onChanged={() => setBump(b => b + 1)} />
        </VStack>
      </BottomSheet>
    </VStack>
  );
}
