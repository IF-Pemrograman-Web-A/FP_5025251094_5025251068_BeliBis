import { USE_MOCK, request } from './client'
import * as mock from './mock'

// ===== KONTRAK API =====
// Semua halaman memanggil `api.xxx()` dan TIDAK tahu soal URL/format backend.
// Kalau backend berubah, cukup sesuaikan file ini.
//
// SUDAH ADA di backend (dibaca dari backend/src):
//   POST /api/auth/register {name,email,password} -> user {id,name,email,role}   (201, sesi dibuat)
//   POST /api/auth/login    {email,password}      -> user                        (sesi dibuat)
//   POST /api/auth/logout                         -> {message}
//   GET  /api/auth/me                             -> user (401 kalau belum login)
//   GET  /api/products?category_id=&q=&min_price=&max_price=  -> [product]  (ARRAY, tanpa paginasi)
//   GET  /api/products/:id                        -> product (404 kalau tidak ada)
//   POST   /api/products {name,price,description,stock,image_path,categories_id}  -> product (201)  [ADMIN]
//   DELETE /api/products/:id                      -> {message}  (409 kalau produk sudah pernah dipesan)  [ADMIN]
//   product = { id, name, price, description, stock, image_path, categories_id, category_name, ... }
//   error  = { "error": "..." } dengan status 4xx/5xx
//
// BELUM ADA di backend (router sudah mendaftarkan, filenya belum ada) -> lihat API-kontrak-frontend.md:
//   /api/categories, /api/cart, /api/orders
//
// Autentikasi = cookie sesi PHP (bukan token); lihat credentials: 'include' di client.js.

// Backend mengembalikan SEMUA produk sekaligus, jadi halaman dipotong di sini.
// Cukup untuk ratusan produk; kalau katalog membesar, minta backend menambah ?page=&limit=
// lalu hapus fungsi ini (cabang `Array.isArray` di bawah otomatis ikut memakai hasil server).
function paginate(list, page, limit) {
  return {
    items: list.slice((page - 1) * limit, page * limit),
    totalPages: Math.max(1, Math.ceil(list.length / limit)),
  }
}

const real = {
  // ---------- auth ----------
  login: (email, password) => request('/api/auth/login', { method: 'POST', body: { email, password } }),
  register: (name, email, password) =>
    request('/api/auth/register', { method: 'POST', body: { name, email, password } }),
  me: () => request('/api/auth/me'),
  logout: () => request('/api/auth/logout', { method: 'POST' }),

  // ---------- katalog ----------
  async getProducts({ page = 1, category, q: keyword, limit = 12 } = {}) {
    const q = new URLSearchParams()
    if (category) q.set('category_id', category) // nama parameter di backend: category_id
    if (keyword) q.set('q', keyword) // backend: name LIKE %q% OR description LIKE %q%
    const qs = q.toString()
    const res = await request(`/api/products${qs ? `?${qs}` : ''}`)
    return Array.isArray(res) ? paginate(res, page, limit) : res
  },
  getProduct: (id) => request(`/api/products/${id}`),

  // ---------- admin (backend: requireAdmin(), selain admin dibalas 403) ----------
  // Belum ada endpoint EDIT (PUT/PATCH) dan upload gambar di backend.
  createProduct: (data) => request('/api/products', { method: 'POST', body: data }),
  deleteProduct: (id) => request(`/api/products/${id}`, { method: 'DELETE' }),

  // Sidebar butuh kategori + jumlah produk. /api/categories belum ada, jadi:
  //  - kalau endpoint ada -> pakai daftarnya (semua kategori, termasuk yang kosong)
  //  - kalau gagal       -> susun dari daftar produk (hanya kategori yang punya produk)
  // Jumlah produk dihitung di sini kalau backend tidak mengirim `product_count`.
  async getCategories() {
    const [cats, products] = await Promise.all([
      request('/api/categories').catch(() => null),
      request('/api/products'),
    ])
    const counts = {}
    products.forEach((p) => { counts[p.categories_id] = (counts[p.categories_id] ?? 0) + 1 })

    const base = Array.isArray(cats)
      ? cats
      : [...new Map(products.map((p) => [p.categories_id, { id: p.categories_id, name: p.category_name }])).values()]
          .sort((a, b) => a.id - b.id)

    return base.map((c) => ({ ...c, product_count: c.product_count ?? counts[c.id] ?? 0 }))
  },

  // ---------- cart & order (kontrak usulan; menunggu backend) ----------
  getCart: () => request('/api/cart'),
  addToCart: (products_id, quantity) =>
    request('/api/cart', { method: 'POST', body: { products_id, quantity } }),
  updateCartItem: (id, quantity) => request(`/api/cart/${id}`, { method: 'PATCH', body: { quantity } }),
  removeCartItem: (id) => request(`/api/cart/${id}`, { method: 'DELETE' }),
  checkout: () => request('/api/orders', { method: 'POST' }),
}

export const api = USE_MOCK ? mock : real
