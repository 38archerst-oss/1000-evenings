/**
 * Add a blood test report: photograph its pages (the AI reads every result with its unit and the lab's range, and the
 * person checks them) or type results in. Saved reports can be deleted. Only results are read, never personal details.
 */
import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {TextInput} from '@astryxdesign/core/TextInput';
import {DateInput} from '@astryxdesign/core/DateInput';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {Thumbnail} from '@astryxdesign/core/Thumbnail';
import {List, ListItem} from '@astryxdesign/core/List';
import {capturePhoto, type Photo} from '../lib/photos';
import {loadLabs, readReport, saveLabReport, uploadReportPhoto, TEST_NAMES, type LabDraft, type LabReportRow, type LabsRead} from '../lib/health';
import {supabase} from '../lib/supabase';
import {track} from '../lib/analytics';
import {TapCue} from './TapCue';

type Note = {status: 'error' | 'success' | 'info' | 'warning'; text: string};
const MAX_PHOTOS = 8;
const today = () => new Date().toLocaleDateString('en-CA') as ISODateString;
const blankRow = (): LabDraft => ({name: '', test_key: 'other', value: null, value_text: '', unit: '', ref_low: null, ref_high: null, ref_text: '', flag: 'none'});

/** "3.0-5.5", "<5.5", "> 1.0" → numbers, so a range typed or corrected by hand still lines up on Insights. */
function parseRange(text: string): {ref_low: number | null; ref_high: number | null} {
  const t = text.replace(/\s/g, '').replace('–', '-');
  let m = t.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);
  if (m) return {ref_low: Number(m[1]), ref_high: Number(m[2])};
  if ((m = t.match(/^<=?(\d+(?:\.\d+)?)$/))) return {ref_low: null, ref_high: Number(m[1])};
  if ((m = t.match(/^>=?(\d+(?:\.\d+)?)$/))) return {ref_low: Number(m[1]), ref_high: null};
  return {ref_low: null, ref_high: null};
}

export function LabLog({uid, onSaved}: {uid: string; onSaved?: () => void}) {
  const [notice, setNotice] = useState<Note | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [paths, setPaths] = useState<string[]>([]);
  const [batch, setBatch] = useState(() => crypto.randomUUID());
  const [read, setRead] = useState<LabsRead | null>(null);
  const [date, setDate] = useState<ISODateString>(today);
  const [lab, setLab] = useState('');
  const [rows, setRows] = useState<LabDraft[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [reports, setReports] = useState<(LabReportRow & {count: number})[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const loadSaved = useCallback(async () => {
    const {reports, results} = await loadLabs(uid);
    setReports(reports.slice(0, 10).map(r => ({...r, count: results.filter(x => x.report_id === r.id).length})));
  }, [uid]);
  useEffect(() => { loadSaved(); }, [loadSaved]);

  const run = async (key: string, fn: () => Promise<Note | void>) => {
    setBusy(key); setNotice(null);
    try { const n = await fn(); if (n) setNotice(n); } catch (e) { setNotice({status: 'error', text: e instanceof Error ? e.message : String(e)}); }
    setBusy(null);
  };
  const update = (i: number, patch: Partial<LabDraft>) => setRows(rs => rs.map((r, j) => (j === i ? {...r, ...patch} : r)));
  const uploadAll = async () => {
    if (paths.length === photos.length) return paths;
    const up: string[] = [];
    for (const [i, p] of photos.entries()) up.push(await uploadReportPhoto(uid, batch, i + 1, p.blob));
    setPaths(up);
    return up;
  };

  const readPhotos = () => run('read', async () => {
    const r = await readReport('labs', await uploadAll());
    setRead(r);
    if (/^\d{4}-\d{2}-\d{2}$/.test(r.collected_on)) setDate(r.collected_on as ISODateString);
    setLab(r.lab);
    setRows(r.results.map(x => ({name: x.name, test_key: x.test_key, value: x.value, value_text: x.value_text, unit: x.unit,
      ref_low: x.ref_low, ref_high: x.ref_high, ref_text: x.ref_text, flag: x.flag})));
    track('report_read', {source: 'labs', ok: true, count: r.results.length});
    if (!r.results.length) return {status: 'warning', text: 'No results could be found on these photos. Try clearer photos, or add results by hand.'};
    return {status: r.confidence === 'low' || !r.collected_on ? 'warning' : 'info',
      text: `Found ${r.results.length} results${r.collected_on ? '' : ', but no collection date: set it below'}. Check each against the report, then save.${r.notes ? ` ${r.notes}` : ''}`};
  });

  const reset = () => {
    photos.forEach(p => URL.revokeObjectURL(p.url));
    setPhotos([]); setPaths([]); setRead(null); setRows([]); setLab(''); setDate(today()); setBatch(crypto.randomUUID());
  };

  const save = () => run('save', async () => {
    const good = rows.filter(r => r.name.trim() && (r.value != null || r.value_text.trim()));
    if (!good.length) return {status: 'error', text: 'Add at least one result with a name and a value.'};
    if (date > today()) return {status: 'error', text: 'The collection date is in the future.'};
    const up = photos.length ? await uploadAll() : [];
    const n = await saveLabReport(uid, {collected_on: date, lab, results: good, photoPaths: up, read});
    track('labs_saved', {count: n, with_photo: up.length > 0});
    reset(); loadSaved(); onSaved?.();
    return {status: 'success', text: `Saved ${n} result${n === 1 ? '' : 's'}. They show on Insights under Blood tests.`};
  });

  const remove = (id: string) => run('delete', async () => {
    const {error} = await supabase.from('lab_reports').delete().eq('id', id);
    if (error) throw new Error(`It could not be deleted: ${error.message}`);
    setConfirmDelete(null); loadSaved(); onSaved?.();
    return {status: 'success', text: 'Report deleted.'};
  });

  return (
    <VStack gap={4}>
      {notice && <Banner status={notice.status} title={notice.text} />}
      <VStack gap={2}>
        <Text color="secondary" size="sm">Photograph each page of your blood test results, or add results by hand.</Text>
        {photos.length > 0 && (
          <HStack gap={2} wrap="wrap">
            {photos.map((p, i) => <Thumbnail key={p.url} src={p.url} alt={`Report page ${i + 1}`} showRemoveOn="always"
              onRemove={() => { URL.revokeObjectURL(p.url); setPhotos(prev => prev.filter((_, j) => j !== i)); setPaths([]); }} />)}
          </HStack>
        )}
        <HStack gap={2} wrap="wrap">
          <Button label={photos.length ? 'Add another page' : 'Photograph the results'} isDisabled={photos.length >= MAX_PHOTOS} isLoading={busy === 'photo'}
            clickAction={() => run('photo', async () => { const p = await capturePhoto('camera'); if (p) { setPhotos(x => [...x, p]); setPaths([]); } })} />
          <Button variant="ghost" label="From gallery" isDisabled={photos.length >= MAX_PHOTOS}
            clickAction={() => run('photo', async () => { const p = await capturePhoto('gallery'); if (p) { setPhotos(x => [...x, p]); setPaths([]); } })} />
        </HStack>
        {photos.length > 0 && <HStack><Button variant="primary" label="Read the results" isLoading={busy === 'read'} clickAction={readPhotos} /></HStack>}
        <Text type="supporting">Only the results are read. Your name, date of birth, Medicare number and doctor's details are ignored.</Text>
      </VStack>

      <DateInput label="Collected on" value={date} max={today()} onChange={v => v && setDate(v)} />
      <TextInput label="Lab" value={lab} onChange={setLab} isOptional />

      {rows.map((r, i) => (
        <Card key={i} padding={3}>
          <VStack gap={2}>
            <HStack justify="between" vAlign="center">
              <Text weight="semibold">{r.test_key !== 'other' && TEST_NAMES[r.test_key] ? TEST_NAMES[r.test_key] : r.name || `Result ${i + 1}`}
                {r.flag !== 'none' && <Text type="supporting"> · marked {r.flag.startsWith('H') ? 'high' : 'low'} by the lab</Text>}</Text>
              <Button variant="ghost" size="sm" label="Remove" clickAction={() => setRows(rs => rs.filter((_, j) => j !== i))} />
            </HStack>
            <TextInput label="Name on the report" value={r.name} onChange={v => update(i, {name: v})} />
            <Grid columns={2} gap={2}>
              {r.value == null && r.value_text
                ? <TextInput label="Result" value={r.value_text} onChange={v => update(i, {value_text: v})} />
                : <NumberInput label="Result" value={r.value} step={null} onChange={v => update(i, {value: v, value_text: ''})} />}
              <TextInput label="Unit" value={r.unit} onChange={v => update(i, {unit: v})} />
            </Grid>
            <TextInput label="Lab's range" value={r.ref_text} placeholder="For example 3.0-5.5 or <5.5" isOptional
              onChange={v => update(i, {ref_text: v, ...parseRange(v)})} />
          </VStack>
        </Card>
      ))}

      <HStack gap={2} wrap="wrap">
        <Button variant="ghost" label="Add a result by hand" clickAction={() => setRows(rs => [...rs, blankRow()])} />
        {(rows.length > 0 || photos.length > 0) && <Button variant="primary" label={rows.length ? `Save ${rows.length} result${rows.length === 1 ? '' : 's'}` : 'Save'} isLoading={busy === 'save'} clickAction={save} />}
        {(photos.length > 0 || read) && <Button variant="ghost" label="Start again" clickAction={reset} />}
      </HStack>

      {reports.length > 0 && (
        <VStack gap={2}>
          <Text weight="semibold">Saved reports</Text>
          <List edge="outset">
            {reports.map(r => (
              <ListItem key={r.id} isSelected={confirmDelete === r.id} onClick={() => setConfirmDelete(confirmDelete === r.id ? null : r.id)}
                label={new Date(`${r.collected_on}T12:00:00`).toLocaleDateString('en-AU', {day: 'numeric', month: 'short', year: 'numeric'})}
                description={[r.lab, `${r.count} result${r.count === 1 ? '' : 's'}`, r.photo_paths.length && `${r.photo_paths.length} page${r.photo_paths.length === 1 ? '' : 's'}`].filter(Boolean).join(', ')}
                endContent={<TapCue kind="expands" isOpen={confirmDelete === r.id} />} />
            ))}
          </List>
          {confirmDelete && (
            <HStack gap={2}>
              <Button variant="destructive" size="sm" label="Delete report for good" isLoading={busy === 'delete'} clickAction={() => remove(confirmDelete)} />
              <Button variant="ghost" size="sm" label="Cancel" clickAction={() => setConfirmDelete(null)} />
            </HStack>
          )}
          <Text type="supporting">Tap a report to delete it. To fix a result, delete the report and add it again.</Text>
        </VStack>
      )}
    </VStack>
  );
}
