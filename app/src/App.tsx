import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import type {Session} from '@supabase/supabase-js';
import {useSession} from './lib/useSession';
import {SignIn} from './screens/SignIn';
import {Shell} from './Shell';

// Development only: ?preview=shell shows the signed-in screens with a stand-in session (no data loads).
const PREVIEW = import.meta.env.DEV && new URLSearchParams(location.search).get('preview') === 'shell';
const PREVIEW_SESSION = {user: {id: '00000000-0000-0000-0000-000000000000', email: 'preview@example.com'}} as unknown as Session;

export default function App() {
  const session = useSession();
  if (PREVIEW) return <Shell session={PREVIEW_SESSION} />;
  if (session === undefined) return <Center height="100%"><Spinner label="Loading" /></Center>;
  return session ? <Shell session={session} /> : <SignIn />;
}
