/**
 * Your goals: the list on Me (and in the Insights sheet), and the panel to add or change one. Habit goals start with a
 * suggested number; glucose, HbA1c and weight targets start empty and are typed in by the person, from their doctor or
 * their own choice, and say who set them. Private to the person.
 */
import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TextArea} from '@astryxdesign/core/TextArea';
import {DateInput} from '@astryxdesign/core/DateInput';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {List, ListItem} from '@astryxdesign/core/List';
import {CHALLENGES, challengeTitle, deleteGoal, defOf, GLUCOSE_LIMITS, GOAL_DEFS, HBA1C_LIMITS, loadGoals, saveGoal, setBy, targetText, type ChallengeDef, type Goal, type GoalDraft, type GoalKind} from '../lib/goals';
import {useUnits} from '../lib/units';
import {MGDL_PER_MMOL} from '../lib/meter';
import {track} from '../lib/analytics';

/** The goals list with add and change. `compact` drops the heading (used inside the Insights sheet). */
export function GoalsSetup({uid, onChanged, compact = false}: {uid: string; onChanged?: () => void; compact?: boolean}) {
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [editing, setEditing] = useState<GoalDraft | 'pick' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const {unit} = useUnits();
  const load = useCallback(() => loadGoals(uid).then(setGoals, () => setGoals([])), [uid]);
  useEffect(() => { load(); }, [load]);
  const done = (text: string) => { setEditing(null); setNote(text); load(); onChanged?.(); };
  const have = new Set((goals ?? []).filter(g => g.kind !== 'custom' && !g.ends_on).map(g => g.kind));
  const today = new Date().toLocaleDateString('en-CA');
  const running = new Set((goals ?? []).filter(g => g.ends_on && g.ends_on >= today).map(g => g.kind));

  return (
    <VStack gap={3}>
      {!compact && (
        <VStack gap={1}>
          <Heading level={2}>Your goals</Heading>
          <Text type="supporting">Something to aim for. Pick a habit, or add a target your doctor gave you. Insights and the coach show how each week went.</Text>
        </VStack>
      )}
      {note && <Banner status="success" title={note} />}
      {goals && goals.length > 0 && (
        <List edge="outset">
          {goals.map(g => (
            <ListItem key={g.id} label={g.kind === 'custom' ? g.text ?? '' : g.ends_on ? `${challengeTitle(g)}: ${targetText(g, unit)}` : `${defOf(g.kind).title}: ${targetText(g, unit)}`}
              description={[setBy(g), g.note].filter(Boolean).join('. ')}
              onClick={() => { setNote(null); setEditing({...g}); }} />
          ))}
        </List>
      )}
      {goals && !goals.length && <Text color="secondary">No goals yet.</Text>}
      <HStack><Button label={goals?.length ? 'Add another goal' : 'Set a goal'} clickAction={() => { setNote(null); setEditing('pick'); }} /></HStack>

      <BottomSheet isOpen={editing != null} onOpenChange={o => !o && setEditing(null)} label="Goal" purpose="form" padding={4} height="tall">
        {editing === 'pick' && <Picker have={have} running={running} onPick={k => setEditing(blank(k))} onChallenge={c => setEditing(challengeDraft(c))} onClose={() => setEditing(null)} />}
        {editing && editing !== 'pick' && <GoalForm uid={uid} initial={editing} onDone={done} onClose={() => setEditing(null)} />}
      </BottomSheet>
    </VStack>
  );
}

function blank(kind: GoalKind): GoalDraft {
  const d = defOf(kind);
  return {kind, target: d.start ?? null, unit: kind === 'hba1c' ? '%' : kind === 'morning_glucose' || kind === 'after_meal_glucose' ? 'mmol/L' : kind === 'weight' ? 'kg' : null,
    source: d.group === 'number' ? 'doctor' : 'me', doctor_name: null, note: null, text: null, review_on: null};
}

function challengeDraft(c: ChallengeDef): GoalDraft {
  const start = new Date(), end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + c.days - 1);
  return {...blank(c.kind), target: c.target, source: 'me', set_on: start.toLocaleDateString('en-CA'), ends_on: end.toLocaleDateString('en-CA'), note: null};
}

function Picker({have, running, onPick, onChallenge, onClose}: {have: Set<GoalKind>; running: Set<GoalKind>; onPick: (k: GoalKind) => void; onChallenge: (c: ChallengeDef) => void; onClose: () => void}) {
  const group = (g: 'habit' | 'number' | 'own', title: string, sub: string) => (
    <VStack gap={1}>
      <Text weight="semibold">{title}</Text>
      <Text type="supporting">{sub}</Text>
      <List edge="outset">
        {GOAL_DEFS.filter(d => d.group === g).map(d => (
          <ListItem key={d.kind} label={d.title} description={have.has(d.kind) ? 'Already set: tap it in your list to change it' : d.help}
            isDisabled={have.has(d.kind)} onClick={() => onPick(d.kind)} />
        ))}
      </List>
    </VStack>
  );
  return (
    <VStack gap={4}>
      <HStack justify="between" vAlign="center"><Heading level={2}>Add a goal</Heading><Button variant="ghost" label="Close" clickAction={onClose} /></HStack>
      <VStack gap={1}>
        <Text weight="semibold">Challenges</Text>
        <Text type="supporting">A short push of 1 or 2 weeks, starting today. Good for trying a habit and seeing it on your curves.</Text>
        <List edge="outset">
          {CHALLENGES.map(c => (
            <ListItem key={c.id} label={c.title} description={running.has(c.kind) ? 'A challenge like this is already running' : c.help}
              isDisabled={running.has(c.kind)} onClick={() => onChallenge(c)} />
          ))}
        </List>
      </VStack>
      {group('habit', 'Habits', 'Small things to do most days. Each starts with a suggestion you can change.')}
      {group('number', 'A number from your doctor', 'Type in the target your doctor gave you, or one you chose. The app doesn\'t suggest these.')}
      {group('own', 'In your own words', 'Advice from your doctor, or anything else you want to keep in mind.')}
    </VStack>
  );
}

function GoalForm({uid, initial, onDone, onClose}: {uid: string; initial: GoalDraft; onDone: (text: string) => void; onClose: () => void}) {
  const [d, setD] = useState<GoalDraft>(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const {unit} = useUnits();
  const def = defOf(d.kind);
  const set = (patch: Partial<GoalDraft>) => setD(p => ({...p, ...patch}));
  const glucose = d.kind === 'morning_glucose' || d.kind === 'after_meal_glucose';
  const mg = unit === 'mg/dL';
  // Glucose targets are kept in mmol/L and shown in the person's unit.
  const shown = glucose && d.target != null ? (mg ? Math.round(d.target * MGDL_PER_MMOL) : d.target) : d.target;
  const setShown = (v: number | null) => set({target: glucose && v != null && mg ? Math.round((v / MGDL_PER_MMOL) * 100) / 100 : v});

  const check = (): string | null => {
    if (d.kind === 'custom') return d.text?.trim() ? null : 'Write the goal in a few words.';
    const t = d.target;
    if (t == null) return 'Enter the target.';
    if (glucose) return t < GLUCOSE_LIMITS.min || t > GLUCOSE_LIMITS.max
      ? `Glucose targets go from ${mg ? Math.round(GLUCOSE_LIMITS.min * MGDL_PER_MMOL) : GLUCOSE_LIMITS.min} to ${mg ? Math.round(GLUCOSE_LIMITS.max * MGDL_PER_MMOL) : GLUCOSE_LIMITS.max} ${unit}. Check the number.` : null;
    if (d.kind === 'hba1c') { const l = HBA1C_LIMITS[d.unit ?? '%']; return t < l.min || t > l.max ? `HbA1c targets in ${d.unit} go from ${l.min} to ${l.max}. Check the number and the unit.` : null; }
    if (def.min != null && def.max != null && (t < def.min || t > def.max)) return `Choose between ${def.min.toLocaleString('en-AU')} and ${def.max.toLocaleString('en-AU')}.`;
    return null;
  };
  const save = async () => {
    const problem = check();
    if (problem) { setError(problem); return; }
    setBusy('save'); setError(null);
    try {
      await saveGoal(uid, d);
      track('goal_saved', {source: d.kind, edited: !!d.id});
      onDone(d.id ? 'Goal updated.' : 'Goal set. You\'ll see how each week goes on Insights.');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); setBusy(null); }
  };
  const remove = async () => {
    setBusy('remove');
    try { await deleteGoal(d.id!); track('goal_removed', {source: d.kind}); onDone('Goal removed.'); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); setBusy(null); }
  };

  if (d.ends_on) {
    const days = Math.round((Date.parse(`${d.ends_on}T12:00:00`) - Date.parse(`${d.set_on ?? new Date().toLocaleDateString('en-CA')}T12:00:00`)) / 864e5) + 1;
    return (
      <VStack gap={4}>
        <HStack justify="between" vAlign="center"><Heading level={2}>{d.id ? 'Your challenge' : 'Start a challenge'}</Heading><Button variant="ghost" label="Close" clickAction={onClose} /></HStack>
        {error && <Banner status="error" title={error} />}
        <Text weight="semibold">{defOf(d.kind).title}: {d.target} in {days} days</Text>
        <Text type="supporting">{d.id ? `Runs until ${new Date(`${d.ends_on}T12:00:00`).toLocaleDateString('en-AU', {weekday: 'long', day: 'numeric', month: 'long'})}. Progress shows on Insights under Your goals.` : `Starts today and ends ${new Date(`${d.ends_on}T12:00:00`).toLocaleDateString('en-AU', {weekday: 'long', day: 'numeric', month: 'long'})}. Progress shows on Insights, and the coach will cheer you on.`}</Text>
        <HStack gap={2} wrap="wrap">
          {!d.id && <Button variant="primary" label="Start challenge" isLoading={busy === 'save'} clickAction={async () => {
            setBusy('save'); setError(null);
            try { await saveGoal(uid, d); track('challenge_started', {source: d.kind, count: days}); onDone('Challenge started. Good luck.'); }
            catch (e) { setError(e instanceof Error ? e.message : String(e)); setBusy(null); }
          }} />}
          {d.id && !confirmRemove && <Button variant="ghost" label="Remove challenge" clickAction={() => setConfirmRemove(true)} />}
          {confirmRemove && <Button variant="destructive" label="Remove for good" isLoading={busy === 'remove'} clickAction={remove} />}
        </HStack>
      </VStack>
    );
  }

  return (
    <VStack gap={4}>
      <HStack justify="between" vAlign="center"><Heading level={2}>{def.title}</Heading><Button variant="ghost" label="Close" clickAction={onClose} /></HStack>
      {error && <Banner status="error" title={error} />}
      <Text type="supporting">{def.help}</Text>

      {d.kind === 'custom' && <TextInput label="Your goal" value={d.text ?? ''} onChange={v => set({text: v})} placeholder="For example: half the rice, more dhal" />}
      {def.group === 'habit' && (
        <NumberInput label="Aim for" units={def.per} step={def.step} min={def.min} max={def.max} value={d.target} onChange={v => set({target: v})} />
      )}
      {glucose && (
        <NumberInput label="At or under" units={unit} step={mg ? 1 : 0.1} value={shown} onChange={setShown}
          description="The number your doctor gave you, or one you chose." />
      )}
      {d.kind === 'hba1c' && (
        <VStack gap={2}>
          <SegmentedControl label="Unit on your blood test" value={d.unit ?? '%'} layout="fill" onChange={v => set({unit: v, target: null})}>
            <SegmentedControlItem value="%" label="%" />
            <SegmentedControlItem value="mmol/mol" label="mmol/mol" />
          </SegmentedControl>
          <NumberInput label="At or under" units={d.unit ?? '%'} step={HBA1C_LIMITS[d.unit ?? '%'].step} value={d.target} onChange={v => set({target: v})}
            description="The number your doctor gave you, or one you chose." />
        </VStack>
      )}
      {d.kind === 'weight' && (
        <NumberInput label="Target weight" units="kg" step={0.1} min={def.min} max={def.max} value={d.target} onChange={v => set({target: v})}
          description="A weight you and your doctor agreed on, or one you chose." />
      )}

      <SegmentedControl label="Who set this goal?" value={d.source} layout="fill" onChange={v => set({source: v as 'me' | 'doctor'})}>
        <SegmentedControlItem value="me" label="Me" />
        <SegmentedControlItem value="doctor" label="My doctor" />
      </SegmentedControl>
      {d.source === 'doctor' && <TextInput label="Doctor's name" value={d.doctor_name ?? ''} onChange={v => set({doctor_name: v})} isOptional autoCapitalize="words" />}
      <TextArea label={d.source === 'doctor' ? 'What your doctor said' : 'Note'} value={d.note ?? ''} onChange={v => set({note: v})} isOptional rows={3} maxLength={500} />
      <DateInput label={d.kind === 'hba1c' ? 'Next blood test' : 'Next check-up'} value={(d.review_on ?? undefined) as ISODateString | undefined} onChange={v => set({review_on: v ?? null})} isOptional />

      <HStack gap={2} wrap="wrap">
        <Button variant="primary" label={d.id ? 'Save changes' : 'Set this goal'} isLoading={busy === 'save'} clickAction={save} />
        {d.id && !confirmRemove && <Button variant="ghost" label="Remove goal" clickAction={() => setConfirmRemove(true)} />}
        {confirmRemove && <Button variant="destructive" label="Remove for good" isLoading={busy === 'remove'} clickAction={remove} />}
      </HStack>
      <Text type="supporting">Wellness goals only. Your doctor stays in charge of your care and any targets.</Text>
    </VStack>
  );
}
