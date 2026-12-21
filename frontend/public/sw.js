// Service worker BeliBis (A1 — Offline-capability).
//
// Strategi per jenis request (semua same-origin & GET; sisanya dibiarkan default):
//   1. Navigasi (buka halaman)  : network-first → simpan index terbaru → fallback cache
//   2. Aset statis (js/css/gambar): cache-first → isi cache saat pertama diminta
//   3. Katalog (/products, /categories): stale-while-revalidate → katalog tetap
//      terlihat saat offline, tapi selalu diperbarui saat online
//   4. Data pribadi (auth, cart, orders) & mutasi: TIDAK di-cache — biar selalu
//      dari server (privasi + tidak basi). Mutasi saat offline ditangani
//      antrean IndexedDB di offline.js, bukan di sini.
//
// Naikkan VERSION ini tiap deploy besar supaya cache lama dibersihkan otomatis.
// v2: perbaiki cache aset dev + prefix /api di katalog (lihat catatan di bawah).
const VERSION = 'v2'
const SHELL_CACHE = `belibis-shell-${VERSION}`
const STATIC_CACHE = `belibis-static-${VERSION}`
const API_CACHE = `belibis-api-${VERSION}`

// Aplikasi yang sudah di-install harus langsung bisa dibuka walau offline,
// jadi berkas inti ikut disimpan saat SW pertama kali terpasang.
const SHELL = [
  '/',
  '/manifest.webmanifest',
  '/belibis-128.png',
  '/belibis-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()) // aktif tanpa menunggu tab lama ditutup
  )
})

self.addEventListener('activate', (event) => {
  const current = [SHELL_CACHE, STATIC_CACHE, API_CACHE]
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        // Buang semua cache versi lama (nama diawali "belibis-" tapi bukan milik versi ini)
        Promise.all(keys.filter((k) => k.startsWith('belibis-') && !current.includes(k)).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim()) // langsung mengambil alih tab yang sudah terbuka
  )
})

// JS/CSS hasil build (nama ber-hash di /assets/) aman cache-first. Modul dev
// (/src/…) SENGAJA tidak di-cache — kalau ikut, perubahan kode tidak kebaca
// sampai cache dibuang (dulu t2.js lama sempat tersangkut karena ini).
const BUILT_JS = /^\/assets\/.*\.(js|mjs)$/i
const STATIC_EXT = /\.(css|woff2?|png|jpe?g|svg|webp|ico|gif)$/i
// Hanya katalog publik yang di-cache (perhatikan prefix /api — sama dengan
// yang dipakai frontend). /cart, /orders, /auth, /admin sengaja tidak.
const API_GET = /^\/api\/(products|categories)(\/|$)/

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return // mutasi (POST/PUT/DELETE) diteruskan apa adanya

  const url = new URL(req.url)
  if (url.origin !== location.origin) return // font Google dsb. dibiarkan default

  // --- 1. Navigasi: network-first ---
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Simpan index terbaru supaya fallback offline memakai versi terakhir
          const copy = res.clone()
          caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy))
          return res
        })
        // Offline → pakai index yang tersimpan; React Router membaca URL dari situ,
        // jadi /cart atau /products/7 pun tetap "terbuka" (halaman aplikasinya).
        .catch(() => caches.match('/'))
    )
    return
  }

  // --- 2. Aset hasil build (nama file ber-hash) + gambar/font: cache-first ---
  if (BUILT_JS.test(url.pathname) || STATIC_EXT.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              caches.open(STATIC_CACHE).then((cache) => cache.put(req, copy))
            }
            return res
          })
      )
    )
    return
  }

  // --- 3. Katalog: stale-while-revalidate ---
  if (API_GET.test(url.pathname)) {
    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        const hit = await cache.match(req)
        // Satu request jaringan yang dipakai dua arah: jadi isi cache kalau kosong,
        // sekaligus jadi revalidate kalau ada cache lama (stale-while-revalidate)
        const net = fetch(req).then((res) => {
          if (res.ok) cache.put(req, res.clone())
          return res
        }).catch(() => null)
        if (hit) return hit
        // Belum pernah cache & gagal jaringan → error diteruskan ke aplikasi
        return (await net) || Response.error()
      })
    )
    return
  }

  // --- 4. Sisanya (auth/cart/orders/dll): network only ---
})
