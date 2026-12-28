import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://chcyyzmtgtqvqvmvmprf.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_m8MSUcNqRPWwKzSnU4GvFw_4srES5jP';

export const isSupabaseConfigured =
  SUPABASE_URL.startsWith('https://') && SUPABASE_ANON_KEY.length > 20;

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { storage: AsyncStorage, persistSession: true, detectSessionInUrl: false },
    })
  : null;
