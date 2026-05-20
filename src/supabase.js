import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing Supabase environment variables.\n" +
      "Copy .env.example to .env and fill in your project URL and anon key.\n" +
      "Find them at: Supabase Dashboard → Project Settings → API"
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
