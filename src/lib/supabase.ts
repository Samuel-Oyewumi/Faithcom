import { createClient } from '@supabase/supabase-js';

// Both are public by design. What keeps people's things apart is the rules in supabase/setup.sql.
export const SUPABASE_URL = 'https://rdhwyrozvhgocgwfatpf.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_Ip7mjzJ6yYOlCmz6QADGWw_V0k1i3kK';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { flowType: 'pkce', detectSessionInUrl: false, storageKey: 'faithcom-auth' },
});
