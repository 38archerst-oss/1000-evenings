import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {FileInput} from '@astryxdesign/core/FileInput';
import {supabase} from '../lib/supabase';
import * as hc from '../lib/healthSync';

// Direct Dexcom sign-in reads real accounts only once Dexcom approves the app (Limited Access). Until then the
// staging functions point at Dexcom's sandbox, so the button stays hidden. Set true after approval and the host change.
const DEXCOM_DIRECT = false;
import {disconnectDexcom, onDexcomReturn, startDexcom, syncDexcom} from '../lib/dexcom';
import {parseClarityCsv} from '../lib/clarityCsv';
import {readFitTakeout} from '../lib/fitTakeout';
import {track} from '../lib/analytics';

type Conn = {provider: 'health_connect' | 'dexcom'; status: string; last_sync_at: string | null; detail: Record<string, unknown>};
type Note = {status: 'error' | 'success' | 'info'; text: string};

export function Connections({uid, onDataChange}: {uid: string; onDataChange?: () => void}) {
  const [showImports, setShowImports] = useState(false);
  const [conns, setConns] = useState<Record<string, Conn>>({});
  const [hcAvail, setHcAvail] = useState<hc.Availability | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fitFile, setFitFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    const {data} = await supabase.from('connections').select('provider, status, last_sync_at, detail');
    setConns(Object.fromEntries(((data as Conn[]) ?? []).map(c => [c.provider, c])));
  }, []);
  useEffect(() => { load(); hc.availability().then(setHcAvail); }, [load]);
  useEffect(() => onDexcomReturn(r => {
    setNote(r.result === 'connected' ? {status: 'success', text: 'Dexcom connected. Readings arrive a few hours behind your sensor.'}
      : r.result === 'cancelled' ? {status: 'info', text: 'Dexcom sign-in was cancelled.'}
      : {status: 'error', text: r.reason ?? 'Dexcom sign-in did not finish. Try again.'});
    load(); onDataChange?.();
  }), [load, onDataChange]);

  const run = async (key: string, fn: () => Promise<Note>) => {
    setBusy(key); setNote(null);
    try { setNote(await fn()); } catch (e) { setNote({status: 'error', text: e instanceof Error ? e.message : String(e)}); }
    setBusy(null); load(); onDataChange?.();
  };

  const hcConn = conns.health_connect;
  const hcConnected = hcConn?.status === 'connected' || hcConn?.status === 'error';
  const connectHc = () => run('hc-connect', async () => {
    const allowed = await hc.connect(uid);
    if (!allowed.length) return {status: 'error', text: 'No permissions were given. Open Health Connect settings to allow them.'};
    const r = await hc.sync(uid);
    return syncNote(r);
  });
  const syncHc = () => run('hc-sync', async () => { const r = await hc.sync(uid); track('health_connect_synced', {ok: !r.errors.length}); return syncNote(r); });
  // Past data: shown until the person has allowed it, unless their Health Connect is too old to offer it.
  const hcDetail = (hcConn?.detail ?? {}) as {history?: boolean; historyAvailable?: boolean};
  const offerHistory = hcConnected && hcDetail.history !== true && hcDetail.historyAvailable !== false;
  // Weight and body fat were added later: offer the permission to people who connected before.
  const offerWeight = hcConnected && !((hcConn?.detail ?? {}) as {allowed?: string[]}).allowed?.includes('weight');
  const allowHistory = () => run('hc-history', async () => {
    await hc.connect(uid);
    const {data} = await supabase.from('connections').select('detail').eq('provider', 'health_connect').maybeSingle();
    const d = (data?.detail ?? {}) as {history?: boolean; historyAvailable?: boolean};
    if (d.historyAvailable === false) return {status: 'info', text: 'This phone’s Health Connect can’t share past data yet. Update Health Connect from the Play Store, then try again.'};
    if (d.history !== true) return {status: 'info', text: 'Past data wasn’t allowed. You can allow it any time from here.'};
    return syncNote(await hc.sync(uid), 'Past data allowed. ');
  });

  const importFit = () => run('fit', async () => {
    if (!fitFile) return {status: 'error', text: 'Choose your Google Takeout file first.'};
    const parsed = await readFitTakeout(fitFile);
    if (parsed.error) return {status: 'error', text: parsed.error};
    if (!parsed.days.length) return {status: 'error', text: 'No days with steps were found in that file.'};
    const now = new Date().toISOString();
    const rows = parsed.days.map(d => ({user_id: uid, day: d.day, source: 'google_fit_takeout', steps: d.steps, updated_at: now}));
    for (let i = 0; i < rows.length; i += 500) {
      const {error} = await supabase.from('activity_daily').upsert(rows.slice(i, i + 500), {onConflict: 'user_id,day,source'});
      if (error) throw error;
    }
    setFitFile(null);
    track('fit_imported', {count: parsed.days.length});
    const first = parsed.days[0].day, last = parsed.days[parsed.days.length - 1].day;
    return {status: 'success', text: `Imported steps for ${parsed.days.length.toLocaleString('en-AU')} days, ${longDate(first)} to ${longDate(last)}.`};
  });

  const dex = conns.dexcom;
  const dexConnected = dex?.status === 'connected' || dex?.status === 'error';

  const importCsv = () => run('csv', async () => {
    if (!file) return {status: 'error', text: 'Choose a Clarity CSV file first.'};
    const parsed = parseClarityCsv(await file.text());
    if (parsed.error) return {status: 'error', text: parsed.error};
    if (!parsed.readings.length) return {status: 'error', text: 'No glucose readings were found in that file.'};
    const rows = parsed.readings.map(r => ({...r, user_id: uid, source: 'clarity_csv', is_delayed: true}));
    for (let i = 0; i < rows.length; i += 500) {
      const {error} = await supabase.from('glucose_readings').upsert(rows.slice(i, i + 500), {onConflict: 'user_id,source,measured_at', ignoreDuplicates: true});
      if (error) throw error;
    }
    setFile(null);
    track('clarity_imported', {count: parsed.readings.length});
    const first = new Date(parsed.readings[0].measured_at), last = new Date(parsed.readings[parsed.readings.length - 1].measured_at);
    return {status: 'success', text: `Imported ${parsed.readings.length.toLocaleString('en-AU')} readings from ${shortDate(first)} to ${shortDate(last)}.`};
  });

  return (
    <VStack gap={5}>
      <Heading level={2}>Connections</Heading>
      {note && <Banner status={note.status} title={note.text} />}

      <VStack gap={2}>
        <Text weight="semibold">Health Connect</Text>
        <Text type="supporting">Steps, sleep, heart rate, workouts and weight, and your Dexcom glucose. In the Dexcom app, turn on Settings → Connections → Health Connect too. Glucose arrives about 3 hours late.</Text>
        {hcAvail && !hcAvail.available ? (
          <Text color="secondary">{hcAvail.reason}</Text>
        ) : (
          <>
            {hcConnected && <Text color="secondary">{statusLine(hcConn)}</Text>}
            <HStack gap={2}>
              {hcConnected ? (
                <>
                  <Button label="Sync now" isLoading={busy === 'hc-sync'} clickAction={syncHc} />
                  <Button variant="ghost" label="Permissions" clickAction={() => connectHc()} />
                </>
              ) : (
                <Button variant="primary" label="Connect Health Connect" isLoading={busy === 'hc-connect'} clickAction={connectHc} />
              )}
            </HStack>
            {offerWeight && (
              <VStack gap={2}>
                <Text type="supporting">Bring in weight and body fat from a smart scale (Samsung Health or your scale's app must share to Health Connect).</Text>
                <HStack><Button label="Allow weight" isLoading={busy === 'hc-connect'} clickAction={connectHc} /></HStack>
              </VStack>
            )}
            {offerHistory && (
              <VStack gap={2}>
                <Text type="supporting">Bring in up to a year of past data (Android shows only 30 days until you allow it).</Text>
                <HStack><Button label="Allow past data" isLoading={busy === 'hc-history'} clickAction={allowHistory} /></HStack>
              </VStack>
            )}
          </>
        )}
      </VStack>

      {(DEXCOM_DIRECT || dexConnected) && <VStack gap={2}>
        <Text weight="semibold">Dexcom</Text>
        <Text color="secondary">{DEXCOM_DIRECT ? 'Sign in to your Dexcom account once. Readings then arrive every 30 minutes, a few hours behind your sensor. Keep using the Dexcom app for alarms.'
          : 'Signing in to Dexcom directly is waiting for Dexcom’s approval. For now your Dexcom readings come through Health Connect, above.'}</Text>
        {dexConnected && <Text color="secondary">{statusLine(dex)}</Text>}
        <HStack gap={2}>
          {dexConnected ? (
            <>
              <Button label="Sync now" isLoading={busy === 'dex-sync'} clickAction={() => run('dex-sync', async () => {
                const r = await syncDexcom();
                return {status: 'success', text: r.saved ? `${r.saved.toLocaleString('en-AU')} readings checked.` : 'No new readings yet.'};
              })} />
              <Button variant="ghost" label="Disconnect" isLoading={busy === 'dex-off'} clickAction={() => run('dex-off', async () => {
                await disconnectDexcom();
                return {status: 'info', text: 'Dexcom disconnected. Readings already saved stay until you delete them.'};
              })} />
            </>
          ) : DEXCOM_DIRECT && (
            <Button variant="primary" label="Connect Dexcom" isLoading={busy === 'dex-start'} clickAction={() => run('dex-start', async () => {
              track('dexcom_connect_started');
              await startDexcom();
              return {status: 'info', text: 'Finish signing in on the Dexcom page.'};
            })} />
          )}
        </HStack>
      </VStack>}

      <VStack gap={2}>
        <HStack><Button variant="ghost" label={showImports ? 'Hide file imports' : 'Import from a file'} clickAction={() => setShowImports(v => !v)} /></HStack>
        {showImports && (
          <VStack gap={4}>
            <VStack gap={2}>
              <Text weight="semibold">Google Fit history</Text>
              <Text type="supporting">Steps from before Health Connect: export only Fit at takeout.google.com and add the zip.</Text>
              <FileInput label="Google Takeout file" isLabelHidden accept=".zip,.csv,application/zip,text/csv" value={fitFile}
                onChange={f => setFitFile(Array.isArray(f) ? f[0] ?? null : f)} placeholder="Choose the Takeout zip" />
              <HStack><Button label="Import steps" isDisabled={!fitFile} isLoading={busy === 'fit'} clickAction={importFit} /></HStack>
            </VStack>

            <VStack gap={2}>
              <Text weight="semibold">Dexcom Clarity file</Text>
              <Text type="supporting">In Dexcom Clarity, choose Export and add the CSV here.</Text>
              <FileInput label="Clarity CSV" isLabelHidden accept=".csv,text/csv" value={file}
                onChange={f => setFile(Array.isArray(f) ? f[0] ?? null : f)} placeholder="Choose the CSV file" />
              <HStack><Button label="Import readings" isDisabled={!file} isLoading={busy === 'csv'} clickAction={importCsv} /></HStack>
            </VStack>
          </VStack>
        )}
      </VStack>
    </VStack>
  );
}

function syncNote(r: hc.SyncResult, prefix = ''): Note {
  const parts = [`${r.days} days of activity`, `${r.workouts} workouts`, `${r.glucose.toLocaleString('en-AU')} glucose readings`];
  // Say which apps the glucose came from, so it is clear whether the Dexcom app is sharing.
  if (r.weighIns) parts.push(`${r.weighIns} weigh-in${r.weighIns === 1 ? '' : 's'}`);
  const apps = Object.keys(r.glucoseApps ?? {});
  if (apps.length) parts.push(`glucose from ${apps.map(a => (hc.isCgmApp(a) ? 'Dexcom or another CGM' : 'a meter or typed entry') + ` (${a})`).join(', ')}`);
  if (r.errors.length) return {status: r.days || r.glucose ? 'info' : 'error', text: `${prefix}Synced ${parts.join(', ')}. Some data could not be read: ${r.errors[0]}`};
  return {status: 'success', text: `${prefix}Synced ${parts.join(', ')}.`};
}
function statusLine(c: Conn | undefined): string {
  if (!c) return '';
  if (c.status === 'error') return `Last try had a problem: ${String((c.detail as {error?: string})?.error ?? 'unknown')}`;
  return c.last_sync_at ? `Last synced ${timeAgo(new Date(c.last_sync_at))}.` : 'Connected. Waiting for the first sync.';
}
function timeAgo(d: Date): string {
  const m = Math.round((Date.now() - d.getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  return shortDate(d);
}
const longDate = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString('en-AU', {day: 'numeric', month: 'short', year: 'numeric'});
const shortDate = (d: Date) => d.toLocaleDateString('en-AU', {day: 'numeric', month: 'short'});
