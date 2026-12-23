import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {Divider} from '@astryxdesign/core/Divider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {DateTimeInput, type ISODateTimeString} from '@astryxdesign/core/DateTimeInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Thumbnail} from '@astryxdesign/core/Thumbnail';
import {List, ListItem} from '@astryxdesign/core/List';
import {supabase} from '../lib/supabase';
import {capturePhoto, uploadPhoto, type Photo} from '../lib/photos';
import {analyseMeal, guessMealType, saveFingerPrick, saveMeal, scaleTotals, type EditItem, type Estimate, type MealType} from '../lib/meals';
import {track} from '../lib/analytics';

type Note = {status: 'error' | 'success' | 'info' | 'warning'; text: string};
type Slot = 'top' | 'side';
type SavedMeal = {id: string; eaten_at: string; meal_type: string | null; items: {name: string}[]; carbs_g: number | null; notes: string | null};

const MEAL_TYPES: {value: MealType; label: string}[] = [
  {value: 'breakfast', label: 'Breakfast'}, {value: 'lunch', label: 'Lunch'}, {value: 'dinner', label: 'Dinner'}, {value: 'snack', label: 'Snack'},
];

export function Log({uid, onSaved}: {uid: string; onSaved?: () => void}) {
  const [mealId, setMealId] = useState(() => crypto.randomUUID());
  const [photos, setPhotos] = useState<Partial<Record<Slot, Photo>>>({});
  const [eatenAt, setEatenAt] = useState(() => toLocalInput(new Date()));
  const [mealType, setMealType] = useState<MealType>(() => guessMealType(new Date()));
  const [note, setNote] = useState('');
  const [estimate, setEstimate] = useState<{estimate: Estimate; prompt_version: string; model: string} | null>(null);
  const [paths, setPaths] = useState<string[]>([]);
  const [items, setItems] = useState<EditItem[]>([]);
  const [carbs, setCarbs] = useState<number | null>(null);
  const [carbsTouched, setCarbsTouched] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Note | null>(null);
  const [mmol, setMmol] = useState<number | null>(null);
  const [prickAt, setPrickAt] = useState(() => toLocalInput(new Date()));
  const [today, setToday] = useState<SavedMeal[]>([]);

  const loadToday = useCallback(async () => {
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const {data} = await supabase.from('meals').select('id, eaten_at, meal_type, items, carbs_g, notes')
      .eq('user_id', uid).gte('eaten_at', midnight.toISOString()).order('eaten_at');
    setToday((data as SavedMeal[]) ?? []);
  }, [uid]);
  useEffect(() => { loadToday(); }, [loadToday]);

  const run = async (key: string, fn: () => Promise<Note | void>) => {
    setBusy(key); setNotice(null);
    try { const n = await fn(); if (n) setNotice(n); }
    catch (e) { setNotice({status: 'error', text: e instanceof Error ? e.message : String(e)}); }
    setBusy(null);
  };

  const take = (slot: Slot, source: 'camera' | 'gallery') => run(`photo-${slot}`, async () => {
    const p = await capturePhoto(source);
    if (p) { setPhotos(prev => ({...prev, [slot]: p})); track('meal_photo_taken', {source}); }
  });

  const reset = () => {
    Object.values(photos).forEach(p => p && URL.revokeObjectURL(p.url));
    setMealId(crypto.randomUUID()); setPhotos({}); setNote(''); setEstimate(null); setPaths([]); setItems([]);
    setCarbs(null); setCarbsTouched(false); const now = new Date(); setEatenAt(toLocalInput(now)); setMealType(guessMealType(now));
  };

  const estimateMeal = () => run('estimate', async () => {
    if (!photos.top) return {status: 'error', text: 'Take the photo from above first.'};
    const uploaded = [await uploadPhoto(uid, mealId, 'top', photos.top.blob)];
    if (photos.side) uploaded.push(await uploadPhoto(uid, mealId, 'side', photos.side.blob));
    setPaths(uploaded);
    const r = await analyseMeal(uploaded, note).catch(e => { track('meal_estimated', {ok: false}); throw e; });
    track('meal_estimated', {ok: true, count: uploaded.length});
    setEstimate(r);
    setItems(r.estimate.items.map(i => ({name: i.name, grams: Math.round(i.grams)})));
    setCarbs(Math.round(r.estimate.carbs_g)); setCarbsTouched(false);
  });

  const typeByHand = () => { setEstimate(null); setItems([{name: '', grams: null}]); setCarbs(null); setCarbsTouched(true); };

  const applyItems = (next: EditItem[]) => {
    setItems(next);
    if (estimate && !carbsTouched) setCarbs(scaleTotals(estimate.estimate, next).carbs_g);
  };
  const updateItem = (i: number, patch: Partial<EditItem>) => applyItems(items.map((it, j) => (j === i ? {...it, ...patch} : it)));
  const removeItem = (i: number) => applyItems(items.filter((_, j) => j !== i));

  const save = () => run('save', async () => {
    const named = items.filter(i => i.name.trim());
    if (!named.length) return {status: 'error', text: 'Add at least one food.'};
    // Photos are uploaded when estimating; a meal typed in by hand still keeps any photo taken.
    const photoPaths = paths.length ? paths : photos.top ? [await uploadPhoto(uid, mealId, 'top', photos.top.blob)] : [];
    await saveMeal({id: mealId, uid, eatenAt: fromLocalInput(eatenAt), mealType, photoPaths, note, items: named, carbs_g: carbs,
      estimate: estimate?.estimate ?? null, promptVersion: estimate?.prompt_version ?? null, model: estimate?.model ?? null});
    track('meal_saved', {with_photo: photoPaths.length > 0, edited: !!estimate && (carbsTouched || named.length !== estimate.estimate.items.length)});
    reset(); loadToday(); onSaved?.();
    return {status: 'success', text: 'Meal saved. It shows on your glucose curve on Today.'};
  });

  const savePrick = () => run('prick', async () => {
    if (mmol == null || mmol <= 0 || mmol >= 40) return {status: 'error', text: 'Enter the reading in mmol/L, for example 6.4.'};
    await saveFingerPrick(uid, mmol, fromLocalInput(prickAt));
    track('fingerprick_saved');
    setMmol(null); setPrickAt(toLocalInput(new Date())); onSaved?.();
    return {status: 'success', text: `Saved ${mmol.toFixed(1)} mmol/L.`};
  });

  const reviewing = estimate !== null || items.length > 0;
  const ref = estimate?.estimate.reference;

  return (
    <VStack gap={6}>
      <Heading level={1}>Log</Heading>
      {notice && <Banner status={notice.status} title={notice.text} />}

      <VStack gap={4}>
        <Heading level={2}>Meal</Heading>
        {!reviewing ? (
          <>
            <Text color="secondary">Put a coin, a card face down or a can next to the plate. It helps the estimate judge the size.</Text>
            {(['top', 'side'] as Slot[]).map(slot => (
              <VStack key={slot} gap={2}>
                <Text weight="semibold">{slot === 'top' ? 'From above' : 'At an angle (optional)'}</Text>
                {photos[slot] && (
                  <Thumbnail src={photos[slot]!.url} alt={slot === 'top' ? 'Meal from above' : 'Meal at an angle'}
                    onRemove={() => setPhotos(prev => ({...prev, [slot]: undefined}))} showRemoveOn="always" />
                )}
                <HStack gap={2}>
                  <Button variant={slot === 'top' && !photos.top ? 'primary' : 'secondary'} label={photos[slot] ? 'Retake' : 'Take photo'}
                    isLoading={busy === `photo-${slot}`} clickAction={() => take(slot, 'camera')} />
                  <Button variant="ghost" label="From gallery" clickAction={() => take(slot, 'gallery')} />
                </HStack>
              </VStack>
            ))}
            <TextInput label="Note (optional)" value={note} onChange={setNote} placeholder="For example: Mum's dhal, extra rice" />
            <HStack gap={2}>
              <Button variant="primary" label="Estimate meal" isDisabled={!photos.top} isLoading={busy === 'estimate'} clickAction={estimateMeal} />
              <Button variant="ghost" label="Type it in instead" clickAction={typeByHand} />
            </HStack>
          </>
        ) : (
          <>
            {estimate && (
              <Card>
                <VStack gap={1}>
                  <Text weight="semibold">Estimate, {estimate.estimate.confidence} confidence</Text>
                  <Text color="secondary">
                    {ref?.found ? `Measured against: ${ref.object} (${ref.size_mm} mm${ref.size_source === 'guess' ? ', size guessed' : ''}).`
                      : 'No size reference found, so the amounts are rougher.'} Check the grams; change anything that looks wrong.
                  </Text>
                </VStack>
              </Card>
            )}
            {items.map((it, i) => (
              <VStack key={i} gap={1}>
                <TextInput label={`Food ${i + 1}`} value={it.name} onChange={v => updateItem(i, {name: v})} placeholder="Food" />
                <HStack gap={2}>
                  <NumberInput label="Grams" value={it.grams} onChange={v => updateItem(i, {grams: v})} min={0} step={10} units="g" />
                  {estimate?.estimate.items[i] && (
                    <Text color="secondary" size="sm">AI range {Math.round(estimate.estimate.items[i].grams_low)}–{Math.round(estimate.estimate.items[i].grams_high)} g</Text>
                  )}
                </HStack>
                <HStack><Button variant="ghost" size="sm" label="Remove" clickAction={() => removeItem(i)} /></HStack>
              </VStack>
            ))}
            <HStack><Button label="Add a food" clickAction={() => setItems(prev => [...prev, {name: '', grams: null}])} /></HStack>
            <NumberInput label="Carbs for the whole meal" value={carbs} units="g" min={0} step={5}
              description={estimate ? 'From the estimate, adjusted when you change grams. Type over it if you know better.' : 'Optional. Leave empty if you are not sure.'}
              onChange={v => { setCarbs(v); setCarbsTouched(true); }} />
            <DateTimeInput label="Eaten at" value={eatenAt} onChange={v => v && setEatenAt(v)} />
            <SegmentedControl label="Meal" value={mealType} onChange={v => setMealType(v as MealType)} layout="fill" size="sm">
              {MEAL_TYPES.map(t => <SegmentedControlItem key={t.value} value={t.value} label={t.label} />)}
            </SegmentedControl>
            <HStack gap={2}>
              <Button variant="primary" label="Save meal" isLoading={busy === 'save'} clickAction={save} />
              <Button variant="ghost" label="Start again" clickAction={reset} />
            </HStack>
          </>
        )}
      </VStack>

      <Divider />

      <VStack gap={3}>
        <Heading level={2}>Finger-prick reading</Heading>
        <NumberInput label="Reading" value={mmol} onChange={setMmol} min={1} max={33} step={0.1} units="mmol/L" />
        <DateTimeInput label="Taken at" value={prickAt} onChange={v => v && setPrickAt(v)} />
        <HStack><Button label="Save reading" isLoading={busy === 'prick'} clickAction={savePrick} /></HStack>
      </VStack>

      {today.length > 0 && (
        <>
          <Divider />
          <VStack gap={2}>
            <Heading level={2}>Today's meals</Heading>
            <List edge="outset">
              {today.map(m => (
                <ListItem key={m.id} label={`${time(m.eaten_at)} ${m.meal_type ? cap(m.meal_type) : 'Meal'}`}
                  description={(m.items ?? []).map(i => i.name).join(', ') || m.notes || ''}
                  endContent={<Text hasTabularNumbers>{m.carbs_g != null ? `${Math.round(m.carbs_g)} g carbs` : ''}</Text>} />
              ))}
            </List>
          </VStack>
        </>
      )}

      <Text color="secondary" size="sm">Meal estimates are approximate and for your own understanding. They are not advice about medicine or insulin.</Text>
    </VStack>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
function toLocalInput(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` as ISODateTimeString; }
function fromLocalInput(s: string) {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date();
}
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-AU', {hour: 'numeric', minute: '2-digit'});
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
