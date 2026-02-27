import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase credentials not found. Please provide them to connect to your database.');
}

export const supabase = createClient(
  supabaseUrl || 'https://brufbvubsrvoyzlenxqk.supabase.co',
  supabaseAnonKey || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJydWZidnVic3J2b3l6bGVueHFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIxNTUxOTQsImV4cCI6MjA4NzczMTE5NH0.gR5-uoyYvb-tvXG-m1wDs7y_qNirm9Xc42GTXsNfOrA'
);
