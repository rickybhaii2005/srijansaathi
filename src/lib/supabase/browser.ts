import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "@/lib/supabase/config";

export function createClient(accessTokenProvider: () => Promise<string | null>) {
  const { url, publishableKey } = getSupabaseConfig();

  return createSupabaseClient(
    url,
    publishableKey,
    {
      accessToken: accessTokenProvider,
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    },
  );
}
