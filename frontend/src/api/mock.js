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
const SEED_PRODUCTS = Array.from({ length: 30 }, (_, i) => {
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

// Katalog disimpan di localStorage supaya produk yang ditambah/dihapus admin bertahan setelah refresh.
const products = () => read('mock_products', SEED_PRODUCTS)

// Akun admin bawaan untuk mencoba halaman admin di mode mock (backend asli: role diisi lewat database).
const ADMIN = { id: 1, name: 'Admin', email: 'admin@belibis.test', password: 'admin123', role: 'admin' }
const allUsers = () => {
  const u = read('mock_users', [])
  return u.some((x) => x.id === ADMIN.id) ? u : [ADMIN, ...u]
}

const userIdFromToken = () => {
  const t = localStorage.getItem('token')
  if (!t?.startsWith('mock-')) throw new Error('Belum login')
  return Number(t.slice(5))
}
// Meniru backend asli: login/register membuat "sesi" dan MENGEMBALIKAN OBJEK USER.
// Di mock, "sesi" = nilai di localStorage (di backend asli itu cookie PHPSESSID).
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role })
const startSession = (u) => {
  localStorage.setItem('token', `mock-${u.id}`)
  return publicUser(u)
}

// ---------- auth ----------
export async function login(email, password) {
  const u = allUsers().find(
    (x) => x.email === email.trim().toLowerCase() && x.password === password
  )
  if (!u) throw new Error('Email atau password salah')
  return wait(startSession(u))
}
export async function register(name, email, password) {
  const users = allUsers()
  const mail = email.trim().toLowerCase()
  if (users.some((x) => x.email === mail)) throw new Error('Email sudah terdaftar')
  const u = { id: Date.now(), name: name.trim(), email: mail, password, role: 'buyer' }
  write('mock_users', [...users, u])
  return wait(startSession(u))
}
export function logout() {
  localStorage.removeItem('token')
  return wait({ message: 'Logged out successfully.' })
}
export async function me() {
  const id = userIdFromToken()
  const u = allUsers().find((x) => x.id === id)
  if (!u) throw new Error('Sesi tidak valid')
  return wait(publicUser(u))
}

// ---------- katalog ----------
export const getCategories = () =>
  wait(CATEGORIES.map((c) => ({ ...c, product_count: products().filter((p) => p.categories_id === c.id).length })))

export function getProducts({ page = 1, category, q, limit = 12 } = {}) {
  let list = category ? products().filter((p) => p.categories_id === Number(category)) : products()
  // meniru backend: name LIKE %q% OR description LIKE %q% (tidak peka huruf besar/kecil)
  if (q) {
    const k = q.toLowerCase()
    list = list.filter((p) => p.name.toLowerCase().includes(k) || p.description.toLowerCase().includes(k))
  }
  const start = (page - 1) * limit
  return wait({
    items: list.slice(start, start + limit),
    totalPages: Math.max(1, Math.ceil(list.length / limit)),
  })
}
export function getProduct(id) {
  const p = products().find((x) => x.id === Number(id))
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
        const p = products().find((x) => x.id === r.products_id)
        return { id: r.id, quantity: r.quantity, product: p }
      })
  )
}
export function addToCart(productId, quantity) {
  const uid = userIdFromToken()
  const p = products().find((x) => x.id === Number(productId))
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
  const p = products().find((x) => x.id === row.products_id)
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

// ---------- admin (meniru requireAdmin() di backend) ----------
function requireAdminMock() {
  let id
  try { id = userIdFromToken() } catch { throw new Error('Unauthorized. Please log in.') }
  const u = allUsers().find((x) => x.id === id)
  if (u?.role !== 'admin') throw new Error('Forbidden. Admin access required.')
}

export async function createProduct(data) {
  requireAdminMock()
  const cat = CATEGORIES.find((c) => c.id === Number(data.categories_id))
  if (!String(data.name ?? '').trim() || !(Number(data.price) >= 0))
    throw new Error('Valid name and non-negative price are required.')
  if (!cat) throw new Error('Invalid categories_id reference.')
  const list = products()
  const p = {
    id: Math.max(0, ...list.map((x) => x.id)) + 1,
    name: data.name.trim(),
    price: Number(data.price).toFixed(2),
    description: data.description ?? '',
    stock: Number(data.stock) || 0,
    image_path: data.image_path ?? '',
    categories_id: cat.id,
    category_name: cat.name,
  }
  write('mock_products', [p, ...list]) // terbaru di atas, seperti ORDER BY created_at DESC
  return wait(p)
}

export async function deleteProduct(id) {
  requireAdminMock()
  const list = products()
  if (!list.some((p) => p.id === Number(id))) throw new Error('Product not found.')
  write('mock_products', list.filter((p) => p.id !== Number(id)))
  // ON DELETE CASCADE di cart_items: baris keranjang yang memuat produk ini ikut hilang
  write('mock_cart', rows().filter((r) => r.products_id !== Number(id)))
  return wait({ message: 'Product deleted.' })
}
