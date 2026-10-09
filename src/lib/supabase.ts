import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error('❌ متغيرات البيئة VITE_SUPABASE_URL و VITE_SUPABASE_KEY غير معرّفة في ملف .env')
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)