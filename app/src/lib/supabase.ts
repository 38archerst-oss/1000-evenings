import {createClient} from '@supabase/supabase-js';

// Staging project (Sydney). The publishable key is safe in the app: row-level security protects every table.
export const SUPABASE_URL = 'https://edtkwbhrcftyzsidbvpz.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_IJugbXWjlqhQAmvLX0x3sA_b2QTa1wD';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true},
});
