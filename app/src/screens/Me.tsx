import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {PageTitle} from '../components/PageTitle';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Switch} from '@astryxdesign/core/Switch';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import type {Session} from '@supabase/supabase-js';
import {supabase} from '../lib/supabase';
import {Connections} from '../components/Connections';
import {deleteMyAccount, exportMyData} from '../lib/myData';
import {track} from '../lib/analytics';
import {Feedback} from '../components/Feedback';
import {MealReminders} from '../components/MealReminders';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {BodyLog} from '../components/BodyLog';
import {LabLog} from '../components/LabLog';
import {GoalsSetup} from '../components/Goals';
import {CoachNotes} from '../components/CoachNotes';
import {ImportStory} from '../components/ImportStory';
import {useUnits} from '../lib/units';
import type {Unit} from '../lib/meter';
import {COLOURS, LOOKS, useAppearance, type Colour, type Look} from '../lib/appearance';

type Link = {
  id: string; owner_id: string; viewer_id: string | null; invite_code: string; status: string;
  share_glucose: boolean; share_meals: boolean; share_activity: boolean;
};
type Profile = {id: string; display_name: string | null};

export function Me({session, onProfileChange, onDataChange}: {session: Session; onProfileChange: () => void; onDataChange?: () => void}) {
  const uid = session.user.id;
  const [name, setName] = useState('');
  const [imported, setImported] = useState(0); // remounts goals, notes and body cards after an import
  const [links, setLinks] = useState<Link[]>([]);
  const [people, setPeople] = useState<Record<string, string>>({});
  const [code, setCode] = useState('');
  const [note, setNote] = useState<{status: 'error' | 'success'; text: string} | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [showDelete, setShowDelete] = useState(false);

  const load = useCallback(async () => {
    const [{data: me}, {data: ls}] = await Promise.all([
      supabase.from('profiles').select('id, display_name').eq('id', uid).maybeSingle(),
      supabase.from('family_links').select('*').neq('status', 'revoked').order('created_at'),
    ]);
    setName((me as Profile | null)?.display_name ?? '');
    setLinks((ls as Link[]) ?? []);
    const ids = [...new Set(((ls as Link[]) ?? []).flatMap(l => [l.owner_id, l.viewer_id]).filter((x): x is string => !!x && x !== uid))];
    if (ids.length) {
      const {data: ps} = await supabase.from('profiles').select('id, display_name').in('id', ids);
      setPeople(Object.fromEntries(((ps as Profile[]) ?? []).map(p => [p.id, p.display_name ?? 'Family member'])));
    }
  }, [uid]);
  useEffect(() => { load(); }, [load]);

  const saveName = async () => {
    const {error} = await supabase.from('profiles').update({display_name: name.trim(), updated_at: new Date().toISOString()}).eq('id', uid);
    setNote(error ? {status: 'error', text: error.message} : {status: 'success', text: 'Name saved.'});
    if (!error) onProfileChange();
  };
  const createInvite = async () => {
    const {error} = await supabase.from('family_links').insert({owner_id: uid});
    setNote(error ? {status: 'error', text: error.message} : {status: 'success', text: 'Invite code created. Send it to your family member.'});
    if (!error) track('family_invite_created');
    load();
  };
  const accept = async () => {
    const {error} = await supabase.rpc('accept_family_invite', {code});
    setNote(error ? {status: 'error', text: error.message} : {status: 'success', text: 'Connected. You can now see what they share with you on Today and Insights.'});
    if (!error) { track('family_invite_accepted'); onProfileChange(); }
    setCode('');
    load();
  };
  const setShare = async (l: Link, field: 'share_glucose' | 'share_meals' | 'share_activity', value: boolean) => {
    setLinks(prev => prev.map(x => (x.id === l.id ? {...x, [field]: value} : x)));
    await supabase.from('family_links').update({[field]: value}).eq('id', l.id);
  };
  const revoke = async (l: Link) => {
    await supabase.from('family_links').update({status: 'revoked'}).eq('id', l.id);
    load();
  };

  const mine = links.filter(l => l.owner_id === uid);
  const theirs = links.filter(l => l.viewer_id === uid);

  return (
    <VStack gap={5}>
      <PageTitle title="Me" subtitle={session.user.email ?? undefined} />
      {note && <Banner status={note.status} title={note.text} />}

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Your name</Heading>
          <TextInput label="Display name" isLabelHidden value={name} onChange={setName} autoCapitalize="words" placeholder="Your first name" />
          <HStack><Button label="Save" clickAction={saveName} /></HStack>
        </VStack>
      </Card>

      <Card padding={4}><GoalsSetup key={`g${imported}`} uid={uid} onChanged={onDataChange} /></Card>
      <Card padding={4}><CoachNotes key={`n${imported}`} uid={uid} /></Card>
      <Card padding={4}><ImportStory uid={uid} onSaved={() => { setImported(i => i + 1); onDataChange?.(); }} /></Card>

      <Card padding={4}><AppearanceSettings /></Card>
      <Card padding={4}><MealReminders uid={uid} /></Card>
      <Card padding={4}><Connections uid={uid} onDataChange={onDataChange} /></Card>

      <Card padding={4}><BodyAndBlood key={`b${imported}`} uid={uid} onDataChange={onDataChange} /></Card>

      <Card padding={4}>
        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={2}>Family</Heading>
            <Text type="supporting">You choose what they see, and can stop at any time.</Text>
          </VStack>

          {mine.map(l => (
            <VStack key={l.id} gap={2}>
              {l.status === 'pending' ? (
                <Text>Code <Text type="code" weight="semibold">{l.invite_code}</Text>, waiting for them to enter it</Text>
              ) : (
                <Text weight="semibold">Sharing with {people[l.viewer_id ?? ''] ?? 'family member'}</Text>
              )}
              <Switch label="Glucose" value={l.share_glucose} onChange={v => setShare(l, 'share_glucose', v)} labelSpacing="spread" />
              <Switch label="Meals and photos" value={l.share_meals} onChange={v => setShare(l, 'share_meals', v)} labelSpacing="spread" />
              <Switch label="Activity and sleep" value={l.share_activity} onChange={v => setShare(l, 'share_activity', v)} labelSpacing="spread" />
              <HStack><Button variant="ghost" size="sm" label={l.status === 'pending' ? 'Cancel invite' : 'Stop sharing'} clickAction={() => revoke(l)} /></HStack>
            </VStack>
          ))}
          <HStack><Button label="Create an invite code" clickAction={createInvite} /></HStack>

          {theirs.map(l => (
            <Text key={l.id} color="secondary">{people[l.owner_id] ?? 'A family member'} shares {[
              l.share_glucose && 'glucose', l.share_meals && 'meals', l.share_activity && 'activity'].filter(Boolean).join(', ') || 'nothing right now'} with you.</Text>
          ))}
          <TextInput label="Have a code from family?" value={code} onChange={setCode} autoCapitalize="characters"
            placeholder="8 letters and numbers" onEnter={accept} />
          <HStack><Button label="Accept code" isDisabled={code.trim().length < 8} clickAction={accept} /></HStack>
        </VStack>
      </Card>

      <Card padding={4}><Feedback uid={uid} /></Card>

      <Card padding={4}>
        <VStack gap={3}>
          <VStack gap={1}>
            <Heading level={2}>Your data</Heading>
            <Text type="supporting">Stored in Sydney, Australia. Take a copy or delete it at any time.</Text>
          </VStack>
          <HStack gap={2} wrap="wrap">
            <Button label="Send me my data" isLoading={busy === 'export'} clickAction={async () => {
              setBusy('export'); setNote(null);
              try {
                const r = await exportMyData();
                setNote({status: 'success', text: `Your data is ready: ${r.readings.toLocaleString('en-AU')} glucose readings and links to ${r.photos} photos (the links work for 7 days).`});
              } catch (e) { setNote({status: 'error', text: e instanceof Error ? e.message : String(e)}); }
              setBusy(null);
            }} />
            {!showDelete && <Button variant="ghost" label="Delete my account and data" clickAction={() => setShowDelete(true)} />}
          </HStack>
          {showDelete && (
            <VStack gap={2}>
              <Text>This deletes your account and everything in it: readings, meals, photos, reports, coach messages and family links. It can't be undone.</Text>
              <TextInput label="Type DELETE to confirm" value={confirmText} onChange={setConfirmText} autoCapitalize="characters" />
              <HStack gap={2}>
                <Button variant="destructive" label="Delete everything" isDisabled={confirmText.trim() !== 'DELETE'} isLoading={busy === 'delete'} clickAction={async () => {
                  setBusy('delete'); setNote(null);
                  try { await deleteMyAccount(); } catch (e) { setNote({status: 'error', text: e instanceof Error ? e.message : String(e)}); setBusy(null); }
                }} />
                <Button variant="ghost" label="Cancel" clickAction={() => { setShowDelete(false); setConfirmText(''); }} />
              </HStack>
            </VStack>
          )}
        </VStack>
      </Card>

      <VStack gap={2}>
        <Text type="supporting">Wellness information only. Your Dexcom alarms and your doctor stay in charge.</Text>
        <HStack><Button variant="ghost" label="Sign out" clickAction={async () => { await supabase.auth.signOut(); }} /></HStack>
      </VStack>
    </VStack>
  );
}

function AppearanceSettings() {
  const {colour, look, setColour, setLook} = useAppearance();
  const {unit, setUnit} = useUnits();
  return (
    <VStack gap={3}>
      <Heading level={2}>Display</Heading>
      <SegmentedControl label="Glucose unit" value={unit} layout="fill" onChange={v => { setUnit(v as Unit); track('appearance_changed', {source: 'unit_' + v}); }}>
        <SegmentedControlItem value="mmol/L" label="mmol/L" />
        <SegmentedControlItem value="mg/dL" label="mg/dL" />
      </SegmentedControl>
      <SegmentedControl label="Colour" value={colour} layout="fill"
        onChange={v => { setColour(v as Colour); track('appearance_changed', {source: 'colour_' + v}); }}>
        {COLOURS.map(c => <SegmentedControlItem key={c.value} value={c.value} label={c.label} />)}
      </SegmentedControl>
      <SegmentedControl label="Look" value={look} layout="fill"
        onChange={v => { setLook(v as Look); track('appearance_changed', {source: 'look_' + v}); }}>
        {LOOKS.map(l => <SegmentedControlItem key={l.value} value={l.value} label={l.label} />)}
      </SegmentedControl>
      <Text size="sm" color="secondary">Auto follows your phone's light or dark setting.</Text>
    </VStack>
  );
}

/** Body scans and blood tests: each opens a panel to photograph a report or type results in. Private to you. */
function BodyAndBlood({uid, onDataChange}: {uid: string; onDataChange?: () => void}) {
  const [panel, setPanel] = useState<'body' | 'labs' | null>(null);
  return (
    <VStack gap={3}>
      <VStack gap={1}>
        <Heading level={2}>Body and blood tests</Heading>
        <Text type="supporting">Add DEXA scans, weigh-ins and blood test results, so Insights and the coach see the whole picture. Only you can see them.</Text>
      </VStack>
      <HStack gap={2} wrap="wrap">
        <Button label="Add a body scan or weight" clickAction={() => setPanel('body')} />
        <Button label="Add blood test results" clickAction={() => setPanel('labs')} />
      </HStack>
      <BottomSheet isOpen={panel === 'body'} onOpenChange={o => !o && setPanel(null)} label="Body scan or weight" purpose="form" padding={4} height="tall">
        <VStack gap={3}>
          <HStack justify="between" vAlign="center"><Heading level={2}>Body scan or weight</Heading><Button variant="ghost" label="Close" clickAction={() => setPanel(null)} /></HStack>
          <BodyLog uid={uid} onSaved={onDataChange} />
        </VStack>
      </BottomSheet>
      <BottomSheet isOpen={panel === 'labs'} onOpenChange={o => !o && setPanel(null)} label="Blood test results" purpose="form" padding={4} height="tall">
        <VStack gap={3}>
          <HStack justify="between" vAlign="center"><Heading level={2}>Blood test results</Heading><Button variant="ghost" label="Close" clickAction={() => setPanel(null)} /></HStack>
          <LabLog uid={uid} onSaved={onDataChange} />
        </VStack>
      </BottomSheet>
    </VStack>
  );
}
