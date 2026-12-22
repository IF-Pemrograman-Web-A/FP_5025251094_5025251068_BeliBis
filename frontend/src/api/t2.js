// Endpoint tambahan untuk fitur T2 yang belum ada di api utama:
// update produk, CRUD kategori, riwayat pesanan, simulasi bayar, dan kelola pesanan admin.
//
// Dipisah ke file sendiri supaya tidak mengganggu api/client lama — cukup drop-in,
// tidak ada yang perlu diubah di file api lain. Gaya fetch-nya disamakan dengan
// perilaku backend yang sudah ada: sesi memakai cookie, jadi setiap request ikut
// credentials: 'include'.
//
// Daftar endpoint yang harus disediakan backend ada di KONTRAK-API.md.

// VITE_API_URL = ORIGIN backend saja, TANPA /api (mis. http://localhost:8000) —
// sama seperti yang dipakai api/client.js. Prefix /api justru menempel di setiap
// path di bawah, jadi semua request frontend satu suara: /api/products, /api/orders, dst.
// Default '' = same-origin (untuk deploy production / kalau memakai proxy dev server).
// Regex di akhir membuang "/api" yang tidak sengaja ikut ditulis di .env,
// supaya tidak pernah jadi /api/api/....
const RAW = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
const BASE = RAW.replace(/\/api$/, '')

// Bentuk error backend: { message } atau { error } — keduanya dibaca.
async function toMessage(res) {
  let message = `Gagal (${res.status})`
  try {
    const data = await res.json()
    message = data.message ?? data.error ?? message
  } catch {
    /* badan bukan JSON: pakai pesan default */
  }
  return message
}

// HTML dari endpoint API hampir selalu berarti URL-nya nyasar: request jatuh ke
// server frontend (index.html) karena prefix/base tidak cocok dengan api/client.js.
function guard(res, path) {
  const type = res.headers.get('content-type') || ''
  if (type.includes('text/html')) {
    throw new Error(
      `Endpoint ${path} mengembalikan HTML, bukan JSON — kemungkinan base URL API salah. ` +
        'Cocokkan VITE_API_URL (origin saja) dengan yang dipakai api/client.js.'
    )
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })

  guard(res, path)
  if (!res.ok) throw new Error(await toMessage(res))
  return res.status === 204 ? null : res.json()
}

// Bangun query string, lewati nilai kosong supaya URL tetap bersih
// (?category=&q= tidak perlu ikut terkirim).
function qs(params) {
  const u = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') u.set(key, String(value))
  }
  return u.toString()
}

// Sebagian endpoint mengembalikan array langsung, sebagian { items } —
// dinormalkan di sini supaya komponen cukup memakai array.
function asList(data) {
  if (Array.isArray(data)) return data
  return data?.items ?? data?.data ?? []
}

export const t2api = {
  // Daftar produk dengan filter harga (min/max → min_price/max_price di backend).
  // Dipisah dari api.getProducts supaya parameter harga pasti ikut terkirim,
  // berapa pun cara api lama membangun query-nya.
  getProducts: async ({ page = 1, category, q, min, max } = {}) => {
    const data = await request(
      `/api/products?${qs({ page, category, q, min_price: min, max_price: max })}`
    )
    return {
      items: asList(data),
      totalPages: data?.totalPages ?? data?.total_pages ?? 1,
    }
  },

  // Edit produk (form edit ada di AdminPage lewat ProductForm)
  updateProduct: (id, body) => request(`/api/products/${id}`, { method: 'PUT', body }),

  // Upload gambar produk (R4). Body-nya FormData (multipart), BUKAN JSON —
  // jangan set Content-Type manual, biar browser yang menambahkan boundary.
  // Berhasil → path gambar (format sama dengan products.image_path, mis. "uploads/x.jpg").
  uploadImage: async (file) => {
    const body = new FormData()
    body.append('file', file)
    const res = await fetch(BASE + '/api/images', {
      method: 'POST',
      credentials: 'include',
      body,
    })
    guard(res, '/api/images')
    if (!res.ok) throw new Error(await toMessage(res))
    const data = await res.json()
    if (!data?.path) throw new Error('Server tidak mengembalikan path gambar.')
    return data.path
  },

  // CRUD kategori
  createCategory: (name) => request('/api/categories', { method: 'POST', body: { name } }),
  updateCategory: (id, name) => request(`/api/categories/${id}`, { method: 'PUT', body: { name } }),
  deleteCategory: (id) => request(`/api/categories/${id}`, { method: 'DELETE' }),

  // Riwayat pesanan milik user yang sedang login
  getOrders: () => request('/api/orders').then(asList),

  // Simulasi bayar: pending → paid + stok berkurang (lihat KONTRAK-API.md)
  payOrder: (id) => request(`/api/orders/${id}/pay`, { method: 'POST' }),

  // Admin: semua pesanan + ubah status
  adminGetOrders: () => request('/api/admin/orders').then(asList),
  adminUpdateOrder: (id, body) => request(`/api/admin/orders/${id}`, { method: 'PATCH', body }),
}