export type Category = {
  id: number
  business_id: number
  name: string
  is_active: boolean
}

export type Product = {
  id: number
  business_id: number
  category_id: number | null
  category: Category | null
  name: string
  price: number
  /** Relative storage path; null bila belum ada gambar. */
  image_path: string | null
  /** URL publik dari backend; null bila belum ada gambar atau public URL belum dikonfigurasi. */
  image_url: string | null
  is_active: boolean
  is_available: boolean
  /** Hanya ada dengan outlet_id; dihitung dari is_available global dan stok outlet (D-39). */
  is_available_at_outlet?: boolean
  /** null = stok tidak dipantau/tanpa batas (D-37). Hanya ada dengan outlet_id. */
  stock_quantity?: number | null
  /** Batas stok menipis; 0 = tanpa peringatan (D-38). Hanya ada dengan outlet_id. */
  low_stock_threshold?: number | null
  /** true bila stok <= batas. Hanya ada dengan outlet_id. */
  low_stock?: boolean
  /** true bila stok 0 dibuat dari menu tanpa stok; habis dibatalkan → tanpa batas. */
  restore_to_unlimited?: boolean | null
}

export type CatalogPage<T> = {
  data: T[]
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}

export type CatalogListParams = {
  page?: number
  per_page?: number
  q?: string
  is_active?: boolean
  is_available?: boolean
  category_id?: number
  outlet_id?: number
}

export type CategoryInput = Pick<Category, 'name' | 'is_active'>

export type ProductInput = Pick<Product, 'name' | 'price' | 'category_id' | 'is_active'>

export type ProductStockInput = {
  outlet_id: number
  quantity: number | null
  low_stock_threshold?: number | null
  reason?: string
  restore_to_unlimited?: boolean
}
