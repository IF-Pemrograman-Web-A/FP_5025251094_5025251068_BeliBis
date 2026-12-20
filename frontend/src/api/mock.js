// DATA PALSU untuk development tanpa backend (aktif kalau VITE_API_URL kosong).
// Fungsinya sama persis dengan `real` di api/index.js, jadi halaman tidak bisa membedakan.
// Disimpan di localStorage supaya akun & keranjang bertahan saat refresh.
// CATATAN: password di sini plaintext HANYA karena ini mock. Backend asli harus hash (bcrypt/argon2).

const wait = (v) => new Promise((r) => setTimeout(() => r(v), 150))
const read = (k, d) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d }
}
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v))

const CATEGORIES = [
  { id: 1, name: 'Single Decker' },
  { id: 2, name: 'Double Decker' },
  { id: 3, name: 'Sleeper' },
]

// price sengaja STRING ("1200000000.00") karena driver MySQL biasanya mengirim DECIMAL
// sebagai string. Di UI selalu bungkus dengan Number() sebelum dihitung.
const PRODUCTS = Array.from({ length: 30 }, (_, i) => {
  const c = CATEGORIES[i % 3]
  return {
    id: i + 1,
    name: `${c.name} Seri ${String(i + 1).padStart(2, '0')}`,
    price: `${1200000000 + i * 35000000}.00`,
    description:
      'Bis dengan kabin luas, AC dingin, kursi reclining dan bagasi besar. Cocok untuk armada pariwisata maupun antar kota antar provinsi.',
    stock: i % 7 === 6 ? 0 : 3 + (i % 9), // beberapa produk stok habis
    image_path: '',
    categories_id: c.id,
    category_name: c.name,
  }
})

const userIdFromToken = () => {
  const t = localStorage.getItem('token')
  if (!t?.startsWith('mock-')) throw new Error('Belum login')
  return Number(t.slice(5))
}
const authResult = (u) => ({
  token: `mock-${u.id}`,
  user: { id: u.id, name: u.name, email: u.email, role: u.role },
})

// ---------- auth ----------
export async function login(email, password) {
  const u = read('mock_users', []).find(
    (x) => x.email === email.trim().toLowerCase() && x.password === password
  )
  if (!u) throw new Error('Email atau password salah')
  return wait(authResult(u))
}
export async function register(name, email, password) {
  const users = read('mock_users', [])
  const mail = email.trim().toLowerCase()
  if (users.some((x) => x.email === mail)) throw new Error('Email sudah terdaftar')
  const u = { id: Date.now(), name: name.trim(), email: mail, password, role: 'buyer' }
  write('mock_users', [...users, u])
  return wait(authResult(u))
}
export async function me() {
  const id = userIdFromToken()
  const u = read('mock_users', []).find((x) => x.id === id)
  if (!u) throw new Error('Sesi tidak valid')
  return wait(authResult(u).user)
}

// ---------- katalog ----------
export const getCategories = () =>
  wait(CATEGORIES.map((c) => ({ ...c, product_count: PRODUCTS.filter((p) => p.categories_id === c.id).length })))

export function getProducts({ page = 1, category, limit = 12 } = {}) {
  const list = category ? PRODUCTS.filter((p) => p.categories_id === Number(category)) : PRODUCTS
  const start = (page - 1) * limit
  return wait({
    items: list.slice(start, start + limit),
    totalPages: Math.max(1, Math.ceil(list.length / limit)),
  })
}
export function getProduct(id) {
  const p = PRODUCTS.find((x) => x.id === Number(id))
  return p ? wait(p) : Promise.reject(new Error('Produk tidak ditemukan'))
}

// ---------- cart (tabel cart_items) ----------
const rows = () => read('mock_cart', [])
export function getCart() {
  const uid = userIdFromToken()
  return wait(
    rows()
      .filter((r) => r.users_id === uid)
      .map((r) => {
        const p = PRODUCTS.find((x) => x.id === r.products_id)
        return { id: r.id, quantity: r.quantity, product: p }
      })
  )
}
export function addToCart(productId, quantity) {
  const uid = userIdFromToken()
  const p = PRODUCTS.find((x) => x.id === Number(productId))
  if (!p || p.stock < 1) return Promise.reject(new Error('Stok habis'))
  const all = rows()
  const row = all.find((r) => r.users_id === uid && r.products_id === p.id)
  // meniru UNIQUE(users_id, products_id): baris sudah ada -> jumlah ditambah, bukan baris baru
  if (row) row.quantity = Math.min(p.stock, row.quantity + quantity)
  else all.push({ id: Date.now(), users_id: uid, products_id: p.id, quantity: Math.min(p.stock, quantity) })
  write('mock_cart', all)
  return wait({ ok: true })
}
export function updateCartItem(id, quantity) {
  const all = rows()
  const row = all.find((r) => r.id === id)
  const p = PRODUCTS.find((x) => x.id === row.products_id)
  row.quantity = Math.max(1, Math.min(p.stock, quantity))
  write('mock_cart', all)
  return wait({ ok: true })
}
export function removeCartItem(id) {
  write('mock_cart', rows().filter((r) => r.id !== id))
  return wait({ ok: true })
}

// ---------- order ----------
export async function checkout() {
  const uid = userIdFromToken()
  const mine = await getCart()
  if (!mine.length) throw new Error('Keranjang kosong')
  // price_at_purchase = snapshot harga saat checkout (lihat order_items di schema)
  const total = mine.reduce((s, i) => s + Number(i.product.price) * i.quantity, 0)
  const order = { id: Date.now(), total_price: total.toFixed(2), status: 'pending' }
  write('mock_orders', [...read('mock_orders', []), { ...order, users_id: uid }])
  write('mock_cart', rows().filter((r) => r.users_id !== uid))
  return wait(order)
}
