import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Switch} from '@astryxdesign/core/Switch';
import {Banner} from '@astryxdesign/core/Banner';
import {Divider} from '@astryxdesign/core/Divider';
import {List, ListItem} from '@astryxdesign/core/List';
import {Badge} from '@astryxdesign/core/Badge';
import type {Session} from '@supabase/supabase-js';
import {supabase} from '../lib/supabase';

type Link = {
  id: string; owner_id: string; viewer_id: string | null; invite_code: string; status: string;
  share_glucose: boolean; share_meals: boolean; share_activity: boolean;
};
type Profile = {id: string; display_name: string | null};

export function Me({session, onProfileChange}: {session: Session; onProfileChange: () => void}) {
  const uid = session.user.id;
  const [name, setName] = useState('');
  const [links, setLinks] = useState<Link[]>([]);
  const [people, setPeople] = useState<Record<string, string>>({});
  const [code, setCode] = useState('');
  const [note, setNote] = useState<{status: 'error' | 'success'; text: string} | null>(null);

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
    load();
  };
  const accept = async () => {
    const {error} = await supabase.rpc('accept_family_invite', {code});
    setNote(error ? {status: 'error', text: error.message} : {status: 'success', text: 'Connected. You can now see what they share with you.'});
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
    <VStack gap={6}>
      <Heading level={1}>Me</Heading>
      {note && <Banner status={note.status} title={note.text} />}

      <VStack>
        <VStack gap={3}>
          <Heading level={2}>Profile</Heading>
          <Text color="secondary">{session.user.email}</Text>
          <TextInput label="Display name" value={name} onChange={setName} autoCapitalize="words" />
          <HStack><Button label="Save name" clickAction={saveName} /></HStack>
        </VStack>
      </VStack>

      <Divider />

      <VStack>
        <VStack gap={3}>
          <Heading level={2}>Connections</Heading>
          <List edge="outset">
            <ListItem label="Health Connect" description="Galaxy Watch, Samsung Health and Google Fit" endContent={<Badge label="Phase 2" />} />
            <ListItem label="Dexcom" description="Glucose from your Dexcom ONE+" endContent={<Badge label="Phase 2" />} />
          </List>
        </VStack>
      </VStack>

      <Divider />

      <VStack>
        <VStack gap={4}>
          <Heading level={2}>Family</Heading>
          <Text color="secondary">Share your day with a family member. You choose what they see and can stop at any time.</Text>

          {mine.map(l => (
            <VStack key={l.id} gap={2}>
              {l.status === 'pending' ? (
                <Text>Invite code <Text weight="semibold" hasTabularNumbers>{l.invite_code}</Text>: waiting for them to enter it.</Text>
              ) : (
                <Text weight="semibold">Sharing with {people[l.viewer_id ?? ''] ?? 'family member'}</Text>
              )}
              <Switch label="Glucose" value={l.share_glucose} onChange={v => setShare(l, 'share_glucose', v)} labelSpacing="spread" />
              <Switch label="Meals and photos" value={l.share_meals} onChange={v => setShare(l, 'share_meals', v)} labelSpacing="spread" />
              <Switch label="Activity and sleep" value={l.share_activity} onChange={v => setShare(l, 'share_activity', v)} labelSpacing="spread" />
              <HStack><Button variant="ghost" label={l.status === 'pending' ? 'Cancel invite' : 'Stop sharing'} clickAction={() => revoke(l)} /></HStack>
            </VStack>
          ))}
          <HStack><Button label="Create an invite code" clickAction={createInvite} /></HStack>

          {theirs.map(l => (
            <Text key={l.id}>{people[l.owner_id] ?? 'A family member'} shares with you: {[
              l.share_glucose && 'glucose', l.share_meals && 'meals', l.share_activity && 'activity'].filter(Boolean).join(', ') || 'nothing right now'}.</Text>
          ))}
          <TextInput label="Have a code from family?" value={code} onChange={setCode} autoCapitalize="characters"
            placeholder="8 letters and numbers" onEnter={accept} />
          <HStack><Button label="Accept code" isDisabled={code.trim().length < 8} clickAction={accept} /></HStack>
        </VStack>
      </VStack>

      <Divider />

      <VStack>
        <VStack gap={2}>
          <Text color="secondary">1000 Evenings gives wellness information only. It does not replace your Dexcom alarms or advice from your doctor or diabetes educator.</Text>
          <HStack><Button variant="destructive" label="Sign out" clickAction={async () => { await supabase.auth.signOut(); }} /></HStack>
        </VStack>
      </VStack>
    </VStack>
  );
}
