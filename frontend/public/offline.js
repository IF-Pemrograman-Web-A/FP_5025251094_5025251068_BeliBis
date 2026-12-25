// BeliBis offline kit (A1 — Offline-capability).
// Dipasang di index.html SEBELUM main.jsx (script klasik, bukan module) supaya
// patch fetch sudah terpasang sebelum aplikasi mengirim request pertamanya.
//
// Isi:
//   1. Registrasi service worker (/sw.js)
//   2. Antrean mutasi offline: kalau POST/PUT/DELETE gagal karena tidak ada
//      koneksi, request-nya disimpan ke IndexedDB ("nilai penuh A1": data yang
//      dibuat saat offline disimpan di IndexedDB, lalu disinkronkan). Begitu
//      koneksi kembali, antrean dikirim ulang berurutan otomatis.
//
// Buka console untuk memantau:
//   await BeliBisOffline.pending()   ← isi antrean sekarang
//   BeliBisOffline.flush()           ← paksa sinkronisasi sekarang
;(function () {
  'use strict'

  var DB_NAME = 'belibis-offline'
  var STORE = 'pending'

  var OFFLINE_QUEUED_MSG =
    'Tidak ada koneksi — perubahan disimpan di perangkat dan akan disinkronkan otomatis saat online kembali.'
  var OFFLINE_NET_MSG = 'Tidak ada koneksi internet. Periksa lalu coba lagi.'

// ---------------------------------------------------------------- 1. Service worker
  if ('serviceWorker' in navigator) {
    var isLocalhost = ['localhost', '127.0.0.1'].indexOf(location.hostname) !== -1
    if (isLocalhost) {
      navigator.serviceWorker.getRegistrations().then(function (regs) {
        regs.forEach(function (reg) { reg.unregister() })
      })
    } else {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('/sw.js').catch(function (err) {
          console.warn('Service worker gagal didaftarkan:', err)
        })
      })
    }
  }

  // ---------------------------------------------------------------- 2. IndexedDB
  function openDB() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = function () {
        var db = req.result
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true })
        }
      }
      req.onsuccess = function () { resolve(req.result) }
      req.onerror = function () { reject(req.error) }
    })
  }

  function putPending(item) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, 'readwrite')
        t.objectStore(STORE).add(item)
        t.oncomplete = function () { resolve() }
        t.onerror = function () { reject(t.error) }
      })
    })
  }

  function getAllPending() {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, 'readonly')
        var req = t.objectStore(STORE).getAll()
        req.onsuccess = function () { resolve(req.result) }
        req.onerror = function () { reject(req.error) }
      })
    })
  }

  function deletePending(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, 'readwrite')
        t.objectStore(STORE).delete(id)
        t.oncomplete = function () { resolve() }
        t.onerror = function () { reject(t.error) }
      })
    })
  }

  // ---------------------------------------------------------------- 3. Patch fetch
  var originalFetch = window.fetch.bind(window)

  // Path API same-origin: URL yang TIDAK berakhiran file (tidak ada titik di
  // segmen terakhir) — /products/7 = API, /assets/index-abc.js = aset.
  function apiUrl(input) {
    var raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input && input.url
    if (!raw) return null
    try {
      var u = new URL(raw, location.href)
      if (u.origin !== location.origin) return null
      var last = u.pathname.split('/').pop() || ''
      if (last.indexOf('.') !== -1) return null
      return u.pathname + u.search
    } catch (e) {
      return null
    }
  }

  // Headers bisa berupa objek biasa / Headers / array pasangan — seragamkan ke
  // objek biasa supaya aman disimpan di IndexedDB dan dikirim ulang nanti.
  function plainHeaders(h) {
    if (!h) return {}
    if (typeof Headers !== 'undefined' && h instanceof Headers) {
      var o = {}
      h.forEach(function (v, k) { o[k] = v })
      return o
    }
    if (Array.isArray(h)) {
      var o2 = {}
      h.forEach(function (p) { o2[p[0]] = p[1] })
      return o2
    }
    return Object.assign({}, h)
  }

  window.fetch = function (input, init) {
    return originalFetch(input, init).catch(function (err) {
      // Request yang dibatalkan user (AbortError) bukan masalah koneksi — lempar apa adanya
      if (err && err.name === 'AbortError') throw err

      // Hanya URL polos (string/URL) yang aman di-antrekan. Kalau input berupa
      // objek Request, isinya tidak kita baca — lebih baik jujur gagal daripada
      // request ulang dengan body yang hilang.
      var isPlainUrl = typeof input === 'string' || input instanceof URL
      var path = isPlainUrl ? apiUrl(input) : null
      var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase()
      var body = init ? init.body : null

      // Hanya mutasi (bukan GET/HEAD) yang bisa "dibuat offline".
      // Body harus string (JSON) atau kosong; FormData tidak bisa diserialisasi,
      // jadi upload gambar tetap butuh koneksi — jujur gagal, tidak di-antrekan.
      if (path && method !== 'GET' && method !== 'HEAD' && (typeof body === 'string' || body == null)) {
        return putPending({
          url: path,
          method: method,
          headers: plainHeaders(init && init.headers),
          body: body,
          createdAt: Date.now(),
        }).then(function () {
          window.dispatchEvent(new CustomEvent('belibis:offline-queued'))
          var queued = new Error(OFFLINE_QUEUED_MSG)
          queued.name = 'OfflineQueuedError'
          throw queued
        })
      }

      var netErr = new Error(OFFLINE_NET_MSG)
      netErr.name = 'NetworkError'
      netErr.cause = err
      throw netErr
    })
  }

  // ---------------------------------------------------------------- 4. Sinkronisasi
  // Kirim ulang antrean BERURUTAN (id menaik = urutan asli user). Berhenti di
  // tengah kalau koneksi putus lagi — sisa antrean tetap tersimpan.
  // Guard `flushing`: event `online` bisa datang bersamaan dengan pemeriksaan
  // saat halaman dibuka — tanpa guard, antrean yang sama bisa terkirim dua kali.
  var flushing = false
  function flush() {
    if (flushing) return Promise.resolve(0)
    flushing = true
    return getAllPending()
      .then(function (items) {
        if (!items.length) return 0
        items.sort(function (a, b) { return a.id - b.id })

        var synced = 0
        var stopped = false
        var chain = Promise.resolve()

        items.forEach(function (item) {
          chain = chain.then(function () {
            if (stopped) return
            return originalFetch(item.url, {
              method: item.method,
              headers: item.headers,
              body: item.body == null ? undefined : item.body,
              credentials: 'include',
            })
              .then(function (res) {
                // Server sudah merespons — entah menerima (2xx) atau menolak
                // (4xx/5xx, mis. sesi habis). Tolakan tidak diulang terus-terusan;
                // cukup buang dari antrean supaya tidak loop selamanya.
                return deletePending(item.id).then(function () {
                  if (res.ok) synced++
                })
              })
              .catch(function () {
                stopped = true // masih offline → berhenti, antrean dipertahankan
              })
          })
        })

        return chain.then(function () {
          if (synced > 0) {
            // Muat ulang supaya semua state aplikasi (badge keranjang, daftar
            // pesanan, stok) membaca data terbaru yang baru tersinkron dari server.
            setTimeout(function () { location.reload() }, 1000)
          }
          return synced
        })
      })
      .catch(function (err) {
        console.warn('Sinkronisasi offline gagal:', err)
        return 0
      })
      .then(function (n) {
        flushing = false
        return n
      })
  }

  // Otomatis jalan saat: (a) koneksi pulih, (b) halaman dibuka sementara
  // antrean masih ada dari sesi sebelumnya.
  window.addEventListener('online', function () { flush() })
  setTimeout(function () { flush() }, 2500)

  // Pintu masuk untuk debugging / pengecekan manual (console browser)
  window.BeliBisOffline = {
    pending: getAllPending,
    flush: flush,
    dbName: DB_NAME,
  }
})()
