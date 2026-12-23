import {useCallback, useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {List, ListItem} from '@astryxdesign/core/List';
import {ChatComposer, ChatMessage, ChatMessageBubble, ChatMessageList} from '@astryxdesign/core/Chat';
import {supabase} from '../lib/supabase';
import {track} from '../lib/analytics';

type Msg = {id: string; role: 'user' | 'assistant'; content: string};

const STARTERS = [
  'Which of my meals raised my glucose most this week?',
  'What could I change about my usual lunch?',
  'Did walking after dinner make a difference?',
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
    const {data, error: err} = await supabase.functions.invoke('coach', {body: {message}});
    if (err) {
      let text = err.message;
      try { text = (await (err as {context?: Response}).context?.json())?.error ?? text; } catch { /* not JSON */ }
      setError(text);
      setMessages(prev => prev.slice(0, -1));
      setDraft(message);
    } else {
      setMessages(prev => [...prev, {id: `local-${Date.now()}-a`, role: 'assistant', content: (data as {reply: string}).reply}]);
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
      <HStack justify="between" align="center">
        <Heading level={1}>Coach</Heading>
        {messages.length > 0 && <Button variant="ghost" size="sm" label="Clear chat" clickAction={clear} />}
      </HStack>
      {messages.length === 0 && !busy ? (
        <VStack gap={3}>
          <Text color="secondary">Ask about your meals, walks, sleep and glucose. The coach answers from your own numbers in the app.</Text>
          <List edge="outset">
            {STARTERS.map(s => <ListItem key={s} label={<Text>{s}</Text>} onClick={() => send(s)} />)}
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
