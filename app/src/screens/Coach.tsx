import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {PageTitle} from '../components/PageTitle';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {List, ListItem} from '@astryxdesign/core/List';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Icon} from '@astryxdesign/core/Icon';
import {ChevronRightIcon} from '@heroicons/react/24/outline';
import {ChatComposer, ChatMessage, ChatMessageBubble, ChatMessageList} from '@astryxdesign/core/Chat';
import {supabase} from '../lib/supabase';
import {track} from '../lib/analytics';
import {Capacitor} from '@capacitor/core';
import {readSettings} from '../lib/reminders';

type Msg = {id: string; role: 'user' | 'assistant'; content: string};

type Have = {sensor: boolean; fingers: number; tagged: boolean; meals: number; goals: number};

/** Questions that fit what this person has logged, so the first tap gets a useful answer. */
function startersFor(h: Have | null): string[] {
  if (!h) return ['What do my numbers show this week?', 'What\'s one small change I could try this week?', 'How do I get my Dexcom readings into the app?'];
  const out: string[] = [];
  if (h.goals) out.push('How am I going with my goals this week?');
  if (h.sensor) out.push('Which of my meals raised my glucose most this week?', 'Compare this week with last week', 'What does my typical day look like?');
  if (h.fingers) out.push('What do my finger-pricks show this week?', 'How are my morning readings looking?');
  if (h.tagged) out.push('Are my readings higher after meals than before?');
  if (h.sensor && h.fingers) out.push('Why are my sensor and finger-pricks different?');
  if (h.sensor && h.meals) out.push('Did walking after dinner make a difference?', 'What could I change about my usual lunch?');
  if (!h.meals) out.push('How do I log a meal?');
  if (!h.goals) out.push('What would be a good habit goal for me?');
  out.push('What\'s one small change I could try this week?');
  return out.slice(0, 5);
}

/** Help with the app itself: the coach answers from the app guide and this person's connection status. */
function helpFor(h: Have | null): string[] {
  return [
    h && !h.sensor ? 'Why aren\'t my Dexcom readings showing?' : 'Why is my dial empty?',
    h && h.fingers ? 'How do I fix a finger-prick saved with the wrong time?' : 'How do I add a finger-prick reading?',
    'My meal reminders aren\'t coming. What should I check?',
  ];
}

/** Short follow-ups shown above the box during a chat; tapping one puts it in the box to edit or send. */
function followUps(h: Have | null): string[] {
  const out = ['What should I try next?', 'Explain that more simply'];
  if (h?.fingers) out.push('What do my finger-pricks show this week?');
  if (h?.sensor) out.push('Show me my typical day');
  return out;
}

export function Coach({uid}: {uid: string}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const {data} = await supabase.from('coach_messages').select('id, role, content').eq('user_id', uid)
      .order('created_at', {ascending: false}).limit(40);
    setMessages(((data as Msg[]) ?? []).reverse().map(m => ({...m, id: String(m.id)})));
  }, [uid]);
  useEffect(() => { load(); }, [load]);

  // What has this person logged? Only counts, to pick questions that will have an answer.
  const [have, setHave] = useState<Have | null>(null);
  useEffect(() => {
    const week = new Date(Date.now() - 7 * 864e5).toISOString();
    const count = (q: PromiseLike<{count: number | null}>) => Promise.resolve(q).then(r => r.count ?? 0, () => 0);
    Promise.all([
      count(supabase.from('glucose_readings').select('id', {count: 'exact', head: true}).eq('user_id', uid).neq('source', 'fingerprick').gte('measured_at', week)),
      count(supabase.from('glucose_readings').select('id', {count: 'exact', head: true}).eq('user_id', uid).eq('source', 'fingerprick').gte('measured_at', week)),
      count(supabase.from('meter_readings').select('id', {count: 'exact', head: true}).eq('user_id', uid).not('meal_marker', 'is', null).gte('measured_at', week)),
      count(supabase.from('meals').select('id', {count: 'exact', head: true}).eq('user_id', uid).gte('eaten_at', week)),
      count(supabase.from('goals').select('id', {count: 'exact', head: true}).eq('user_id', uid)),
    ]).then(([sensor, fingers, tagged, meals, goals]) => setHave({sensor: sensor > 0, fingers, tagged: tagged > 0, meals, goals}));
  }, [uid, messages.length]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setError(null); setDraft(''); setBusy(true);
    setMessages(prev => [...prev, {id: `local-${Date.now()}`, role: 'user', content: message}]);
    track('coach_message_sent');
    // What the phone knows that the server can't see, so the coach can help with the app.
    const app = {build: __BUILD__, platform: Capacitor.getPlatform(), reminders_on: readSettings().on};
    const {data, error: err} = await supabase.functions.invoke('coach', {body: {message, app}});
    if (err) {
      let text = err.message;
      try { text = (await (err as {context?: Response}).context?.json())?.error ?? text; } catch { /* not JSON */ }
      setError(text);
      setMessages(prev => prev.slice(0, -1));
      setDraft(message);
    } else {
      const r = data as {reply: string; reported?: boolean};
      setMessages(prev => [...prev, {id: `local-${Date.now()}-a`, role: 'assistant', content: r.reply}]);
      if (r.reported) track('coach_report_filed');
    }
    setBusy(false);
  };

  const clear = async () => {
    await supabase.from('coach_messages').delete().eq('user_id', uid);
    setMessages([]);
    track('coach_cleared');
  };

  return (
    <VStack gap={4}>
      <PageTitle title="Coach" action={messages.length > 0 && <Button variant="ghost" size="sm" label="Clear chat" clickAction={clear} />} />
      {messages.length === 0 && !busy ? (
        <VStack gap={3}>
          <Text color="secondary">Tap a question to ask it, or type your own below. The coach answers from your own numbers.</Text>
          <Card padding={1}>
            <List>
              {startersFor(have).map(q => <ListItem key={q} label={<Text>{q}</Text>} endContent={<Icon icon={ChevronRightIcon} color="secondary" />}
                onClick={() => { track('coach_starter_used'); send(q); }} />)}
            </List>
          </Card>
          <Text weight="semibold">Help with the app</Text>
          <Card padding={1}>
            <List>
              {helpFor(have).map(q => <ListItem key={q} label={<Text>{q}</Text>} endContent={<Icon icon={ChevronRightIcon} color="secondary" />}
                onClick={() => { track('coach_starter_used'); send(q); }} />)}
            </List>
          </Card>
        </VStack>
      ) : (
        <ChatMessageList gap={3} isStreaming={busy} align="top">
          {messages.map(m => (
            <ChatMessage key={m.id} sender={m.role}>
              <ChatMessageBubble variant={m.role === 'user' ? 'filled' : 'ghost'}>
                <Text>{m.content}</Text>
              </ChatMessageBubble>
            </ChatMessage>
          ))}
          {busy && (
            <ChatMessage sender="assistant">
              <ChatMessageBubble variant="ghost"><Text color="secondary">Looking at your numbers…</Text></ChatMessageBubble>
            </ChatMessage>
          )}
        </ChatMessageList>
      )}
      <ChatComposer value={draft} onChange={setDraft} onSubmit={send} isDisabled={busy} placeholder="Ask the coach, or tap a question"
        drawer={messages.length > 0 && !busy ? (
          <HStack gap={2} wrap="wrap">
            {followUps(have).map(q => <Button key={q} variant="secondary" size="sm" label={q} clickAction={() => { setDraft(q); track('coach_followup_used'); }} />)}
          </HStack>
        ) : undefined}
        status={error ? {type: 'error', message: error} : undefined} />
      <Text size="sm" color="secondary">The coach gives wellness information only. It can't advise on medicine or insulin, and it doesn't replace your Dexcom alarms or your doctor.</Text>
    </VStack>
  );
}
