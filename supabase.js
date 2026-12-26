import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
export const supabase = createClient('YOUR_SUPABASE_URL', 'YOUR_ANON_KEY', {
  auth: { storage: AsyncStorage, persistSession: true, detectSessionInUrl: false },
});
