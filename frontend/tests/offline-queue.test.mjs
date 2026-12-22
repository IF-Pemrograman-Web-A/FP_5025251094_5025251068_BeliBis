// Test antrean offline BeliBis (public/offline.js) — dijalankan tanpa browser:
// skrip dimuat di dalam vm realm palsu yang menyediakan window, indexedDB,
// fetch, dll. versi tiruan.
//
// Jalankan dengan:  node --test tests/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const SCRIPT = readFileSync(new URL('../public/offline.js', import.meta.url), 'utf8')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Muat salinan baru offline.js tiap test → tidak ada state antrean yang bocor antar test.
function loadKit() {
  const store = new Map()
  let auto = 0
  const fetchCalls = []
  const listeners = new Map()
  const dispatched = []
  let online = false
  let failNext = false // untuk simulasi koneksi putus di tengah flush
  let rejectWith = null // untuk simulasi server menolak (4xx/5xx)

  const fakeIDB = {
    open() {
      const req = {}
      setTimeout(() => {
        req.result = {
          objectStoreNames: { contains: () => true },
          createObjectStore() {},
          transaction() {
            const t = { oncomplete: null, onerror: null }
            const ops = []
            t.objectStore = () => ({
              add(item) {
                ops.push(() => {
                  const id = ++auto
                  store.set(id, { ...item, id })
                })
              },
              getAll() {
                const r = {}
                ops.push(() => {
                  r.result = [...store.values()]
                  setTimeout(() => r.onsuccess && r.onsuccess(), 0)
                })
                return r
              },
              delete(id) {
                ops.push(() => store.delete(id))
              },
            })
            setTimeout(() => {
              try {
                ops.forEach((op) => op())
                if (t.oncomplete) t.oncomplete()
              } catch (e) {
                if (t.onerror) t.onerror(e)
              }
            }, 0)
            return t
          },
        }
        if (req.onupgradeneeded) req.onupgradeneeded()
        if (req.onsuccess) req.onsuccess()
      }, 0)
      return req
    },
  }

  const sandbox = {
    URL, // built-in Node — di realm vm tidak otomatis ada
    console,
    // Timer dipercepat supaya test tidak menunggu 1–2 detik asli
    setTimeout: (fn, ms) => setTimeout(fn, Math.min(ms, 20)),
    clearTimeout,
    location: {
      href: 'http://localhost/',
      // Catatan: origin TIDAK punya slash akhir — persis seperti browser asli
      origin: 'http://localhost',
      reloads: 0,
      reload() {
        this.reloads += 1
      },
    },
    navigator: {}, // tanpa serviceWorker → registrasi SW dilewati
    Headers: class Headers {
      constructor(init) {
        this._m = new Map(Object.entries(init || {}))
      }
      forEach(fn) {
        for (const [k, v] of this._m) fn(v, k)
      }
    },
    CustomEvent: class CustomEvent {
      constructor(type, opts) {
        this.type = type
        this.detail = opts?.detail
      }
    },
    indexedDB: fakeIDB,
  }

  sandbox.window = {
    addEventListener(type, fn) {
      listeners.set(type, fn)
    },
    dispatchEvent(ev) {
      dispatched.push(ev.type)
      return true
    },
    // fetch palsu: meniru fetch browser sungguhan — network error = reject TypeError
    fetch(input, init = {}) {
      fetchCalls.push({ url: String(input), method: init.method || 'GET', body: init.body, headers: init.headers })
      if (failNext) {
        failNext = false
        return Promise.reject(new TypeError('Failed to fetch'))
      }
      if (!online) return Promise.reject(new TypeError('Failed to fetch'))
      if (rejectWith) return Promise.resolve({ ok: false, status: rejectWith })
      return Promise.resolve({ ok: true, status: 200 })
    },
  }

  const ctx = vm.createContext(sandbox)
  vm.runInContext(SCRIPT, ctx, { filename: 'offline.js' })

  // Tunggu "boot flush" pertama (dijadwalkan saat skrip dimuat) selesai dulu,
  // supaya tidak balapan dengan isi test.
  return sleep(50).then(() => ({
    kit: sandbox.window.BeliBisOffline,
    window: sandbox.window,
    location: sandbox.location,
    fetchCalls,
    dispatched,
    listeners,
    setOnline: (v) => { online = v },
    setFailNext: () => { failNext = true },
    setRejectWith: (s) => { rejectWith = s },
    queued: () => [...store.values()],
  }))
}

const post = (url, body) =>
  window.fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

test('mutasi saat offline disimpan ke IndexedDB, bukan hilang', async () => {
  const k = await loadKit()
  k.setOnline(false)

  await assert.rejects(
    k.window.fetch('/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"products_id":7}' }),
    (err) => {
      assert.equal(err.name, 'OfflineQueuedError')
      assert.match(err.message, /disimpan di perangkat/)
      return true
    }
  )

  const pending = await k.kit.pending()
  assert.equal(pending.length, 1)
  assert.equal(pending[0].url, '/cart')
  assert.equal(pending[0].method, 'POST')
  assert.equal(pending[0].body, '{"products_id":7}')
  assert.equal(pending[0].headers['Content-Type'], 'application/json')
  assert.ok(k.dispatched.includes('belibis:offline-queued'))
})

test('GET saat offline TIDAK di-antrekan (hanya mutasi yang bisa dibuat offline)', async () => {
  const k = await loadKit()
  k.setOnline(false)

  await assert.rejects(
    k.window.fetch('/products?page=1'),
    (err) => {
      assert.equal(err.name, 'NetworkError')
      assert.match(err.message, /Tidak ada koneksi/)
      return true
    }
  )
  assert.equal((await k.kit.pending()).length, 0)
})

test('mutasi ke file statis (ada titik di path) tidak di-antrekan', async () => {
  const k = await loadKit()
  k.setOnline(false)

  await assert.rejects(
    k.window.fetch('/uploads/foto.png', { method: 'DELETE' }),
    (err) => err.name === 'NetworkError'
  )
  assert.equal((await k.kit.pending()).length, 0)
})

test('kembali online → antrean disinkronkan berurutan lalu halaman dimuat ulang', async () => {
  const k = await loadKit()
  k.setOnline(false)

  // Dua mutasi offline: urutan user harus terjaga (cart dulu, baru checkout).
  // Request yang masuk antrean memang menolak ke UI (dengan pesan "disimpan…").
  const expectQueued = (p) =>
    assert.rejects(p, (err) => err.name === 'OfflineQueuedError')
  await expectQueued(k.window.fetch('/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"products_id":1}' }))
  await expectQueued(k.window.fetch('/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }))
  assert.equal((await k.kit.pending()).length, 2)

  // Buang catatan percobaan gagal tadi — yang dihitung hanya replay saat flush
  k.fetchCalls.length = 0
  k.setOnline(true)
  const synced = await k.kit.flush()

  assert.equal(synced, 2)
  assert.equal((await k.kit.pending()).length, 0)

  // Replay memakai request asli, berurutan, dengan credentials sesi
  const replays = k.fetchCalls.filter((c) => c.url === '/cart' || c.url === '/checkout')
  assert.deepEqual(replays.map((c) => c.url), ['/cart', '/checkout'])
  assert.equal(replays[0].method, 'POST')
  assert.equal(replays[0].body, '{"products_id":1}')

  await sleep(60) // reload dijadwalkan ±1 detik (dipercepat jadi 20ms di test)
  assert.equal(k.location.reloads, 1)
})

test('koneksi putus di tengah flush → sisa antrean tetap tersimpan', async () => {
  const k = await loadKit()
  k.setOnline(false)
  const expectQueued = (p) => assert.rejects(p, (err) => err.name === 'OfflineQueuedError')
  await expectQueued(k.window.fetch('/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"a":1}' }))
  await expectQueued(k.window.fetch('/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"a":2}' }))

  k.setOnline(true)
  k.setFailNext() // request pertama saat flush gagal lagi (mis. sinyal hilang)
  const synced = await k.kit.flush()

  assert.equal(synced, 0)
  assert.equal((await k.kit.pending()).length, 2, 'antrean tidak boleh hilang')
  await sleep(60)
  assert.equal(k.location.reloads, 0, 'tidak reload kalau belum ada yang tersinkron')
})

test('server menolak (4xx) → dibuang dari antrean supaya tidak loop, tanpa reload', async () => {
  const k = await loadKit()
  k.setOnline(false)
  await assert.rejects(
    k.window.fetch('/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    (err) => err.name === 'OfflineQueuedError'
  )

  k.setOnline(true)
  k.setRejectWith(401) // mis. sesi habis
  const synced = await k.kit.flush()

  assert.equal(synced, 0)
  assert.equal((await k.kit.pending()).length, 0, 'tolakan server tidak diulang terus')
  await sleep(60)
  assert.equal(k.location.reloads, 0)
})

test('event online terdaftar (pemicu sinkronisasi otomatis)', async () => {
  const k = await loadKit()
  assert.ok(k.listeners.has('online'), 'offline.js harus mendengarkan event online')
  assert.equal(typeof k.kit.flush, 'function')
  assert.equal(typeof k.kit.pending, 'function')
})
