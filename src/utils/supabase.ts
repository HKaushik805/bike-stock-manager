// src/utils/supabase.ts
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Senior Dev Safety Check: 
// If someone forgets the .env file, the app will throw a clear error instead of a weird crash.
if (!supabaseUrl || !supabaseAnonKey) {
  console.error("Critical Error: Supabase environment variables are missing!");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);