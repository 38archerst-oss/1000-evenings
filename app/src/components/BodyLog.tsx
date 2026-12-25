/**
 * Add a body measurement: photograph a DEXA scan report (the AI reads it, the person checks every number) or type
 * the numbers in. Weight from a smart scale arrives through Health Connect by itself. Saved scans can be deleted.
 */
import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Grid} from '@astryxdesign/core/Grid';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {TextInput} from '@astryxdesign/core/TextInput';
import {DateInput} from '@astryxdesign/core/DateInput';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {Thumbnail} from '@astryxdesign/core/Thumbnail';
import {List, ListItem} from '@astryxdesign/core/List';
import {capturePhoto, type Photo} from '../lib/photos';
import {loadBody, readReport, saveBody, uploadReportPhoto, type BodyDraft, type BodyRead, type BodyRow} from '../lib/health';
import {supabase} from '../lib/supabase';
import {track} from '../lib/analytics';
import {TapCue} from './TapCue';

type Note = {status: 'error' | 'success' | 'info' | 'warning'; text: string};
const MAX_PHOTOS = 6;
const today = () => new Date().toLocaleDateString('en-CA') as ISODateString;
const empty = (): BodyDraft => ({date: today(), weight_kg: null, body_fat_pct: null, fat_mass_kg: null, lean_mass_kg: null,
  visceral_fat_g: null, visceral_fat_area_cm2: null, regions: {}, bone: {}, provider: ''});
const SOURCE: Record<BodyRow['source'], string> = {dexa: 'DEXA scan', health_connect: 'Scale (Health Connect)', manual: 'Typed in'};

export function BodyLog({uid, onSaved}: {uid: string; onSaved?: () => void}) {
  const [notice, setNotice] = useState<Note | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [paths, setPaths] = useState<string[]>([]);
  const [batch, setBatch] = useState(() => crypto.randomUUID());
  const [read, setRead] = useState<BodyRead | null>(null);
  const [d, setD] = useState<BodyDraft>(empty);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [saved, setSaved] = useState<BodyRow[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const loadSaved = useCallback(async () => setSaved((await loadBody(uid)).filter(r => r.source !== 'health_connect').slice(0, 10)), [uid]);
  useEffect(() => { loadSaved(); }, [loadSaved]);

  const run = async (key: string, fn: () => Promise<Note | void>) => {
    setBusy(key); setNotice(null);
    try { const n = await fn(); if (n) setNotice(n); } catch (e) { setNotice({status: 'error', text: e instanceof Error ? e.message : String(e)}); }
    setBusy(null);
  };
  const set = (patch: Partial<BodyDraft>) => setD(prev => ({...prev, ...patch}));
  const uploadAll = async () => {
    if (paths.length === photos.length) return paths;
    const up: string[] = [];
    for (const [i, p] of photos.entries()) up.push(await uploadReportPhoto(uid, batch, i + 1, p.blob));
    setPaths(up);
    return up;
  };

  const readPhotos = () => run('read', async () => {
    const r = await readReport('body', await uploadAll());
    setRead(r);
    set({date: (/^\d{4}-\d{2}-\d{2}$/.test(r.scan_date) ? r.scan_date : d.date) as ISODateString, weight_kg: r.weight_kg, body_fat_pct: r.body_fat_pct,
      fat_mass_kg: r.fat_mass_kg, lean_mass_kg: r.lean_mass_kg, visceral_fat_g: r.visceral_fat_g, visceral_fat_area_cm2: r.visceral_fat_area_cm2,
      regions: r.regions, bone: r.bone, provider: r.provider});
    track('report_read', {source: 'body', ok: true});
    const text = `Read the scan${r.scan_date ? '' : ', but no scan date was found: set it below'}. Check each number against the report, then save.${r.notes ? ` ${r.notes}` : ''}`;
    return {status: r.confidence === 'low' || !r.scan_date ? 'warning' : 'info', text};
  });

  const reset = () => {
    photos.forEach(p => URL.revokeObjectURL(p.url));
    setPhotos([]); setPaths([]); setRead(null); setD(empty()); setMore(false); setBatch(crypto.randomUUID());
  };

  const save = () => run('save', async () => {
    if ([d.weight_kg, d.body_fat_pct, d.fat_mass_kg, d.lean_mass_kg, d.visceral_fat_g].every(v => v == null)) return {status: 'error', text: 'Enter at least weight or body fat.'};
    if (d.date > today()) return {status: 'error', text: 'The scan date is in the future.'};
    const up = photos.length ? await uploadAll() : [];
    await saveBody(uid, d, {source: up.length ? 'dexa' : 'manual', photoPaths: up, read});
    track('body_saved', {source: up.length ? 'dexa' : 'manual', with_photo: up.length > 0});
    reset(); loadSaved(); onSaved?.();
    return {status: 'success', text: 'Saved. It shows on Insights under Body.'};
  });

  const remove = (id: string) => run('delete', async () => {
    const {error} = await supabase.from('body_measurements').delete().eq('id', id);
    if (error) throw new Error(`It could not be deleted: ${error.message}`);
    setConfirmDelete(null); loadSaved(); onSaved?.();
    return {status: 'success', text: 'Deleted.'};
  });

  const regions = d.regions, bone = d.bone;
  return (
    <VStack gap={4}>
      {notice && <Banner status={notice.status} title={notice.text} />}
      <VStack gap={2}>
        <Text color="secondary" size="sm">Photograph each page of your DEXA report, or type the numbers in. Smart-scale weight comes in from Health Connect by itself.</Text>
        {photos.length > 0 && (
          <HStack gap={2} wrap="wrap">
            {photos.map((p, i) => <Thumbnail key={p.url} src={p.url} alt={`Report page ${i + 1}`} showRemoveOn="always"
              onRemove={() => { URL.revokeObjectURL(p.url); setPhotos(prev => prev.filter((_, j) => j !== i)); setPaths([]); }} />)}
          </HStack>
        )}
        <HStack gap={2} wrap="wrap">
          <Button label={photos.length ? 'Add another page' : 'Photograph the report'} isDisabled={photos.length >= MAX_PHOTOS} isLoading={busy === 'photo'}
            clickAction={() => run('photo', async () => { const p = await capturePhoto('camera'); if (p) { setPhotos(x => [...x, p]); setPaths([]); } })} />
          <Button variant="ghost" label="From gallery" isDisabled={photos.length >= MAX_PHOTOS}
            clickAction={() => run('photo', async () => { const p = await capturePhoto('gallery'); if (p) { setPhotos(x => [...x, p]); setPaths([]); } })} />
        </HStack>
        {photos.length > 0 && <HStack><Button variant="primary" label="Read the report" isLoading={busy === 'read'} clickAction={readPhotos} /></HStack>}
        <Text type="supporting">Only the measurements are read. Your name, date of birth and other details on the report are ignored.</Text>
      </VStack>

      <DateInput label="Scan or weigh-in date" value={d.date as ISODateString} max={today()} onChange={v => v && set({date: v})} />
      <Grid columns={2} gap={3}>
        <NumberInput label="Weight" units="kg" step={0.1} min={20} max={400} value={d.weight_kg} onChange={v => set({weight_kg: v})} />
        <NumberInput label="Body fat" units="%" step={0.1} min={1} max={75} value={d.body_fat_pct} onChange={v => set({body_fat_pct: v})} />
        <NumberInput label="Fat mass" units="kg" step={0.1} min={0} max={300} value={d.fat_mass_kg} onChange={v => set({fat_mass_kg: v})} isOptional />
        <NumberInput label="Lean mass" units="kg" step={0.1} min={0} max={300} value={d.lean_mass_kg} onChange={v => set({lean_mass_kg: v})} isOptional />
      </Grid>
      <NumberInput label="Visceral fat (VAT mass)" units="g" step={1} min={0} max={20000} value={d.visceral_fat_g} onChange={v => set({visceral_fat_g: v})} isOptional
        description="The fat around the organs. DEXA reports print it as VAT mass." />
      <HStack><Button variant="ghost" size="sm" label={more ? 'Fewer details' : 'More from the scan'} clickAction={() => setMore(!more)} /></HStack>
      {more && (
        <VStack gap={3}>
          <NumberInput label="Visceral fat area" units="cm²" step={1} min={0} max={1000} value={d.visceral_fat_area_cm2} onChange={v => set({visceral_fat_area_cm2: v})} isOptional />
          <Text weight="semibold">Fat % by region</Text>
          <Grid columns={2} gap={3}>
            {([['arms_fat_pct', 'Arms'], ['legs_fat_pct', 'Legs'], ['trunk_fat_pct', 'Trunk'], ['android_fat_pct', 'Android (belly)'], ['gynoid_fat_pct', 'Gynoid (hips)']] as const).map(([k, l]) => (
              <NumberInput key={k} label={l} units="%" step={0.1} min={0} max={80} value={regions[k] ?? null} onChange={v => set({regions: {...regions, [k]: v}})} isOptional />
            ))}
          </Grid>
          <Text weight="semibold">Bone, as printed</Text>
          <Grid columns={2} gap={3}>
            <NumberInput label="Total bone density" units="g/cm²" step={0.001} value={bone.total_bmd ?? null} onChange={v => set({bone: {...bone, total_bmd: v}})} isOptional />
            <NumberInput label="T-score" step={0.1} value={bone.t_score ?? null} onChange={v => set({bone: {...bone, t_score: v}})} isOptional />
          </Grid>
          <Text type="supporting">Kept for your records. The app and the coach don't interpret bone results: ask your doctor about those.</Text>
          <TextInput label="Clinic" value={d.provider} onChange={v => set({provider: v})} isOptional />
        </VStack>
      )}
      <HStack gap={2} wrap="wrap">
        <Button variant="primary" label="Save" isLoading={busy === 'save'} clickAction={save} />
        {(photos.length > 0 || read) && <Button variant="ghost" label="Start again" clickAction={reset} />}
      </HStack>

      {saved.length > 0 && (
        <VStack gap={2}>
          <Text weight="semibold">Saved scans and weigh-ins</Text>
          <List edge="outset">
            {saved.map(r => (
              <ListItem key={r.id} isSelected={confirmDelete === r.id} onClick={() => setConfirmDelete(confirmDelete === r.id ? null : r.id)}
                label={new Date(r.measured_at).toLocaleDateString('en-AU', {day: 'numeric', month: 'short', year: 'numeric'})}
                description={[SOURCE[r.source], r.body_fat_pct != null && `${r.body_fat_pct}% fat`, r.visceral_fat_g != null && `visceral ${Math.round(r.visceral_fat_g)} g`].filter(Boolean).join(', ')}
                endContent={<TapCue kind="expands" isOpen={confirmDelete === r.id}><Text type="code">{r.weight_kg != null ? `${r.weight_kg} kg` : ''}</Text></TapCue>} />
            ))}
          </List>
          {confirmDelete && (
            <HStack gap={2}>
              <Button variant="destructive" size="sm" label="Delete for good" isLoading={busy === 'delete'} clickAction={() => remove(confirmDelete)} />
              <Button variant="ghost" size="sm" label="Cancel" clickAction={() => setConfirmDelete(null)} />
            </HStack>
          )}
          <Text type="supporting">Tap one to delete it.</Text>
        </VStack>
      )}
    </VStack>
  );
}
