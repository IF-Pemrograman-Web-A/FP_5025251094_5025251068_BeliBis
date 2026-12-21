// Endpoint tambahan untuk fitur T2 yang belum ada di api utama:
// update produk, CRUD kategori, riwayat pesanan, simulasi bayar, dan kelola pesanan admin.
//
// Dipisah ke file sendiri supaya tidak mengganggu api/client lama — cukup drop-in,
// tidak ada yang perlu diubah di file api lain. Gaya fetch-nya disamakan dengan
// perilaku backend yang sudah ada: sesi memakai cookie, jadi setiap request ikut
// credentials: 'include'.
//
// Daftar endpoint yang harus disediakan backend ada di KONTRAK-API.md.

const BASE = import.meta.env.VITE_API_URL ?? ''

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

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })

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
      `/products?${qs({ page, category, q, min_price: min, max_price: max })}`
    )
    return {
      items: asList(data),
      totalPages: data?.totalPages ?? data?.total_pages ?? 1,
    }
  },

  // Edit produk (form edit ada di AdminPage lewat ProductForm)
  updateProduct: (id, body) => request(`/products/${id}`, { method: 'PUT', body }),

  // Upload gambar produk (R4). Body-nya FormData (multipart), BUKAN JSON —
  // jangan set Content-Type manual, biar browser yang menambahkan boundary.
  // Berhasil → path gambar (format sama dengan products.image_path, mis. "uploads/x.jpg").
  uploadImage: async (file) => {
    const body = new FormData()
    body.append('file', file)
    const res = await fetch(BASE + '/images', {
      method: 'POST',
      credentials: 'include',
      body,
    })
    if (!res.ok) throw new Error(await toMessage(res))
    const data = await res.json()
    if (!data?.path) throw new Error('Server tidak mengembalikan path gambar.')
    return data.path
  },

  // CRUD kategori
  createCategory: (name) => request('/categories', { method: 'POST', body: { name } }),
  updateCategory: (id, name) => request(`/categories/${id}`, { method: 'PUT', body: { name } }),
  deleteCategory: (id) => request(`/categories/${id}`, { method: 'DELETE' }),

  // Riwayat pesanan milik user yang sedang login
  getOrders: () => request('/orders').then(asList),

  // Simulasi bayar: pending → paid + stok berkurang (lihat KONTRAK-API.md)
  payOrder: (id) => request(`/orders/${id}/pay`, { method: 'POST' }),

  // Admin: semua pesanan + ubah status
  adminGetOrders: () => request('/admin/orders').then(asList),
  adminUpdateOrder: (id, body) => request(`/admin/orders/${id}`, { method: 'PATCH', body }),
}
