import {useState} from 'react';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Brand} from '../components/Brand';
import {supabase} from '../lib/supabase';

type Mode = 'signin' | 'signup';

export function SignIn() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState<{status: 'error' | 'success' | 'info'; text: string} | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setMessage(null);
    if (!email.trim() || password.length < 8) {
      setMessage({status: 'error', text: 'Enter your email and a password of at least 8 characters.'});
      return;
    }
    setBusy(true);
    if (mode === 'signin') {
      const {error} = await supabase.auth.signInWithPassword({email: email.trim(), password});
      if (error) setMessage({status: 'error', text: error.message === 'Email not confirmed'
        ? 'Confirm your email first: open the link we sent you, then sign in here.' : error.message});
    } else {
      const {data, error} = await supabase.auth.signUp({email: email.trim(), password, options: {data: {display_name: name.trim() || undefined}}});
      if (error) setMessage({status: 'error', text: error.message});
      else if (!data.session) {
        setMessage({status: 'success', text: 'Check your email and open the confirmation link. Then come back and sign in.'});
        setMode('signin');
      }
    }
    setBusy(false);
  };

  return (
    <Layout
      contentWidth={440}
      content={
        <LayoutContent padding={6}>
          <VStack gap={6} paddingBlockStart={8}>
            <Brand />
            <VStack gap={2}>
              <Heading level={1}>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</Heading>
              <Text color="secondary">Staging version for family testing.</Text>
            </VStack>
            {message && <Banner status={message.status} title={message.text} />}
            <VStack gap={4}>
              {mode === 'signup' && (
                <TextInput label="Your first name" value={name} onChange={setName} autoComplete="given-name" autoCapitalize="words" />
              )}
              <TextInput label="Email" type="email" value={email} onChange={setEmail} autoComplete="email"
                inputMode="email" autoCapitalize="none" hasAutoCorrect={false} />
              <TextInput label="Password" type="password" value={password} onChange={setPassword}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                description={mode === 'signup' ? 'At least 8 characters.' : undefined} onEnter={submit} />
            </VStack>
            <Button variant="primary" size="lg" label={mode === 'signin' ? 'Sign in' : 'Create account'}
              isDisabled={busy} clickAction={submit} width="100%" />
            <HStack gap={1} vAlign="center" hAlign="center">
              <Text color="secondary">{mode === 'signin' ? 'New here?' : 'Already have an account?'}</Text>
              <Button variant="ghost" label={mode === 'signin' ? 'Create an account' : 'Sign in'}
                onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setMessage(null); }} />
            </HStack>
          </VStack>
        </LayoutContent>
      }
    />
  );
}
