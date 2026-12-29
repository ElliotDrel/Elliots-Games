import { createClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { fail, handle } from "@/games/impostor-online/server";

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return fail("Online rooms aren’t set up on this site.", 501);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return handle(req, db, after);
}
