/**
 * "Bring in what another AI knows" (Me): copy a ready-made request into ChatGPT, Gemini or similar, paste its answer
 * back (or add a text file), and tick what to keep. Goals, coach notes, weigh-ins and blood tests go into the same places
 * as when they're added by hand, so the coach uses them from the next question.
 */
import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {TextArea} from '@astryxdesign/core/TextArea';
import {FileInput} from '@astryxdesign/core/FileInput';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {DateInput} from '@astryxdesign/core/DateInput';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {ASK_OTHER_AI, readStory, saveStory, type StoryRead, type StorySaved} from '../lib/story';
import {defOf} from '../lib/goals';
import {track} from '../lib/analytics';

const MAX = 30_000;
type Step = 'paste' | 'review' | 'done';

export function ImportStory({uid, onSaved}: {uid: string; onSaved: () => void}) {
  const [open, setOpen] = useState(false);
  return (
    <VStack gap={3}>
      <VStack gap={1}>
        <Heading level={2}>Bring in what another AI knows</Heading>
        <Text type="supporting">Already told ChatGPT, Gemini or another AI about your health? Bring it here, so the coach knows your goals, routine and results too.</Text>
      </VStack>
      <HStack><Button label="Bring it in" clickAction={() => setOpen(true)} /></HStack>
      <BottomSheet isOpen={open} onOpenChange={o => !o && setOpen(false)} label="Bring in what another AI knows" padding={4} height="tall">
        {open && <Flow uid={uid} onClose={() => setOpen(false)} onSaved={onSaved} />}
      </BottomSheet>
    </VStack>
  );
}

function goalLine(g: StoryRead['goals'][number]) {
  if (g.kind === 'custom') return g.text;
  const d = defOf(g.kind);
  const unit = g.kind === 'hba1c' ? (g.unit.includes('mol') ? ' mmol/mol' : '%') : g.kind === 'weight' ? ' kg' : g.kind.endsWith('glucose') ? ' mmol/L' : ` ${d.per}`;
  return `${d.title}: ${g.target}${unit}`;
}
const bodyLine = (b: StoryRead['body'][number]) =>
  [b.weight_kg != null && `${b.weight_kg} kg`, b.body_fat_pct != null && `${b.body_fat_pct}% body fat`, b.fat_mass_kg != null && `fat ${b.fat_mass_kg} kg`,
    b.lean_mass_kg != null && `lean ${b.lean_mass_kg} kg`].filter(Boolean).join(', ');

function Flow({uid, onClose, onSaved}: {uid: string; onClose: () => void; onSaved: () => void}) {
  const [step, setStep] = useState<Step>('paste');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [read, setRead] = useState<StoryRead | null>(null);
  const [keep, setKeep] = useState<Record<string, boolean>>({});
  const [dates, setDates] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<StorySaved | null>(null);

  const copy = async () => {
    try { await navigator.clipboard.writeText(ASK_OTHER_AI); setCopied(true); track('story_request_copied'); }
    catch { setError('Copying didn\'t work here. Select the request above and copy it yourself.'); }
  };
  const addFile = async (f: File | null) => {
    setFile(f); setError(null);
    if (!f) return;
    if (f.size > 200_000) { setError('That file is too big. Paste the part about your health instead.'); return; }
    setText((await f.text()).slice(0, MAX));
  };
  const sort = async () => {
    setBusy(true); setError(null);
    try {
      const r = await readStory(text);
      setRead(r);
      const k: Record<string, boolean> = {};
      r.goals.forEach((_, i) => (k[`g${i}`] = true)); r.notes.forEach((_, i) => (k[`n${i}`] = true));
      r.body.forEach((_, i) => (k[`b${i}`] = true)); r.labs.forEach((_, i) => (k[`l${i}`] = true));
      setKeep(k); setDates({}); setStep('review');
      track('story_read', {count: r.goals.length + r.notes.length + r.body.length + r.labs.length});
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  };

  if (step === 'paste') return (
    <VStack gap={4}>
      <VStack gap={2}>
        <Heading level={3}>1. Ask your other AI</Heading>
        <Text type="supporting">Copy this request, paste it into the chat where you've talked about your health, and send it.</Text>
        <Card variant="muted" padding={3}><Text size="sm">{ASK_OTHER_AI}</Text></Card>
        <HStack><Button label={copied ? 'Copied' : 'Copy the request'} clickAction={copy} /></HStack>
      </VStack>
      <VStack gap={2}>
        <Heading level={3}>2. Paste its answer</Heading>
        <TextArea label="Its answer" isLabelHidden value={text} onChange={v => setText(v.slice(0, MAX))} rows={8}
          placeholder="Paste the whole answer here" />
        <FileInput label="Or add a text file" accept=".txt,.md,.json,text/plain,text/markdown,application/json" value={file}
          onChange={f => addFile(Array.isArray(f) ? f[0] ?? null : f)} placeholder="Choose a .txt, .md or .json file" />
      </VStack>
      {error && <Banner status="error" title={error} />}
      <HStack gap={2}>
        <Button variant="primary" label="Sort it" isDisabled={text.trim().length < 20} isLoading={busy} clickAction={sort} />
        <Button variant="ghost" label="Cancel" clickAction={onClose} />
      </HStack>
      <Text type="supporting">Our AI reads what you paste to sort it. Nothing is kept until you tick it on the next screen. Symptoms, medicines, supplements and the other AI's advice are left out.</Text>
    </VStack>
  );

  if (step === 'review' && read) {
    const ticked = (k: string) => !!keep[k];
    const needsDate = [...read.body.map((b, i) => ({k: `b${i}`, d: b.date})), ...read.labs.map((l, i) => ({k: `l${i}`, d: l.date}))]
      .filter(x => ticked(x.k) && !x.d && !dates[x.k]);
    const count = Object.values(keep).filter(Boolean).length;
    const tick = (k: string) => (v: boolean) => setKeep({...keep, [k]: v});
    const dateFor = (k: string, label: string) => (
      <DateInput label={label} value={(dates[k] || undefined) as ISODateString | undefined} onChange={v => setDates({...dates, [k]: v ?? ''})} />
    );
    const save = async () => {
      setBusy(true); setError(null);
      try {
        const res = await saveStory(uid, {
          goals: read.goals.filter((_, i) => ticked(`g${i}`)),
          notes: read.notes.filter((_, i) => ticked(`n${i}`)),
          body: read.body.map((b, i) => ({...b, date: b.date || dates[`b${i}`]})).filter((_, i) => ticked(`b${i}`)),
          labs: read.labs.map((l, i) => ({...l, date: l.date || dates[`l${i}`]})).filter((_, i) => ticked(`l${i}`)),
        });
        setSaved(res); setStep('done'); onSaved();
        track('story_saved', {count: res.goals + res.notes + res.body + res.labs});
      } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
      setBusy(false);
    };
    const nothing = !read.goals.length && !read.notes.length && !read.body.length && !read.labs.length;
    return (
      <VStack gap={4}>
        <VStack gap={1}>
          <Heading level={3}>Tick what to keep</Heading>
          <Text type="supporting">{read.summary || 'Here is what was found.'} Untick anything that's wrong or out of date.</Text>
        </VStack>
        {read.goals.length > 0 && (
          <VStack gap={2}>
            <Text weight="semibold">Goals</Text>
            {read.goals.map((g, i) => (
              <CheckboxInput key={i} label={goalLine(g)} value={ticked(`g${i}`)} onChange={tick(`g${i}`)}
                description={[g.set_by === 'doctor' ? 'Set by your doctor' : 'Your own goal', g.note].filter(Boolean).join('. ')} />
            ))}
          </VStack>
        )}
        {read.notes.length > 0 && (
          <VStack gap={2}>
            <Text weight="semibold">For the coach to know</Text>
            {read.notes.map((t, i) => <CheckboxInput key={i} label={t} value={ticked(`n${i}`)} onChange={tick(`n${i}`)} />)}
          </VStack>
        )}
        {read.body.length > 0 && (
          <VStack gap={2}>
            <Text weight="semibold">Weight and body scans</Text>
            {read.body.map((b, i) => (
              <VStack key={i} gap={1}>
                <CheckboxInput label={bodyLine(b)} value={ticked(`b${i}`)} onChange={tick(`b${i}`)}
                  description={[b.label, b.date || 'No date given'].filter(Boolean).join(', ')} />
                {ticked(`b${i}`) && !b.date && dateFor(`b${i}`, 'When was this?')}
              </VStack>
            ))}
          </VStack>
        )}
        {read.labs.length > 0 && (
          <VStack gap={2}>
            <Text weight="semibold">Blood tests</Text>
            {read.labs.map((l, i) => (
              <VStack key={i} gap={1}>
                <CheckboxInput label={`${l.name}: ${l.value ?? l.value_text}${l.unit ? ` ${l.unit}` : ''}`} value={ticked(`l${i}`)} onChange={tick(`l${i}`)}
                  description={l.date || 'No date given'} />
                {ticked(`l${i}`) && !l.date && dateFor(`l${i}`, 'When was the test?')}
              </VStack>
            ))}
          </VStack>
        )}
        {nothing && <Banner status="info" title="Nothing to bring in was found. Try asking your other AI with the request on the first screen." />}
        {read.left_out.length > 0 && (
          <VStack gap={1}>
            <Text weight="semibold">Left out</Text>
            <Text type="supporting">{read.left_out.join('. ')}. These stay between you and your doctor.</Text>
          </VStack>
        )}
        {error && <Banner status="error" title={error} />}
        {needsDate.length > 0 && <Text type="supporting">Add a date to each ticked reading, or untick it.</Text>}
        <HStack gap={2} wrap="wrap">
          <Button variant="primary" label={count ? `Keep ${count} item${count === 1 ? '' : 's'}` : 'Keep'} isDisabled={!count || needsDate.length > 0} isLoading={busy} clickAction={save} />
          <Button variant="ghost" label="Back" clickAction={() => setStep('paste')} />
        </HStack>
      </VStack>
    );
  }

  const parts = saved ? [saved.goals && `${saved.goals} goal${saved.goals === 1 ? '' : 's'}`, saved.notes && `${saved.notes} note${saved.notes === 1 ? '' : 's'} for the coach`,
    saved.body && `${saved.body} weigh-in${saved.body === 1 ? '' : 's'} or scan${saved.body === 1 ? '' : 's'}`, saved.labs && `${saved.labs} blood test result${saved.labs === 1 ? '' : 's'}`].filter(Boolean) : [];
  return (
    <VStack gap={4}>
      <Banner status="success" title={parts.length ? `Saved ${parts.join(', ')}.` : 'Nothing new was saved.'} />
      {saved && saved.skipped.length > 0 && <Text type="supporting">Not added: {saved.skipped.join('; ')}.</Text>}
      <Text type="supporting">The coach uses these from your next question. You can change any of them on Me, under Your goals, What the coach knows about you, and Body and blood tests.</Text>
      <HStack><Button variant="primary" label="Done" clickAction={onClose} /></HStack>
    </VStack>
  );
}
