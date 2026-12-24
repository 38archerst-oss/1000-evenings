/**
 * Report a problem or an idea during the test run. Saved to the feedback table with the screen it is about and the
 * app build (never health data). Claude reads them at each Sunday check-in and marks them fixed.
 */
import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {TextArea} from '@astryxdesign/core/TextArea';
import {Selector} from '@astryxdesign/core/Selector';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {List, ListItem} from '@astryxdesign/core/List';
import {supabase} from '../lib/supabase';
import {track} from '../lib/analytics';

const SCREENS = [
  {value: 'today', label: 'Today'}, {value: 'log', label: 'Log'}, {value: 'coach', label: 'Coach'},
  {value: 'insights', label: 'Insights'}, {value: 'me', label: 'Me'}, {value: 'other', label: 'Something else'},
];
const STATUS: Record<string, string> = {open: 'Waiting', fixed: 'Fixed', wont_fix: 'Not changing'};
type Sent = {id: number; kind: string; screen: string; message: string; status: string; created_at: string};

export function Feedback({uid}: {uid: string}) {
  const [kind, setKind] = useState<'problem' | 'idea'>('problem');
  const [screen, setScreen] = useState<string>('today');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{status: 'success' | 'error'; text: string} | null>(null);
  const [sent, setSent] = useState<Sent[]>([]);

  const load = useCallback(async () => {
    const {data} = await supabase.from('feedback').select('id, kind, screen, message, status, created_at').eq('user_id', uid)
      .order('created_at', {ascending: false}).limit(5);
    setSent((data as Sent[]) ?? []);
  }, [uid]);
  useEffect(() => { load(); }, [load]);

  const send = async () => {
    setBusy(true); setNote(null);
    const {error} = await supabase.from('feedback').insert({
      user_id: uid, kind, screen, message: message.trim(),
      app_info: {build: __BUILD__, screen_w: window.innerWidth, screen_h: window.innerHeight},
    });
    setBusy(false);
    if (error) { setNote({status: 'error', text: `It could not be sent: ${error.message}`}); return; }
    track('feedback_sent', {source: kind});
    setMessage(''); setNote({status: 'success', text: 'Sent. Thank you.'}); load();
  };

  return (
    <VStack gap={3}>
      <Heading level={2}>Report a problem or idea</Heading>
      <Text size="sm" color="secondary">Something wrong, confusing or missing? Write it here when you notice it.</Text>
      {note && <Banner status={note.status} title={note.text} />}
      <SegmentedControl label="What is it" value={kind} onChange={v => setKind(v as 'problem' | 'idea')} layout="fill">
        <SegmentedControlItem value="problem" label="A problem" />
        <SegmentedControlItem value="idea" label="An idea" />
      </SegmentedControl>
      <Selector label="Which part of the app" value={screen} onChange={v => v && setScreen(v)} options={SCREENS} />
      <TextArea label="What happened" value={message} onChange={setMessage}
        description={kind === 'problem' ? 'What you did, and what you expected to happen.' : undefined} />
      <HStack><Button variant="primary" label="Send" isDisabled={!message.trim()} isLoading={busy} clickAction={send} /></HStack>
      {sent.length > 0 && (
        <List edge="outset">
          {sent.map(s => (
            <ListItem key={s.id} label={s.message.length > 60 ? s.message.slice(0, 60) + '…' : s.message}
              description={`${SCREENS.find(x => x.value === s.screen)?.label ?? s.screen}, ${new Date(s.created_at).toLocaleDateString('en-AU', {day: 'numeric', month: 'short'})}`}
              endContent={<Text size="sm" color={s.status === 'fixed' ? 'accent' : 'secondary'}>{STATUS[s.status] ?? s.status}</Text>} />
          ))}
        </List>
      )}
    </VStack>
  );
}
