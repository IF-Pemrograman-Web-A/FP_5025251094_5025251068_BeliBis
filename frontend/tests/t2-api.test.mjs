// Test klien API BeliBis (src/api/t2.js) — dijalankan tanpa Vite & tanpa
// dependensi: berkasnya dimuat ke dalam vm realm palsu, `import.meta.env`
// diganti variabel tes, dan `export` dilepas. Yang diuji:
//   - pembentukan BASE (trailing slash, suffix /api, env kosong)
//   - query filter produk (nama parameter + parameter kosong dibuang)
//   - normalisasi response (array polos vs { items, totalPages })
//   - pesan error backend ({ message } / { error } / HTML / 204)
//   - upload gambar (FormData, tanpa Content-Type manual)
//
// Jalankan dengan:  node --test tests/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const SOURCE = readFileSync(new URL('../src/api/t2.js', import.meta.url), 'utf8')
  .replace('import.meta.env.VITE_API_URL', 'globalThis.__BASE_ENV__')
  .replace('export const t2api =', 'globalThis.t2api =')

function jsonResponse(body, { ok = true, status = 200, contentType = 'application/json' } = {}) {
  return {
    ok,
    status,
    headers: { get: (name) => (name.toLowerCase() === 'content-type' ? contentType : null) },
    json: async () => body,
  }
}

// Muat salinan baru t2.js tiap test → state (mock fetch, BASE) tidak bocor antar test.
function loadT2({ baseEnv = '', respond } = {}) {
  const calls = []
  const sandbox = {
    console,
    URLSearchParams, // dipakai qs(); di realm vm tidak otomatis ada
    FormData, // dipakai uploadImage()
    __BASE_ENV__: baseEnv,
    fetch(url, init = {}) {
      calls.push({
        url: String(url),
        method: init.method || 'GET',
        headers: init.headers,
        body: init.body,
        credentials: init.credentials,
      })
      if (respond) return Promise.resolve(respond(String(url), init))
      return Promise.resolve(jsonResponse({}))
    },
  }
  vm.runInContext(SOURCE, vm.createContext(sandbox), { filename: 't2.js' })
  return { t2api: sandbox.t2api, calls }
}

// ---------------------------------------------------------------- BASE / env

test('BASE: trailing slash di VITE_API_URL dibuang (tidak jadi //api)', async () => {
  const { t2api, calls } = loadT2({ baseEnv: 'http://localhost:8000/' })
  await t2api.getProducts({ page: 1 })
  assert.equal(calls[0].url, 'http://localhost:8000/api/products?page=1')
})

test('BASE: suffix /api di env tidak bikin /api/api ganda', async () => {
  const { t2api, calls } = loadT2({ baseEnv: 'http://localhost:8000/api' })
  await t2api.getProducts({ page: 1 })
  assert.equal(calls[0].url, 'http://localhost:8000/api/products?page=1')
})

test('BASE: env kosong → path relatif same-origin', async () => {
  const { t2api, calls } = loadT2({ baseEnv: '' })
  await t2api.getProducts({ page: 1 })
  assert.equal(calls[0].url, '/api/products?page=1')
})

// ---------------------------------------------------------------- query produk

test('getProducts: semua filter terkirim dengan nama parameter yang benar', async () => {
  const { t2api, calls } = loadT2()
  await t2api.getProducts({ page: 2, category: 3, q: 'bis tingkat', min: '10000', max: '500000' })
  assert.equal(
    calls[0].url,
    '/api/products?page=2&category_id=3&q=bis+tingkat&min_price=10000&max_price=500000'
  )
})

test('getProducts: parameter kosong (null/kosong/undefined) tidak ikut masuk query', async () => {
  const { t2api, calls } = loadT2()
  await t2api.getProducts({ page: 1, category: null, q: '', min: undefined, max: '' })
  assert.equal(calls[0].url, '/api/products?page=1')
})

// ---------------------------------------------------------------- response

test('getProducts: array polos dari backend dinormalkan jadi { items, totalPages }', async () => {
  const { t2api } = loadT2({ respond: () => jsonResponse([{ id: 1 }, { id: 2 }]) })
  const data = await t2api.getProducts({ page: 1 })
  // Assertion per-field, bukan deepEqual — objek hasilnya dibuat di realm vm
  // (prototype berbeda), jadi deepEqual menolak walau strukturnya identik.
  assert.equal(data.totalPages, 1)
  assert.equal(data.items.length, 2)
  assert.equal(data.items[0].id, 1)
  assert.equal(data.items[1].id, 2)
})

test('getProducts: bentuk { items, totalPages } dipakai apa adanya', async () => {
  const { t2api } = loadT2({ respond: () => jsonResponse({ items: [{ id: 9 }], totalPages: 4 }) })
  const data = await t2api.getProducts({ page: 1 })
  assert.equal(data.totalPages, 4)
  assert.equal(data.items.length, 1)
})

// ---------------------------------------------------------------- error

test('error backend ber-field error → pesannya dilempar ke UI', async () => {
  const { t2api } = loadT2({
    respond: () => jsonResponse({ error: 'Products endpoint not found.' }, { ok: false, status: 404 }),
  })
  await assert.rejects(t2api.getProducts({ page: 1 }), /Products endpoint not found\./)
})

test('error backend ber-field message → pesannya dilempar ke UI', async () => {
  const { t2api } = loadT2({
    respond: () =>
      jsonResponse({ message: 'Valid name and non-negative price are required.' }, { ok: false, status: 422 }),
  })
  await assert.rejects(t2api.getProducts({ page: 1 }), /Valid name and non-negative price/)
})

test('balasan HTML (URL nyasar) → guard melempar pesan yang jelas, bukan error JSON', async () => {
  const { t2api } = loadT2({
    respond: () => jsonResponse('<!doctype html><html></html>', { contentType: 'text/html' }),
  })
  await assert.rejects(t2api.getProducts({ page: 1 }), /mengembalikan HTML/)
})

test('DELETE yang balas 204 → resolve null (bukan error parse)', async () => {
  const { t2api, calls } = loadT2({ respond: () => jsonResponse(null, { status: 204 }) })
  const result = await t2api.deleteCategory(9)
  assert.equal(result, null)
  assert.equal(calls[0].url, '/api/categories/9')
  assert.equal(calls[0].method, 'DELETE')
})

// ---------------------------------------------------------------- pesanan & admin

test('payOrder: POST /api/orders/:id/pay (simulasi bayar)', async () => {
  const { t2api, calls } = loadT2({ respond: () => jsonResponse({ id: 12, status: 'paid' }) })
  const order = await t2api.payOrder(12)
  assert.equal(calls[0].url, '/api/orders/12/pay')
  assert.equal(calls[0].method, 'POST')
  assert.equal(order.status, 'paid')
})

test('adminUpdateOrder: PATCH dengan body status JSON', async () => {
  const { t2api, calls } = loadT2()
  await t2api.adminUpdateOrder(3, { status: 'paid' })
  assert.equal(calls[0].url, '/api/admin/orders/3')
  assert.equal(calls[0].method, 'PATCH')
  assert.equal(calls[0].body, '{"status":"paid"}')
  assert.equal(calls[0].headers['Content-Type'], 'application/json')
})

// ---------------------------------------------------------------- upload gambar (R4)

test('uploadImage: kirim FormData TANPA Content-Type manual (biar browser pasang boundary)', async () => {
  let sent
  const { t2api } = loadT2({
    respond: (url, init) => {
      sent = init
      return jsonResponse({ path: 'uploads/foto-baru.jpg' })
    },
  })
  const path = await t2api.uploadImage({ name: 'x.png' })
  assert.equal(path, 'uploads/foto-baru.jpg')
  assert.ok(sent.body instanceof FormData)
  assert.equal(sent.headers, undefined)
  assert.equal(sent.credentials, 'include')
})

test('uploadImage: response tanpa field path → error yang jelas', async () => {
  const { t2api } = loadT2({ respond: () => jsonResponse({ ok: true }) })
  await assert.rejects(t2api.uploadImage({}), /tidak mengembalikan path/)
})

// ---------------------------------------------------------------- sesi

test('semua request membawa credentials: include (sesi cookie)', async () => {
  const { t2api, calls } = loadT2()
  await t2api.getOrders()
  await t2api.createCategory('Promo')
  assert.equal(calls[0].credentials, 'include')
  assert.equal(calls[1].credentials, 'include')
})
