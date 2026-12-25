import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {PageTitle} from '../components/PageTitle';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Icon} from '@astryxdesign/core/Icon';
import {ArrowPathIcon, CameraIcon, MicrophoneIcon, PencilSquareIcon, QrCodeIcon, TrashIcon} from '@heroicons/react/24/outline';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {DateTimeInput, type ISODateTimeString} from '@astryxdesign/core/DateTimeInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Thumbnail} from '@astryxdesign/core/Thumbnail';
import {List, ListItem} from '@astryxdesign/core/List';
import {MeterLog} from '../components/MeterLog';
import {Petal} from '../components/DayDial';
import {supabase} from '../lib/supabase';
import {capturePhoto, uploadPhoto, type Photo} from '../lib/photos';
import {analyseMeal, analyseMealText, guessMealType, saveMeal, scaleTotals, type EditItem, type Estimate, type MealType} from '../lib/meals';
import {groupMeals, mealHistory, recentMeals, steadiestMeals, type RepeatMeal} from '../lib/repeatMeals';
import {canScan, carbsFor, lookupBarcode, scanBarcode} from '../lib/barcode';
import {canSpeak, listen} from '../lib/speech';
import {useUnits} from '../lib/units';
import {track} from '../lib/analytics';
import {TapCue} from '../components/TapCue';

type Note = {status: 'error' | 'success' | 'info' | 'warning'; text: string};
type Slot = 'top' | 'side';
type SavedMeal = {id: string; eaten_at: string; meal_type: string | null; items: {name: string}[]; carbs_g: number | null; notes: string | null};

const MEAL_TYPES: {value: MealType; label: string}[] = [
  {value: 'breakfast', label: 'Breakfast'}, {value: 'lunch', label: 'Lunch'}, {value: 'dinner', label: 'Dinner'}, {value: 'snack', label: 'Snack'},
];

export function Log({uid, onSaved, openPanel = null, onPanelOpened}: {uid: string; onSaved?: () => void; openPanel?: 'meal' | 'reading' | null; onPanelOpened?: () => void}) {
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
  const [notice, setNotice] = useState<Note | null>(null); // shown inside the meal sheet
  const [pageNotice, setPageNotice] = useState<Note | null>(null); // shown on the page after a save
  const [sheet, setSheet] = useState<'meal' | 'reading' | null>(null);
  const [today, setToday] = useState<SavedMeal[]>([]);
  const [groups, setGroups] = useState<RepeatMeal[]>([]);
  const [baseCarbs, setBaseCarbs] = useState<number | null>(null); // carbs of the non-barcode foods when there's no AI estimate
  const [describe, setDescribe] = useState<string | null>(null); // "Say or type it" text, while open
  const [mic, setMic] = useState(false);
  const [barcodeEntry, setBarcodeEntry] = useState<string | null>(null); // typed barcode number, when the scanner isn't available
  const u = useUnits();
  const loadGroups = useCallback((fresh = false) => mealHistory(uid, fresh).then(d => setGroups(groupMeals(d.meals)), () => setGroups([])), [uid]);
  useEffect(() => { loadGroups(); canSpeak().then(setMic); }, [loadGroups]);

  const loadToday = useCallback(async () => {
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const {data} = await supabase.from('meals').select('id, eaten_at, meal_type, items, carbs_g, notes')
      .eq('user_id', uid).gte('eaten_at', midnight.toISOString()).order('eaten_at');
    setToday((data as SavedMeal[]) ?? []);
  }, [uid]);
  useEffect(() => { loadToday(); }, [loadToday]);
  // A tapped meal reminder, or a setup step, opens its panel.
  useEffect(() => { if (openPanel) { setPageNotice(null); setSheet(openPanel); onPanelOpened?.(); } }, [openPanel, onPanelOpened]);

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
    setCarbs(null); setCarbsTouched(false); setBaseCarbs(null); setDescribe(null); setBarcodeEntry(null); const now = new Date(); setEatenAt(toLocalInput(now)); setMealType(guessMealType(now));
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

  // Meal carbs: the AI's (or a repeated meal's) carbs for the ordinary foods, plus each barcode food's own carbs.
  const recompute = (next: EditItem[], est = estimate, base = baseCarbs) => {
    const barcodeCarbs = next.reduce((a, i) => a + (i.carbs_per_100g != null ? carbsFor(i.grams, i.carbs_per_100g) : 0), 0);
    const plain = est ? scaleTotals(est.estimate, next.filter(i => i.carbs_per_100g == null)).carbs_g : base;
    setCarbs(plain == null && !next.some(i => i.carbs_per_100g != null) ? null : (plain ?? 0) + barcodeCarbs);
  };
  const applyItems = (next: EditItem[]) => {
    setItems(next);
    if (!carbsTouched) recompute(next);
  };

  /** Fills the form from an earlier meal: same foods and grams, now, with no photo. */
  const repeat = (g: RepeatMeal, from: 'recent' | 'steadiest') => {
    reset();
    const next = g.items.map(i => ({name: i.name, grams: i.grams ?? null, carbs_per_100g: i.carbs_per_100g ?? null, barcode: i.barcode ?? null}));
    const barcodeCarbs = next.reduce((a, i) => a + (i.carbs_per_100g != null ? carbsFor(i.grams, i.carbs_per_100g) : 0), 0);
    const base = g.carbs != null ? Math.max(0, Math.round(g.carbs) - barcodeCarbs) : null;
    setItems(next); setBaseCarbs(base); setCarbs(g.carbs != null ? Math.round(g.carbs) : null); setCarbsTouched(false);
    if (g.mealType && ['breakfast', 'lunch', 'dinner', 'snack'].includes(g.mealType)) setMealType(g.mealType as MealType);
    track('meal_repeated', {source: from, count: next.length});
    setPageNotice(null); setSheet('meal');
    setNotice({status: 'info', text: 'Same foods and amounts as last time. Change anything that was different, then save.'});
  };

  const speak = () => run('speak', async () => {
    const said = await listen();
    if (!said) return {status: 'warning', text: 'Nothing was heard. Try again, or type it.'};
    setDescribe(prev => (prev ? `${prev.trim()} ${said}` : said));
    track('meal_spoken');
  });

  const readDescription = () => run('describe', async () => {
    const text = describe?.trim() ?? '';
    if (text.length < 3) return {status: 'error', text: 'Say or type what you ate first.'};
    const r = await analyseMealText(text).catch(e => { track('meal_estimated', {ok: false, source: 'words'}); throw e; });
    track('meal_estimated', {ok: true, source: 'words'});
    setEstimate(r); setNote(text.slice(0, 300)); setDescribe(null);
    const next = r.estimate.items.map(i => ({name: i.name, grams: Math.round(i.grams)}));
    setItems(next); setCarbsTouched(false); recompute(next, r);
  });

  /** Scans (phone) or looks up a typed barcode, and adds the product as a food with its own carbs. */
  const addBarcode = (typed?: string) => run('barcode', async () => {
    const code = typed ?? await scanBarcode();
    if (!code) return;
    const p = await lookupBarcode(code);
    track('barcode_scanned', {ok: !!p});
    if (!p) return {status: 'warning', text: `Barcode ${code} isn't in the food database yet. Add the food by name instead.`};
    const item: EditItem = {name: p.name, grams: p.servingGrams ?? 100, carbs_per_100g: p.carbsPer100g, barcode: p.barcode};
    const next = [...items.filter(i => i.name.trim() || i.grams != null), item];
    setItems(next); setBarcodeEntry(null);
    if (carbsTouched) setCarbs(c => (c ?? 0) + carbsFor(item.grams, item.carbs_per_100g));
    else recompute(next);
    return {status: 'success', text: `Added ${p.name}${p.carbsPer100g != null ? `, ${p.carbsPer100g} g carbs per 100 g` : ' (no carbs listed for it)'}. Check the grams.`};
  });
  const barcodeButton = (variant: 'secondary' | 'ghost') => (
    <Button variant={variant} label="Scan a barcode" icon={<Icon icon={QrCodeIcon} />} isLoading={busy === 'barcode'}
      clickAction={() => (canScan() ? addBarcode() : setBarcodeEntry(''))} />
  );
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
    reset(); loadToday(); loadGroups(true); onSaved?.();
    setSheet(null); setPageNotice({status: 'success', text: 'Meal saved. It shows on your dial on Today.'});
  });


  const reviewing = estimate !== null || items.length > 0;
  const ref = estimate?.estimate.reference;

  return (
    <VStack gap={6}>
      <PageTitle title="Log" />
      {pageNotice && <Banner status={pageNotice.status} title={pageNotice.text} />}

      <VStack gap={3}>
        <Button variant="primary" size="lg" width="100%" label="Log a meal" icon={<Icon icon={CameraIcon} />}
          clickAction={() => { setPageNotice(null); setSheet('meal'); }} />
        <Button size="lg" width="100%" label="Add a finger-prick reading" icon={<Icon icon={PencilSquareIcon} />}
          clickAction={() => { setPageNotice(null); setSheet('reading'); }} />
      </VStack>

      {steadiestMeals(groups).length > 0 && (
        <VStack gap={2}>
          <VStack gap={1}>
            <Heading level={2}>Your steadiest meals</Heading>
            <Text type="supporting">Meals that rose least for you, from your own readings. Tap one to log it again.</Text>
          </VStack>
          <List edge="outset">
            {steadiestMeals(groups).map(g => (
              <ListItem key={g.key} label={g.label} startContent={<Petal size={22} />} endContent={<TapCue />} onClick={() => repeat(g, 'steadiest')}
                description={`Usually rose ${u.d(g.medianRise!)} ${u.unit}, ${g.risenMeals} time${g.risenMeals === 1 ? '' : 's'} measured`} />
            ))}
          </List>
        </VStack>
      )}

      <VStack gap={2}>
        <Heading level={2}>Today</Heading>
        {today.length === 0 ? <Text color="secondary">Nothing logged yet today.</Text> : (
          <List edge="outset">
            {today.map(m => (
              <ListItem key={m.id} startContent={<Petal size={22} />} label={`${m.meal_type ? cap(m.meal_type) : 'Meal'}, ${time(m.eaten_at)}`}
                description={(m.items ?? []).map(i => i.name).join(', ') || m.notes || ''}
                endContent={<Text type="code" color="secondary">{m.carbs_g != null ? `${Math.round(m.carbs_g)} g carbs` : ''}</Text>} />
            ))}
          </List>
        )}
      </VStack>

      <Text color="secondary" size="sm">Meal estimates are approximate and for your own understanding. They are not advice about medicine or insulin.</Text>

      <BottomSheet isOpen={sheet === 'meal'} onOpenChange={o => !o && setSheet(null)} label="Log a meal" purpose="form" padding={4}>
        <VStack gap={4}>
          <SheetTitle title="Log a meal" onClose={() => setSheet(null)} />
          {notice && <Banner status={notice.status} title={notice.text} />}
          {!reviewing && describe !== null ? (
            <VStack gap={3}>
              <TextArea label="What did you eat?" value={describe} onChange={setDescribe} rows={3} maxLength={500}
                placeholder="For example: two roti, a bowl of dhal and some curd" />
              <Text type="supporting">{mic ? 'Tap Speak and say it, or type. Amounts help: "a cup of rice", "two roti".' : 'Type it, or tap the microphone on your keyboard to speak. Amounts help: "a cup of rice", "two roti".'}</Text>
              <HStack gap={2} wrap="wrap">
                {mic && <Button label="Speak" icon={<Icon icon={MicrophoneIcon} />} isLoading={busy === 'speak'} clickAction={speak} />}
                <Button variant="primary" label="Read it" isLoading={busy === 'describe'} isDisabled={(describe?.trim().length ?? 0) < 3} clickAction={readDescription} />
                <Button variant="ghost" label="Back" clickAction={() => setDescribe(null)} />
              </HStack>
            </VStack>
          ) : !reviewing ? (
            <>
              {recentMeals(groups).length > 0 && !photos.top && (
                <VStack gap={1}>
                  <Text weight="semibold">Log a meal again</Text>
                  <List edge="outset">
                    {recentMeals(groups, 4).map(g => (
                      <ListItem key={g.key} label={g.label} startContent={<Icon icon={ArrowPathIcon} color="secondary" />} endContent={<TapCue />} onClick={() => repeat(g, 'recent')}
                        description={[g.mealType ? cap(g.mealType) : null, `last ${ago(g.lastAt)}`, g.medianRise != null ? `usually rose ${u.d(g.medianRise)}` : null].filter(Boolean).join(', ')} />
                    ))}
                  </List>
                </VStack>
              )}
              {photos.top && <Thumbnail src={photos.top.url} alt="Meal from above" onRemove={() => setPhotos(prev => ({...prev, top: undefined}))} showRemoveOn="always" />}
              <HStack gap={2}>
                <Button variant={photos.top ? 'secondary' : 'primary'} size="lg" label={photos.top ? 'Retake' : 'Take a photo'}
                  isLoading={busy === 'photo-top'} clickAction={() => take('top', 'camera')} />
                <Button variant="ghost" size="lg" label="From gallery" clickAction={() => take('top', 'gallery')} />
              </HStack>
              <Text color="secondary" size="sm">Tip: a coin or card beside the plate helps judge the size.</Text>
              {photos.top && (
                <VStack gap={2}>
                  {photos.side && <Thumbnail src={photos.side.url} alt="Meal at an angle" onRemove={() => setPhotos(prev => ({...prev, side: undefined}))} showRemoveOn="always" />}
                  <HStack gap={2}>
                    <Button variant="ghost" label={photos.side ? 'Retake side photo' : 'Add a side photo (optional)'}
                      isLoading={busy === 'photo-side'} clickAction={() => take('side', 'camera')} />
                  </HStack>
                </VStack>
              )}
              <TextInput label="Note (optional)" value={note} onChange={setNote} placeholder="For example: Mum's dhal, extra rice" />
              <HStack gap={2} wrap="wrap">
                <Button variant="primary" label="Estimate" isDisabled={!photos.top} isLoading={busy === 'estimate'} clickAction={estimateMeal} />
              </HStack>
              {!photos.top && (
                <VStack gap={2}>
                  <Text weight="semibold">No photo?</Text>
                  <HStack gap={2} wrap="wrap">
                    <Button label="Say or type it" icon={<Icon icon={MicrophoneIcon} />} clickAction={() => setDescribe('')} />
                    {barcodeButton('secondary')}
                    <Button variant="ghost" label="Add foods one by one" clickAction={typeByHand} />
                  </HStack>
                </VStack>
              )}
              {barcodeEntry !== null && <BarcodeEntry value={barcodeEntry} onChange={setBarcodeEntry} busy={busy === 'barcode'} onLookUp={() => addBarcode(barcodeEntry)} />}
            </>
          ) : (
            <>
              {estimate && (
                <Card>
                  <VStack gap={1}>
                    <Text weight="semibold">Estimate, {estimate.estimate.confidence} confidence</Text>
                    <Text color="secondary" size="sm">
                      {ref?.found ? `Sized against ${ref.object} (${ref.size_mm} mm${ref.size_source === 'guess' ? ', guessed' : ''}).` : 'No size reference, so amounts are rougher.'} Check the grams.
                    </Text>
                  </VStack>
                </Card>
              )}
              {items.map((it, i) => (
                <VStack key={i} gap={1}>
                  <TextInput label={`Food ${i + 1}`} value={it.name} onChange={v => updateItem(i, {name: v})} placeholder="Food" />
                  <HStack gap={2} vAlign="end">
                    <NumberInput label="Grams" value={it.grams} onChange={v => updateItem(i, {grams: v})} min={0} step={10} units="g" />
                    {it.carbs_per_100g != null && <Text color="secondary" size="sm">{carbsFor(it.grams, it.carbs_per_100g)} g carbs ({it.carbs_per_100g} g per 100 g)</Text>}
                    {!it.barcode && estimate?.estimate.items[i] && (
                      <Text color="secondary" size="sm">{Math.round(estimate.estimate.items[i].grams_low)}–{Math.round(estimate.estimate.items[i].grams_high)} g likely</Text>
                    )}
                    <Button variant="ghost" isIconOnly icon={<Icon icon={TrashIcon} />} label={`Remove ${it.name || `food ${i + 1}`}`} clickAction={() => removeItem(i)} />
                  </HStack>
                </VStack>
              ))}
              <HStack gap={2} wrap="wrap">
                <Button label="Add a food" clickAction={() => setItems(prev => [...prev, {name: '', grams: null}])} />
                {barcodeButton('ghost')}
              </HStack>
              {barcodeEntry !== null && <BarcodeEntry value={barcodeEntry} onChange={setBarcodeEntry} busy={busy === 'barcode'} onLookUp={() => addBarcode(barcodeEntry)} />}
              {items.some(i => i.barcode) && <Text type="supporting">Packaged food details from Open Food Facts (openfoodfacts.org), an open database. Check them against the label.</Text>}
              <NumberInput label="Carbs for the whole meal" value={carbs} units="g" min={0} step={5}
                description={estimate ? 'Updates when you change grams. Type over it if you know better.' : 'Optional.'}
                onChange={v => { setCarbs(v); setCarbsTouched(true); }} />
              <DateTimeInput label="Eaten at" value={eatenAt} onChange={v => v && setEatenAt(v)} />
              <SegmentedControl label="Meal" value={mealType} onChange={v => setMealType(v as MealType)} layout="fill" size="sm">
                {MEAL_TYPES.map(t => <SegmentedControlItem key={t.value} value={t.value} label={t.label} />)}
              </SegmentedControl>
              <HStack gap={2}>
                <Button variant="primary" size="lg" label="Save meal" isLoading={busy === 'save'} clickAction={save} />
                <Button variant="ghost" label="Start again" clickAction={reset} />
              </HStack>
            </>
          )}
        </VStack>
      </BottomSheet>

      <BottomSheet isOpen={sheet === 'reading'} onOpenChange={o => !o && setSheet(null)} label="Add a finger-prick reading" purpose="form" padding={4}>
        <VStack gap={4}>
          <SheetTitle title="Finger-prick reading" onClose={() => setSheet(null)} />
          <MeterLog uid={uid} onSaved={() => { onSaved?.(); setSheet(null); setPageNotice({status: 'success', text: 'Reading saved. It shows on your dial on Today.'}); }} />
        </VStack>
      </BottomSheet>
    </VStack>
  );
}

function SheetTitle({title, onClose}: {title: string; onClose: () => void}) {
  return (
    <HStack justify="between" vAlign="center">
      <Heading level={2}>{title}</Heading>
      <Button variant="ghost" label="Close" clickAction={onClose} />
    </HStack>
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
function ago(iso: string) {
  const days = Math.floor((Date.now() - Date.parse(iso)) / 864e5);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

/** Typing a barcode number in, where the scanner isn't available (a web browser). */
function BarcodeEntry({value, onChange, busy, onLookUp}: {value: string; onChange: (v: string) => void; busy: boolean; onLookUp: () => void}) {
  return (
    <HStack gap={2} vAlign="end">
      <TextInput label="Barcode number" value={value} onChange={onChange} placeholder="The digits under the bars" onEnter={onLookUp} />
      <Button label="Look up" isLoading={busy} isDisabled={value.replace(/\D/g, '').length < 8} clickAction={onLookUp} />
    </HStack>
  );
}
