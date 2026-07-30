import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const USE_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/**
 * 브라우저용 클라이언트. anon 키를 쓰므로 이 클라이언트로는 읽기만 됩니다.
 * 쓰기는 RLS에서 전부 막혀 있고, adminApi.js를 통해 서버로 보냅니다.
 */
export const supabase = USE_SUPABASE
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false },
    })
  : null;
