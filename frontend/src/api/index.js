import { USE_MOCK, request } from './client'
import * as mock from './mock'

// ===== KONTRAK API yang dipakai frontend =====
// Semua halaman memanggil `api.xxx()` dan TIDAK tahu soal URL. Kalau route backend kamu
// beda, cukup ubah di sini, halaman tidak perlu disentuh.
//
//   POST   /auth/login      {email,password}        -> { token, user:{id,name,email,role} }
//   POST   /auth/register   {name,email,password}   -> { token, user }
//   GET    /auth/me                                 -> user
//   GET    /categories                              -> [{ id, name, product_count }]
//   GET    /products?page=&limit=&category=         -> { items:[product], totalPages }
//   GET    /products/:id                            -> product (+ category_name)
//   GET    /cart                                    -> [{ id, quantity, product:{id,name,price,stock,image_path} }]
//   POST   /cart            {products_id,quantity}  -> tambah; kalau produk sudah ada, JUMLAHNYA DITAMBAH
//                                                      (ON DUPLICATE KEY UPDATE, karena ada UNIQUE users_id+products_id)
//   PATCH  /cart/:id        {quantity}
//   DELETE /cart/:id
//   POST   /orders                                  -> { id, total_price, status }  (dari isi cart, lalu cart dikosongkan)
//
// product = { id, name, price, description, stock, image_path, categories_id, category_name }
const real = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  register: (name, email, password) =>
    request('/auth/register', { method: 'POST', body: { name, email, password } }),
  me: () => request('/auth/me'),

  getCategories: () => request('/categories'),
  getProducts: ({ page = 1, category, limit = 12 } = {}) => {
    const q = new URLSearchParams({ page, limit })
    if (category) q.set('category', category)
    return request(`/products?${q}`)
  },
  getProduct: (id) => request(`/products/${id}`),

  getCart: () => request('/cart'),
  addToCart: (products_id, quantity) =>
    request('/cart', { method: 'POST', body: { products_id, quantity } }),
  updateCartItem: (id, quantity) => request(`/cart/${id}`, { method: 'PATCH', body: { quantity } }),
  removeCartItem: (id) => request(`/cart/${id}`, { method: 'DELETE' }),
  checkout: () => request('/orders', { method: 'POST' }),
}

export const api = USE_MOCK ? mock : real
