import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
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
import {supabase} from '../lib/supabase';
import {capturePhoto, type Photo} from '../lib/photos';
import {MARKERS, fromMmol, readMeterPhotos, saveMeterAverages, saveMeterReadings, toMmol, uploadMeterPhoto,
  type Draft, type MeterRead, type Unit} from '../lib/meter';
import {track} from '../lib/analytics';

type Note = {status: 'error' | 'success' | 'info' | 'warning'; text: string};
type Saved = {id: string; measured_at: string; glucose_mmol: number | null; out_of_range: string | null; ketone_mmol: number | null;
  meal_marker: string | null; is_control_solution: boolean; photo_paths: string[]; entered_unit: Unit};

const MAX_PHOTOS = 6;
const pad = (n: number) => String(n).padStart(2, '0');
const toLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` as ISODateTimeString;
const fromLocal = (s: string) => { const m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date(); };
const blank = (unit: Unit): Draft => ({include: true, value: null, unit, hiLo: 'none', ketone: null, when: toLocal(new Date()), marker: 'none',
  control: false, rangeIndicator: '', tags: [], screenTime: '', fromPhoto: null});

export function MeterLog({uid, onSaved}: {uid: string; onSaved?: () => void}) {
  const [notice, onNotice] = useState<Note | null>(null);
  const [unit, setUnit] = useState<Unit>('mmol/L');
  const [batch, setBatch] = useState(() => crypto.randomUUID());
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [paths, setPaths] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>(() => [blank('mmol/L')]);
  const [read, setRead] = useState<MeterRead | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [recent, setRecent] = useState<Saved[]>([]);

  const loadRecent = useCallback(async () => {
    const {data} = await supabase.from('meter_readings').select('id, measured_at, glucose_mmol, out_of_range, ketone_mmol, meal_marker, is_control_solution, photo_paths, entered_unit')
      .eq('user_id', uid).order('measured_at', {ascending: false}).limit(8);
    setRecent((data as Saved[]) ?? []);
  }, [uid]);
  useEffect(() => {
    loadRecent();
    supabase.from('profiles').select('glucose_unit').eq('id', uid).maybeSingle().then(({data}) => {
      const u = (data?.glucose_unit as Unit) ?? 'mmol/L';
      setUnit(u); setDrafts(d => d.map(x => (x.value == null ? {...x, unit: u} : x)));
    });
  }, [uid, loadRecent]);

  const chooseUnit = async (u: Unit) => {
    setUnit(u);
    setDrafts(d => d.map(x => (x.value == null ? {...x, unit: u} : x)));
    await supabase.from('profiles').update({glucose_unit: u}).eq('id', uid);
  };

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
    setDrafts(r.readings.map(x => {
      const when = x.date && x.time ? `${x.date}T${x.time}` : x.time ? `${toLocal(new Date()).slice(0, 10)}T${x.time}` : toLocal(new Date());
      return {include: !x.is_control_solution, value: x.glucose_value, unit: x.unit === 'unknown' ? unit : x.unit, hiLo: x.hi_lo, ketone: x.ketone_mmol,
        when: (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when) ? when : toLocal(new Date())) as ISODateTimeString,
        marker: x.meal_marker, control: x.is_control_solution, rangeIndicator: x.range_indicator, tags: x.tags,
        screenTime: [x.date, x.time].filter(Boolean).join(' '), fromPhoto: x.photo};
    }));
    const parts = [`Found ${r.readings.length} reading${r.readings.length === 1 ? '' : 's'}`];
    if (r.averages.length) parts.push(`${r.averages.length} average${r.averages.length === 1 ? '' : 's'}`);
    let text = `${parts.join(' and ')}. Check each one, then save.`;
    if (r.insulin_shown) text += ' The meter also shows insulin doses; the app doesn\'t record those.';
    if (r.warnings.length) text += ` The meter shows: ${r.warnings.join(', ')}.`;
    return {status: r.confidence === 'low' ? 'warning' : 'info', text};
  });

  const update = (i: number, patch: Partial<Draft>) => setDrafts(d => d.map((x, j) => (j === i ? {...x, ...patch} : x)));

  const reset = () => {
    photos.forEach(p => URL.revokeObjectURL(p.url));
    setPhotos([]); setPaths([]); setRead(null); setNote(''); setBatch(crypto.randomUUID()); setDrafts([blank(unit)]);
  };

  const save = () => run('save', async () => {
    const chosen = drafts.filter(d => d.include);
    if (!chosen.length) return {status: 'error', text: 'Tick at least one reading to save.'};
    for (const d of chosen) {
      if (d.value == null && d.hiLo === 'none' && d.ketone == null) return {status: 'error', text: 'Each reading needs a glucose number, HI or LO, or a ketone number.'};
      if (d.value != null) { const m = toMmol(d.value, d.unit); if (!(m > 0 && m < 40)) return {status: 'error', text: `${d.value} ${d.unit} doesn't look right. Check the unit.`}; }
    }
    const up = photos.length ? await uploadAll() : [];
    const n = await saveMeterReadings(uid, chosen.map(d => ({...d, when: fromLocal(d.when)})), {photoPaths: up, note, read, meter: read?.meter});
    if (read?.averages.length) await saveMeterAverages(uid, read, up);
    track('fingerprick_saved', {count: n, with_photo: up.length > 0, edited: !!read});
    reset(); loadRecent(); onSaved?.();
    return {status: 'success', text: `Saved ${n} reading${n === 1 ? '' : 's'}${up.length ? ` with ${up.length} photo${up.length === 1 ? '' : 's'}` : ''}.`};
  });

  const show = (mmol: number | null) => (mmol == null ? '' : `${unit === 'mg/dL' ? Math.round(fromMmol(mmol, 'mg/dL')) : Number(mmol).toFixed(1)} ${unit}`);

  return (
    <VStack gap={4}>
      <Heading level={2}>Finger-prick reading</Heading>
      {notice && <Banner status={notice.status} title={notice.text} />}
      <SegmentedControl label="Unit" value={unit} onChange={v => chooseUnit(v as Unit)} size="sm">
        <SegmentedControlItem value="mmol/L" label="mmol/L" />
        <SegmentedControlItem value="mg/dL" label="mg/dL" />
      </SegmentedControl>

      <VStack gap={2}>
        <Text color="secondary">Photograph the meter screen: a result, or a memory screen with several readings. Add up to {MAX_PHOTOS} photos and the app reads them all.</Text>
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
            <DateTimeInput label="Taken at" value={d.when} onChange={v => v && update(i, {when: v})} />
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
          isLoading={busy === 'save'} clickAction={save} />
        <Button variant="ghost" label="Add another reading" clickAction={() => setDrafts(d => [...d, blank(unit)])} />
        {(photos.length > 0 || drafts.length > 1 || read) && <Button variant="ghost" label="Start again" clickAction={reset} />}
      </HStack>

      {recent.length > 0 && (
        <VStack gap={2}>
          <Text weight="semibold">Recent readings</Text>
          <List edge="outset">
            {recent.map(r => (
              <ListItem key={r.id}
                label={new Date(r.measured_at).toLocaleString('en-AU', {weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'})}
                description={[MARKERS.find(m => m.value === r.meal_marker)?.label, r.ketone_mmol != null && `ketones ${r.ketone_mmol} mmol/L`,
                  r.is_control_solution && 'control solution', r.photo_paths.length && `${r.photo_paths.length} photo${r.photo_paths.length === 1 ? '' : 's'}`]
                  .filter(Boolean).join(', ') || undefined}
                endContent={<Text hasTabularNumbers>{r.out_of_range ?? show(r.glucose_mmol)}</Text>} />
            ))}
          </List>
        </VStack>
      )}
    </VStack>
  );
}
