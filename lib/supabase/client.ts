import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Supabase browser client, used by Client Components / hooks (e.g.
 * `useConversations`) to persist and load chat data. Single-user app, no auth.
 */
export const createClient = () =>
  createBrowserClient(supabaseUrl!, supabaseKey!);
