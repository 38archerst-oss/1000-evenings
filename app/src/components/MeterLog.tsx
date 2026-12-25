import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Banner} from '@astryxdesign/core/Banner';
import {TextInput} from '@astryxdesign/core/TextInput';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {DateTimeInput, type ISODateTimeString} from '@astryxdesign/core/DateTimeInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Thumbnail} from '@astryxdesign/core/Thumbnail';
import {List, ListItem} from '@astryxdesign/core/List';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {supabase} from '../lib/supabase';
import {useUnits} from '../lib/units';
import {capturePhoto, type Photo} from '../lib/photos';
import {MARKERS, deleteMeterReading, editMeterReading, fromMmol, readMeterPhotos, saveMeterAverages, saveMeterReadings, toMmol, uploadMeterPhoto,
  type Draft, type MeterRead, type Unit} from '../lib/meter';
import {track} from '../lib/analytics';
import {TapCue} from './TapCue';

type Note = {status: 'error' | 'success' | 'info' | 'warning'; text: string};
type Saved = {id: string; measured_at: string; glucose_mmol: number | null; out_of_range: string | null; ketone_mmol: number | null;
  meal_marker: string | null; is_control_solution: boolean; photo_paths: string[]; entered_unit: Unit; edited_at: string | null};
type Editing = {id: string; when: ISODateTimeString; value: number | null; unit: Unit; hiLo: 'HI' | 'LO' | 'none'; marker: Draft['marker'];
  hasKetone: boolean; confirmDelete?: boolean; error?: string};

const MAX_PHOTOS = 6;
const pad = (n: number) => String(n).padStart(2, '0');
const toLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` as ISODateTimeString;
/**
 * When a meter reading was taken, from the date and time the AI read off the screen. Never quietly "now": if the date or
 * time is missing, or would be in the future, it makes the best guess and returns a note asking the person to check.
 */
function readingTime(date: string, time: string): {when: ISODateTimeString; note?: string} {
  const now = new Date();
  const okTime = /^\d{2}:\d{2}$/.test(time) ? time : '';
  let d = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '';
  if (d && okTime && fromLocal(`${d}T${okTime}`) > new Date(now.getTime() + 10 * 60e3)) {
    // In the future: the day and month were probably swapped (12-11 read as 11 December instead of 12 November).
    const [y, m, dd] = d.split('-');
    const swapped = Number(dd) <= 12 ? `${y}-${dd}-${m}` : '';
    if (swapped && fromLocal(`${swapped}T${okTime}`) <= now) return {when: `${swapped}T${okTime}` as ISODateTimeString, note: 'Date read as day and month swapped: check it.'};
    d = '';
  }
  if (d && okTime) return {when: `${d}T${okTime}` as ISODateTimeString};
  if (okTime) {
    // A time but no date: today, or yesterday if that time hasn't come yet today.
    const today = toLocal(now).slice(0, 10);
    const t = fromLocal(`${today}T${okTime}`) > now ? toLocal(new Date(now.getTime() - 864e5)).slice(0, 10) : today;
    return {when: `${t}T${okTime}` as ISODateTimeString, note: 'The meter didn\'t show a date. Check the day.'};
  }
  return {when: toLocal(now), note: 'No date or time could be read from the meter. Set when you took it.'};
}

const fromLocal = (s: string) => { const m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date(); };
const blank = (unit: Unit): Draft => ({include: true, value: null, unit, hiLo: 'none', ketone: null, when: toLocal(new Date()), marker: 'none',
  control: false, rangeIndicator: '', tags: [], screenTime: '', fromPhoto: null});

export function MeterLog({uid, onSaved}: {uid: string; onSaved?: () => void}) {
  const [notice, onNotice] = useState<Note | null>(null);
  const {unit, setUnit: savePreference} = useUnits(); // the same unit setting as the rest of the app
  const [batch, setBatch] = useState(() => crypto.randomUUID());
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [paths, setPaths] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>(() => [blank(unit)]);
  const [read, setRead] = useState<MeterRead | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [recent, setRecent] = useState<Saved[]>([]);
  const [confirming, setConfirming] = useState(false); // "When was each reading taken?" before saving photo readings
  const [editing, setEditing] = useState<Editing | null>(null);

  const loadRecent = useCallback(async () => {
    const {data} = await supabase.from('meter_readings').select('id, measured_at, glucose_mmol, out_of_range, ketone_mmol, meal_marker, is_control_solution, photo_paths, entered_unit, edited_at')
      .eq('user_id', uid).order('measured_at', {ascending: false}).limit(8);
    setRecent((data as Saved[]) ?? []);
  }, [uid]);
  useEffect(() => { loadRecent(); }, [loadRecent]);
  // Empty readings follow the unit setting (it can load a moment after this opens).
  useEffect(() => { setDrafts(d => d.map(x => (x.value == null ? {...x, unit} : x))); }, [unit]);

  const chooseUnit = (u: Unit) => savePreference(u);

  const run = async (key: string, fn: () => Promise<Note | void>) => {
    setBusy(key); onNotice(null);
    try { const n = await fn(); if (n) onNotice(n); } catch (e) { onNotice({status: 'error', text: e instanceof Error ? e.message : String(e)}); }
    setBusy(null);
  };

  const addPhoto = (source: 'camera' | 'gallery') => run('photo', async () => {
    const p = await capturePhoto(source);
    if (p) { setPhotos(prev => [...prev, p].slice(0, MAX_PHOTOS)); setPaths([]); track('meal_photo_taken', {source: `meter-${source}`}); }
  });

  const uploadAll = async () => {
    if (paths.length === photos.length) return paths;
    const up: string[] = [];
    for (const [i, p] of photos.entries()) up.push(await uploadMeterPhoto(uid, batch, i + 1, p.blob));
    setPaths(up);
    return up;
  };

  const readPhotos = () => run('read', async () => {
    const up = await uploadAll();
    const r = await readMeterPhotos(up);
    setRead(r);
    track('meal_estimated', {ok: true, source: 'meter', count: r.readings.length});
    if (!r.readings.length) return {status: 'warning', text: r.warnings.length ? `No reading found. The meter shows: ${r.warnings.join(', ')}.` : 'No reading could be found on these photos. Type it in below.'};
    // A time the person already set (before tapping Read) wins over the meter's for a single reading, and fills in
    // any reading whose date couldn't be read for sure.
    const typed = drafts.length === 1 && drafts[0].whenSetByYou ? drafts[0].when : null;
    const timeFor = (x: MeterRead['readings'][number]) => {
      const t = readingTime(x.date, x.time);
      return typed && (r.readings.length === 1 || t.note) ? {when: typed, note: undefined, mine: true} : {...t, mine: false};
    };
    setDrafts(r.readings.map(x => {
      const {when, note, mine} = timeFor(x);
      return {include: !x.is_control_solution, value: x.glucose_value, unit: x.unit === 'unknown' ? unit : x.unit, hiLo: x.hi_lo, ketone: x.ketone_mmol,
        when, timeNote: note, whenSetByYou: mine, marker: x.meal_marker, control: x.is_control_solution, rangeIndicator: x.range_indicator, tags: x.tags,
        screenTime: [x.date_shown || x.date, x.time_shown || x.time].filter(Boolean).join(' '), fromPhoto: x.photo,
        aiOriginal: {value: x.glucose_value, unit: x.unit, hi_lo: x.hi_lo, date_shown: x.date_shown, time_shown: x.time_shown, date: x.date, time: x.time, meal_marker: x.meal_marker}};
    }));
    const unsure = r.readings.map(x => timeFor(x).note).filter(Boolean).length;
    const parts = [`Found ${r.readings.length} reading${r.readings.length === 1 ? '' : 's'}`];
    if (r.averages.length) parts.push(`${r.averages.length} average${r.averages.length === 1 ? '' : 's'}`);
    let text = `${parts.join(' and ')}. Check each one, then save.`;
    if (unsure) text += ` ${unsure === 1 ? 'One reading needs' : `${unsure} readings need`} the date or time checked.`;
    if (r.insulin_shown) text += ' The meter also shows insulin doses; the app doesn\'t record those.';
    if (r.warnings.length) text += ` The meter shows: ${r.warnings.join(', ')}.`;
    return {status: r.confidence === 'low' ? 'warning' : 'info', text};
  });

  const update = (i: number, patch: Partial<Draft>) => setDrafts(d => d.map((x, j) => (j === i ? {...x, ...patch} : x)));

  const reset = () => {
    photos.forEach(p => URL.revokeObjectURL(p.url));
    setPhotos([]); setPaths([]); setRead(null); setNote(''); setBatch(crypto.randomUUID()); setDrafts([blank(unit)]);
  };

  // Readings read from a photo whose time the person hasn't set themselves: asked about before saving, because the
  // meter's date and time are easy to misread or missing.
  const toConfirm = drafts.map((d, i) => ({d, i})).filter(({d}) => d.include && d.fromPhoto != null && !d.whenSetByYou);

  const save = (confirmed = false) => run('save', async () => {
    const chosen = drafts.filter(d => d.include);
    if (!chosen.length) return {status: 'error', text: 'Tick at least one reading to save.'};
    for (const d of chosen) {
      if (d.value == null && d.hiLo === 'none' && d.ketone == null) return {status: 'error', text: 'Each reading needs a glucose number, HI or LO, or a ketone number.'};
      if (d.value != null) { const m = toMmol(d.value, d.unit); if (!(m > 0 && m < 40)) return {status: 'error', text: `${d.value} ${d.unit} doesn't look right. Check the unit.`}; }
    }
    if (!confirmed && toConfirm.length) { setConfirming(true); return; }
    const future = chosen.find(d => fromLocal(d.when).getTime() > Date.now() + 5 * 60e3);
    if (future) return {status: 'error', text: 'A reading is set to a time that hasn\'t happened yet. Check when it was taken.'};
    setConfirming(false);
    const up = photos.length ? await uploadAll() : [];
    const n = await saveMeterReadings(uid, chosen.map(d => ({...d, when: fromLocal(d.when)})), {photoPaths: up, note, read, meter: read?.meter});
    if (read?.averages.length) await saveMeterAverages(uid, read, up);
    track('fingerprick_saved', {count: n, with_photo: up.length > 0, edited: !!read});
    reset(); loadRecent(); onSaved?.();
    return {status: 'success', text: `Saved ${n} reading${n === 1 ? '' : 's'}${up.length ? ` with ${up.length} photo${up.length === 1 ? '' : 's'}` : ''}.`};
  });

  const startEdit = (r: Saved): Editing => ({
    id: r.id, when: toLocal(new Date(r.measured_at)), unit, marker: (r.meal_marker ?? 'none') as Draft['marker'], hasKetone: r.ketone_mmol != null,
    hiLo: (r.out_of_range as 'HI' | 'LO' | null) ?? 'none',
    value: r.glucose_mmol == null ? null : unit === 'mg/dL' ? Math.round(fromMmol(Number(r.glucose_mmol), 'mg/dL')) : Number(r.glucose_mmol),
  });

  const saveEdit = async () => {
    if (!editing) return;
    const e = editing, when = fromLocal(e.when);
    const fail = (error: string) => setEditing({...e, error});
    if (when.getTime() > Date.now() + 5 * 60e3) return fail('That time hasn\'t happened yet.');
    if (e.hiLo === 'none' && e.value == null && !e.hasKetone) return fail('Enter the glucose number, or delete the reading.');
    if (e.value != null && e.hiLo === 'none') { const m = toMmol(e.value, e.unit); if (!(m > 0 && m < 40)) return fail(`${e.value} ${e.unit} doesn't look right.`); }
    setBusy('edit');
    try {
      await editMeterReading(e.id, {when, value: e.value, unit: e.unit, hiLo: e.hiLo, marker: e.marker});
      track('fingerprick_edited', {source: 'recent'});
      setEditing(null); loadRecent(); onSaved?.();
      onNotice({status: 'success', text: 'Reading updated.'});
    } catch (err) { fail(err instanceof Error ? err.message : String(err)); }
    setBusy(null);
  };

  const removeReading = async () => {
    if (!editing) return;
    setBusy('delete');
    try {
      await deleteMeterReading(editing.id);
      track('fingerprick_deleted', {source: 'recent'});
      setEditing(null); loadRecent(); onSaved?.();
      onNotice({status: 'success', text: 'Reading deleted.'});
    } catch (err) { setEditing({...editing, error: err instanceof Error ? err.message : String(err)}); }
    setBusy(null);
  };

  const show = (mmol: number | null) => (mmol == null ? '' : `${unit === 'mg/dL' ? Math.round(fromMmol(mmol, 'mg/dL')) : Number(mmol).toFixed(1)} ${unit}`);

  return (
    <VStack gap={4}>
      {notice && <Banner status={notice.status} title={notice.text} />}
      <SegmentedControl label="Unit" value={unit} onChange={v => chooseUnit(v as Unit)} size="sm">
        <SegmentedControlItem value="mmol/L" label="mmol/L" />
        <SegmentedControlItem value="mg/dL" label="mg/dL" />
      </SegmentedControl>

      <VStack gap={2}>
        <Text color="secondary" size="sm">Photograph the meter screen, or type the number in below. Up to {MAX_PHOTOS} photos, including memory screens.</Text>
        {photos.length > 0 && (
          <HStack gap={2} wrap="wrap">
            {photos.map((p, i) => (
              <Thumbnail key={p.url} src={p.url} alt={`Meter photo ${i + 1}`} showRemoveOn="always"
                onRemove={() => { URL.revokeObjectURL(p.url); setPhotos(prev => prev.filter((_, j) => j !== i)); setPaths([]); }} />
            ))}
          </HStack>
        )}
        <HStack gap={2} wrap="wrap">
          <Button label={photos.length ? 'Add another photo' : 'Photograph the meter'} isDisabled={photos.length >= MAX_PHOTOS} isLoading={busy === 'photo'} clickAction={() => addPhoto('camera')} />
          <Button variant="ghost" label="From gallery" isDisabled={photos.length >= MAX_PHOTOS} clickAction={() => addPhoto('gallery')} />
        </HStack>
        {photos.length > 0 && <HStack><Button variant="primary" label="Read the photos" isLoading={busy === 'read'} clickAction={readPhotos} /></HStack>}
      </VStack>

      {drafts.map((d, i) => (
        <Card key={i}>
          <VStack gap={3}>
            {drafts.length > 1 && (
              <CheckboxInput label={`Reading ${i + 1}${d.fromPhoto ? ` (photo ${d.fromPhoto})` : ''}${d.screenTime ? `, screen shows ${d.screenTime}` : ''}`}
                value={d.include} onChange={v => update(i, {include: v})} />
            )}
            {d.hiLo !== 'none' ? (
              <HStack gap={2} align="center">
                <Text weight="semibold">Meter shows {d.hiLo}</Text>
                <Button variant="ghost" size="sm" label="Enter a number instead" clickAction={() => update(i, {hiLo: 'none'})} />
              </HStack>
            ) : (
              <NumberInput label="Glucose" value={d.value} onChange={v => update(i, {value: v})} units={d.unit}
                step={d.unit === 'mg/dL' ? 1 : 0.1} min={d.unit === 'mg/dL' ? 10 : 0.6} max={d.unit === 'mg/dL' ? 700 : 38} />
            )}
            {d.unit !== unit && d.value != null && <Text size="sm" color="secondary">Read as {d.unit} from the meter: {show(toMmol(d.value, d.unit))}.</Text>}
            <DateTimeInput label="Taken at" value={d.when} onChange={v => v && update(i, {when: v, timeNote: undefined, whenSetByYou: true})}
              description={d.timeNote} />
            <Selector label="Meal" value={d.marker} onChange={v => update(i, {marker: v as Draft['marker']})} options={MARKERS} />
            <NumberInput label="Blood ketones (optional)" value={d.ketone} onChange={v => update(i, {ketone: v})} units="mmol/L" step={0.1} min={0} max={9.9}
              description="Only if your meter measures ketones." />
            <CheckboxInput label="Control solution check" description="A test of the meter, not your blood. Kept, but not shown on your glucose curve."
              value={d.control} onChange={v => update(i, {control: v})} />
            {(d.rangeIndicator || d.tags.length > 0) && (
              <Text size="sm" color="secondary">{[d.rangeIndicator && `Meter's range mark: ${d.rangeIndicator}`, d.tags.length && `Tags: ${d.tags.join(', ')}`].filter(Boolean).join('. ')}</Text>
            )}
          </VStack>
        </Card>
      ))}

      {read?.averages.length ? (
        <List edge="outset">
          {read.averages.map((a, i) => (
            <ListItem key={i} label={`${a.days}-day average${a.meal_marker !== 'all' ? `, ${a.meal_marker.replace('_', ' ')}` : ''}`}
              description={a.readings ? `${a.readings} readings, as the meter shows it` : 'As the meter shows it'}
              endContent={<Text hasTabularNumbers>{a.glucose_value} {a.unit === 'unknown' ? unit : a.unit}</Text>} />
          ))}
        </List>
      ) : null}

      <TextInput label="Note (optional)" value={note} onChange={setNote} placeholder="For example: after walking, feeling unwell" />
      <HStack gap={2} wrap="wrap">
        <Button variant="primary" label={drafts.filter(d => d.include).length > 1 ? `Save ${drafts.filter(d => d.include).length} readings` : 'Save reading'}
          isLoading={busy === 'save'} clickAction={() => save()} />
        <Button variant="ghost" label="Add another reading" clickAction={() => setDrafts(d => [...d, blank(unit)])} />
        {(photos.length > 0 || drafts.length > 1 || read) && <Button variant="ghost" label="Start again" clickAction={reset} />}
      </HStack>

      <Dialog isOpen={confirming} onOpenChange={setConfirming} purpose="form" padding={4} width={440}>
        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={2}>When {toConfirm.length === 1 ? 'was this reading' : 'were these readings'} taken?</Heading>
            <Text color="secondary">Meter dates are easy to misread. Check the day and time against the meter, then save.</Text>
          </VStack>
          {notice?.status === 'error' && <Banner status="error" title={notice.text} />}
          {toConfirm.map(({d, i}) => (
            <Card key={i} padding={3}>
              <VStack gap={2}>
                <HStack gap={3} vAlign="center">
                  {d.fromPhoto != null && photos[d.fromPhoto - 1] && <Thumbnail src={photos[d.fromPhoto - 1].url} alt={`Meter photo ${d.fromPhoto}`} />}
                  <VStack gap={0.5}>
                    <Text weight="semibold" hasTabularNumbers>{d.hiLo !== 'none' ? d.hiLo : d.value != null ? `${d.value} ${d.unit}` : d.ketone != null ? `Ketones ${d.ketone} mmol/L` : 'Reading'}</Text>
                    <Text size="sm" color="secondary">{d.screenTime ? `The meter screen shows: ${d.screenTime}` : 'No date or time could be read from the screen'}</Text>
                  </VStack>
                </HStack>
                <DateTimeInput label="Taken at" value={d.when} onChange={v => v && update(i, {when: v, timeNote: undefined})} description={d.timeNote} />
              </VStack>
            </Card>
          ))}
          <HStack gap={2} justify="end">
            <Button variant="ghost" label="Back" clickAction={() => setConfirming(false)} />
            <Button variant="primary" label={toConfirm.length === 1 ? 'Save reading' : 'Save readings'} isLoading={busy === 'save'} clickAction={() => save(true)} />
          </HStack>
        </VStack>
      </Dialog>

      {recent.length > 0 && (
        <VStack gap={2}>
          <Text weight="semibold">Recent readings</Text>
          <List edge="outset">
            {recent.map(r => (
              <ListItem key={r.id} isSelected={editing?.id === r.id}
                onClick={() => setEditing(editing?.id === r.id ? null : startEdit(r))}
                label={new Date(r.measured_at).toLocaleString('en-AU', {weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'})}
                description={[MARKERS.find(m => m.value === r.meal_marker)?.label, r.ketone_mmol != null && `ketones ${r.ketone_mmol} mmol/L`,
                  r.is_control_solution && 'control solution', r.photo_paths.length && `${r.photo_paths.length} photo${r.photo_paths.length === 1 ? '' : 's'}`, r.edited_at && 'edited']
                  .filter(Boolean).join(', ') || undefined}
                endContent={<TapCue kind="expands" isOpen={editing?.id === r.id}><Text hasTabularNumbers>{r.out_of_range ?? show(r.glucose_mmol)}</Text></TapCue>} />
            ))}
          </List>
          {editing && (
            <Card padding={3}>
              <VStack gap={3}>
                <Text weight="semibold">Change this reading</Text>
                {editing.error && <Banner status="error" title={editing.error} />}
                {editing.hiLo !== 'none' ? (
                  <HStack gap={2} vAlign="center">
                    <Text>Meter showed {editing.hiLo}</Text>
                    <Button variant="ghost" size="sm" label="Enter a number instead" clickAction={() => setEditing({...editing, hiLo: 'none'})} />
                  </HStack>
                ) : (
                  <NumberInput label="Glucose" value={editing.value} onChange={v => setEditing({...editing, value: v})} units={editing.unit}
                    step={editing.unit === 'mg/dL' ? 1 : 0.1} min={editing.unit === 'mg/dL' ? 10 : 0.6} max={editing.unit === 'mg/dL' ? 700 : 38} />
                )}
                <DateTimeInput label="Taken at" value={editing.when} onChange={v => v && setEditing({...editing, when: v})} />
                <Selector label="Meal" value={editing.marker} onChange={v => setEditing({...editing, marker: v as Draft['marker']})} options={MARKERS} />
                <HStack gap={2} wrap="wrap">
                  <Button variant="primary" label="Save changes" isLoading={busy === 'edit'} clickAction={saveEdit} />
                  {editing.confirmDelete
                    ? <Button variant="destructive" label="Delete for good" isLoading={busy === 'delete'} clickAction={removeReading} />
                    : <Button variant="ghost" label="Delete reading" clickAction={() => setEditing({...editing, confirmDelete: true})} />}
                  <Button variant="ghost" label="Cancel" clickAction={() => setEditing(null)} />
                </HStack>
                {editing.confirmDelete && <Text type="supporting">Deleting removes the reading and its point on your curve. It can't be undone.</Text>}
              </VStack>
            </Card>
          )}
          <Text type="supporting">Tap a reading to fix its time, number or meal, or to delete it. The meter photo stays with it.</Text>
        </VStack>
      )}
    </VStack>
  );
}
