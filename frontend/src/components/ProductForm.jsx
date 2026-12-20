import { useState } from 'react'

const field = 'w-full h-12 bg-main px-4 outline-none focus:ring-2 focus:ring-brand'

// Form tambah produk. Kolomnya mengikuti tabel `products`, termasuk batas panjang dari schema
// (name VARCHAR(100), description VARCHAR(300), image_path VARCHAR(200)): maxLength di sini
// mencegah user mengetik lebih dari yang muat di database.
//
// Komponen ini hanya mengurus FORM-nya. Apa yang terjadi saat disubmit (panggil API, muat ulang
// daftar) ditentukan parent lewat prop onSubmit. Pemisahan "tampilan form" vs "aksi" ini membuat
// form bisa dipakai ulang nanti untuk edit produk.
//   categories : [{id,name}] untuk <select>
//   onSubmit   : async (data) => void. Kalau melempar Error, pesannya tampil di bawah form.
export default function ProductForm({ categories, onSubmit }) {
  // Semua isian disimpan sebagai string, sesuai sifat <input>. Diubah ke angka saat submit.
  const [form, setForm] = useState({
    name: '', categories_id: '', price: '', stock: '0', description: '', image_path: '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await onSubmit({
        ...form,
        name: form.name.trim(),
        price: Number(form.price),
        stock: Number(form.stock),
        categories_id: Number(form.categories_id),
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="bg-soft p-5 flex flex-col gap-4">
      <h2 className="text-xl font-bold">Tambah produk</h2>

      <label className="flex flex-col gap-1 text-sm">
        Nama
        <input className={field} value={form.name} onChange={set('name')} maxLength={100} required />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Kategori
        {/* value '' + disabled: memaksa user memilih, bukan diam-diam memakai kategori pertama */}
        <select className={field} value={form.categories_id} onChange={set('categories_id')} required>
          <option value="" disabled>Pilih kategori…</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-4">
        <label className="flex flex-col gap-1 text-sm">
          Harga (Rp)
          {/* min=0 sejalan dengan CHECK (price >= 0) di schema */}
          <input className={field} type="number" min="0" step="1" value={form.price} onChange={set('price')} required />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Stok
          <input className={field} type="number" min="0" step="1" value={form.stock} onChange={set('stock')} required />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="flex justify-between">
          Deskripsi <span>{form.description.length}/300</span>
        </span>
        <textarea
          className="w-full bg-main px-4 py-3 outline-none focus:ring-2 focus:ring-brand"
          rows={4}
          maxLength={300}
          value={form.description}
          onChange={set('description')}
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Path gambar
        <input
          className={field}
          value={form.image_path}
          onChange={set('image_path')}
          maxLength={200}
          placeholder="uploads/bus1.jpg"
        />
        {/* Backend belum punya endpoint upload file; saat ini yang disimpan hanya teks path. */}
        <span className="text-xs">Opsional. Upload file belum didukung backend.</span>
      </label>

      {error && <p role="alert" className="text-sm bg-header px-3 py-2">{error}</p>}

      <button
        disabled={busy}
        className="h-12 bg-brand rounded-2xl font-bold hover:brightness-95 disabled:opacity-60"
      >
        {busy ? 'Menyimpan…' : 'Tambah produk'}
      </button>
    </form>
  )
}
