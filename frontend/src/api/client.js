// Alamat backend. Isi lewat file frontend/.env:   VITE_API_URL=http://localhost:3000
// Kalau KOSONG, frontend otomatis pakai data palsu (mock.js) supaya halaman bisa dicoba
// tanpa backend. Begitu backend siap, isi .env lalu restart `npm run dev`.
const BASE = import.meta.env.VITE_API_URL ?? ''
export const USE_MOCK = !import.meta.env.VITE_API_URL

// products.image_path di database cuma path relatif (mis. "uploads/bus1.jpg").
// Di browser harus jadi URL lengkap ke server backend.
export function imageUrl(path) {
  if (!path) return null
  if (/^https?:\/\//.test(path)) return path
  return `${BASE}/${path.replace(/^\/+/, '')}`
}

// Pembungkus fetch: pasang header JSON + token login, lempar Error kalau status bukan 2xx.
// Error.message diambil dari { message } di body response backend, jadi bisa langsung
// ditampilkan ke user ("Email atau password salah", dst).
export async function request(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token')
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.message ?? `Terjadi kesalahan (${res.status})`)
  return data
}
