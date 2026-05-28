import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseKey)

export type SiteSettings = { key: string; value: string }
export type Category = { id: string; name: string; slug: string; label: string; enabled: boolean; sort_order: number }
export type Brand = { id: string; name: string; logo_url?: string; enabled: boolean }
export type Product = {
  id: string
  name: string
  brand_id: string
  category_id: string
  price: number
  sale_price?: number
  badge?: string
  image_url?: string
  model_3d_url?: string
  visible: boolean
  description?: string
  brands?: Brand
  categories?: Category
}
