import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { t2api } from '../api/t2'
import ProductForm from '../components/ProductForm'
import ProductImage from '../components/ProductImage'
import CategoryManager from '../components/CategoryManager'
import AdminOrders from '../components/AdminOrders'
import { rupiah } from '../utils/format'

// Halaman ini dibungkus <ProtectedRoute role="admin"> di App.jsx, jadi di sini user pasti admin.
// T2 membagi admin jadi tiga tab: Produk (CRUD + ubah), Kategori (CRUD), dan Pesanan.
export default function AdminPage() {
  const [tab, setTab] = useState('produk') // 'produk' | 'kategori' | 'pesanan'
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState(null) // { type: 'ok' | 'err', text }
  const [confirmId, setConfirmId] = useState(null) // id produk yang sedang menunggu "Ya, hapus"
  const [editing, setEditing] = useState(null) // produk yang sedang diubah (null = mode tambah)

  // Pola "version counter": untuk memuat ulang daftar, cukup naikkan angka ini. Ia ada di
  // dependency useEffect, jadi efek (fetch) otomatis jalan lagi. Lebih sederhana daripada
  // memanggil fungsi fetch dari banyak tempat, dan tetap aman dari hasil fetch yang telat
  // (flag `ignore`).
  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)

  // Mengganti `key` pada <ProductForm> membuat React membuangnya dan membuat form baru.
  // Dipakai untuk (a) mengosongkan form setelah sukses dan (b) mengisi ulang form saat
  // user memilih produk berbeda untuk diedit.
  const [formKey, setFormKey] = useState(0)

  useEffect(() => {
    let ignore = false
    Promise.all([
      // limit besar: admin butuh melihat SEMUA produk, bukan satu halaman 12 produk
      api.getProducts({ limit: 1000 }),
      api.getCategories(),
    ])
      .then(([p, c]) => {
        if (ignore) return
        setProducts(p.items)
        setCategories(c)
      })
      .catch((err) => { if (!ignore) setMsg({ type: 'err', text: err.message }) })
      .finally(() => { if (!ignore) setLoading(false) })
    return () => { ignore = true }
  }, [version])

  // onSubmit untuk ProductForm saat mode tambah. Kalau createProduct melempar error,
  // ProductForm yang menangkap dan menampilkannya di dalam form, jadi di sini tidak
  // perlu try/catch.
  async function create(data) {
    await api.createProduct(data)
    setMsg({ type: 'ok', text: `Produk “${data.name}” ditambahkan.` })
    setFormKey((k) => k + 1)
    reload()
  }

  // onSubmit saat mode ubah — polanya sama dengan create, endpoint-nya PUT /products/:id.
  async function update(data) {
    await t2api.updateProduct(editing.id, data)
    setMsg({ type: 'ok', text: `Produk “${data.name}” diperbarui.` })
    stopEdit()
    reload()
  }

  // Klik "Ubah" di daftar: isi form diganti produk itu, lalu scroll ke form
  // (di HP daftar ada di bawah form, jadi user perlu diantar ke atas).
  function startEdit(p) {
    setEditing(p)
    setFormKey((k) => k + 1)
    setTab('produk')
    requestAnimationFrame(() =>
      document.getElementById('product-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    )
  }

  // Keluar dari mode ubah → form kembali jadi "Tambah produk" yang kosong.
  function stopEdit() {
    setEditing(null)
    setFormKey((k) => k + 1)
  }

  async function remove(p) {
    try {
      await api.deleteProduct(p.id)
      setMsg({ type: 'ok', text: `Produk “${p.name}” dihapus.` })
      reload()
    } catch (err) {
      // Contoh: 409 kalau produk sudah pernah dipesan (order_items memakai ON DELETE RESTRICT)
      setMsg({ type: 'err', text: err.message })
    } finally {
      setConfirmId(null)
    }
  }

  const tabs = [
    { id: 'produk', label: 'Produk' },
    { id: 'kategori', label: 'Kategori' },
    { id: 'pesanan', label: 'Pesanan' },
  ]

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Kelola toko</h1>

      {/* Tab: aria-pressed memberi tahu screen reader tab mana yang sedang aktif */}
      <nav aria-label="Bagian admin" className="flex flex-wrap gap-2 mb-6">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            aria-pressed={tab === t.id}
            className={`h-10 px-5 rounded-2xl text-sm font-bold hover:brightness-95 ${
              tab === t.id ? 'bg-brand' : 'bg-soft'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* Pesan dari aksi tab Produk. Tab Kategori & Pesanan punya pesan sendiri
          di dalam komponennya, jadi banner ini hanya tampil saat tab Produk. */}
      {msg && tab === 'produk' && (
        <p role="status" className="bg-soft px-4 py-3 mb-6 text-sm">{msg.text}</p>
      )}

      {tab === 'produk' && (
        /* HP: form di atas, daftar di bawah. lg+: dua kolom, form lebar tetap 22rem. */
        <div className="grid lg:grid-cols-[22rem_1fr] gap-6 items-start">
          <div id="product-form" className="scroll-mt-28">
            <ProductForm
              key={formKey}
              initial={editing}
              categories={categories}
              onSubmit={editing ? update : create}
              onCancel={editing ? stopEdit : undefined}
            />
          </div>

          <section>
            <h2 className="text-xl font-bold mb-4">Daftar produk ({products.length})</h2>

            {loading ? (
              <p className="py-10 text-center">Memuat…</p>
            ) : products.length === 0 ? (
              <p className="bg-soft p-10 text-center">Belum ada produk.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {products.map((p) => (
                  <li key={p.id} className="bg-soft p-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <ProductImage path={p.image_path} alt={p.name} className="size-14 shrink-0" />

                    <div className="flex-1 min-w-40">
                      <Link to={`/products/${p.id}`} className="font-medium hover:underline">
                        {p.name}
                      </Link>
                      <p className="text-xs">
                        {p.category_name} · {rupiah(p.price)} · stok {p.stock}
                      </p>
                    </div>

                    <button onClick={() => startEdit(p)} className="text-sm underline">Ubah</button>

                    {/* Konfirmasi dua langkah di tempat: klik pertama hanya mengganti tombol,
                        penghapusan baru terjadi di klik kedua. Mencegah salah pencet. */}
                    {confirmId === p.id ? (
                      <div className="flex items-center gap-3 text-sm">
                        <button onClick={() => remove(p)} className="font-bold underline">Ya, hapus</button>
                        <button onClick={() => setConfirmId(null)} className="underline">Batal</button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirmId(p.id)} className="text-sm underline">Hapus</button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === 'kategori' && <CategoryManager />}
      {tab === 'pesanan' && <AdminOrders />}
    </div>
  )
}
