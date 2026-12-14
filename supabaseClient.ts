import 'react-native-url-polyfill/auto';
import { createClient, processLock } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

const projectUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

// The sign-in screen can explain when a hosted project has not been configured.
function configuredClient() {
  if (!projectUrl || !publishableKey) return null;
  try {
    return createClient(projectUrl, publishableKey, {
      auth: {
        storage: {
          getItem: SecureStore.getItemAsync,
          setItem: SecureStore.setItemAsync,
          removeItem: SecureStore.deleteItemAsync,
        },
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        lock: processLock,
      },
    });
  } catch {
    // A malformed URL should not prevent the setup message from rendering.
    return null;
  }
}

export const supabase = configuredClient();
