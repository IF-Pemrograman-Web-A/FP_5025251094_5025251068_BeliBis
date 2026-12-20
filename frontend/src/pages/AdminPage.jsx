import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import ProductForm from '../components/ProductForm'
import ProductImage from '../components/ProductImage'
import { rupiah } from '../utils/format'

// Halaman ini dibungkus <ProtectedRoute role="admin"> di App.jsx, jadi di sini user pasti admin.
export default function AdminPage() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState(null) // { type: 'ok' | 'err', text }
  const [confirmId, setConfirmId] = useState(null) // id produk yang sedang menunggu "Ya, hapus"

  // Pola "version counter": untuk memuat ulang daftar, cukup naikkan angka ini. Ia ada di
  // dependency useEffect, jadi efek (fetch) otomatis jalan lagi. Lebih sederhana daripada
  // memanggil fungsi fetch dari banyak tempat, dan tetap aman dari hasil fetch yang telat
  // (flag `ignore`).
  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)

  // Mengganti `key` pada <ProductForm> membuat React membuangnya dan membuat form baru yang
  // kosong. Cara termudah mengosongkan form setelah sukses tanpa mereset tiap field satu-satu.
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

  // onSubmit untuk ProductForm. Kalau createProduct melempar error, ProductForm yang
  // menangkap dan menampilkannya di dalam form, jadi di sini tidak perlu try/catch.
  async function create(data) {
    await api.createProduct(data)
    setMsg({ type: 'ok', text: `Produk “${data.name}” ditambahkan.` })
    setFormKey((k) => k + 1)
    reload()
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

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Kelola produk</h1>

      {msg && (
        <p role="status" className="bg-soft px-4 py-3 mb-6 text-sm">{msg.text}</p>
      )}

      {/* HP: form di atas, daftar di bawah. lg+: dua kolom, form lebar tetap 22rem. */}
      <div className="grid lg:grid-cols-[22rem_1fr] gap-6 items-start">
        <ProductForm key={formKey} categories={categories} onSubmit={create} />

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
    </div>
  )
}
