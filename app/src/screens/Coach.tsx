import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {PageTitle} from '../components/PageTitle';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {List, ListItem} from '@astryxdesign/core/List';
import {ChatComposer, ChatMessage, ChatMessageBubble, ChatMessageList} from '@astryxdesign/core/Chat';
import {supabase} from '../lib/supabase';
import {track} from '../lib/analytics';
import {Capacitor} from '@capacitor/core';
import {readSettings} from '../lib/reminders';

type Msg = {id: string; role: 'user' | 'assistant'; content: string};

const STARTERS = [
  'Which of my meals raised my glucose most this week?',
  'What could I change about my usual lunch?',
  'Did walking after dinner make a difference?',
];
// Help with the app itself: the coach answers from the app guide and this person's connection status.
const HELP_STARTERS = [
  'Why is my dial empty?',
  'How do I get my Dexcom readings into the app?',
  'My meal reminders aren\'t coming. What should I check?',
];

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
          <Text color="secondary">Ask about your meals, walks, sleep and glucose, or about using the app. The coach answers from your own numbers.</Text>
          <List edge="outset">
            {STARTERS.map(s => <ListItem key={s} label={<Text>{s}</Text>} onClick={() => send(s)} />)}
          </List>
          <Text weight="semibold">Help with the app</Text>
          <List edge="outset">
            {HELP_STARTERS.map(s => <ListItem key={s} label={<Text>{s}</Text>} onClick={() => send(s)} />)}
          </List>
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
      <ChatComposer value={draft} onChange={setDraft} onSubmit={send} isDisabled={busy} placeholder="Ask the coach"
        status={error ? {type: 'error', message: error} : undefined} />
      <Text size="sm" color="secondary">The coach gives wellness information only. It can't advise on medicine or insulin, and it doesn't replace your Dexcom alarms or your doctor.</Text>
    </VStack>
  );
}
