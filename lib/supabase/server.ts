import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

interface CookieToSet {
  name: string;
  value: string;
  options?: CookieOptions;
}

/**
 * Supabase server client for Server Components / Route Handlers. Provided for
 * completeness; the chat app persists from the browser client. No auth is used
 * in this single-user app, so cookie session handling is a no-op-friendly
 * pass-through.
 */
export const createClient = (
  cookieStore: Awaited<ReturnType<typeof cookies>>,
) =>
  createServerClient(supabaseUrl!, supabaseKey!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component; safe to ignore without auth.
        }
      },
    },
  });
