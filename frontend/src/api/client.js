// Alamat backend PHP. Isi lewat frontend/.env:
//     VITE_API_URL=http://localhost:8000
// Kalau KOSONG, frontend memakai data palsu (mock.js) supaya halaman bisa dicoba tanpa backend.
// Ubah .env lalu RESTART `npm run dev` (Vite hanya membaca .env saat start).
const BASE = import.meta.env.VITE_API_URL ?? ''
export const USE_MOCK = !import.meta.env.VITE_API_URL

// products.image_path di database cuma path relatif (mis. "uploads/bus1.jpg").
// Di browser harus jadi URL lengkap ke server backend.
export function imageUrl(path) {
  if (!path) return null
  if (/^https?:\/\//.test(path)) return path
  return `${BASE}/${path.replace(/^\/+/, '')}`
}

// Pembungkus fetch untuk backend PHP:
//  - credentials: 'include'  -> browser mengirim & menyimpan COOKIE SESI (PHPSESSID).
//    Backend memakai $_SESSION, bukan token, jadi tanpa ini login tidak "menempel":
//    setiap request dianggap tamu baru dan /auth/me selalu 401.
//  - Backend membalas error sebagai { "error": "..." }, jadi pesan diambil dari situ.
//  - Content-Type hanya dipasang kalau ada body, supaya GET tetap "simple request"
//    (tidak memicu preflight OPTIONS ekstra).
export async function request(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(BASE + path, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body && JSON.stringify(body),
    })
  } catch {
    // fetch hanya melempar kalau jaringan gagal total (server mati, CORS ditolak, dst.)
    throw new Error('Tidak bisa terhubung ke server')
  }
  // Kalau PHP crash (fatal error), balasannya HTML, bukan JSON -> data = null
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error ?? data?.message ?? `Terjadi kesalahan (${res.status})`)
  return data
}
