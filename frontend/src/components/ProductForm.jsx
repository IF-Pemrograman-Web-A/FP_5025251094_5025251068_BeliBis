import { useEffect, useState } from 'react'
import { t2api } from '../api/t2'
import ProductImage from './ProductImage'

const field = 'w-full h-12 bg-main px-4 outline-none focus:ring-2 focus:ring-brand'
const fileField =
  'w-full h-12 bg-main px-3 text-sm outline-none focus:ring-2 focus:ring-brand ' +
  'file:mr-3 file:h-8 file:cursor-pointer file:rounded-xl file:border-0 ' +
  'file:bg-brand file:px-4 file:text-xs file:font-bold'

// Aturan validasi gambar — server WAJIB memakai batas yang sama (KONTRAK-API.md, POST /images).
// Kalau mau ubah batasnya, ganti di sini dan di kontrak backend sekalian.
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
const MAX_IMAGE_MB = 1
const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024

// Form tambah / ubah produk. Kolomnya mengikuti tabel `products`, termasuk batas panjang dari schema
// (name VARCHAR(100), description VARCHAR(300)): maxLength di sini mencegah user mengetik
// lebih dari yang muat di database.
//
// Komponen ini hanya mengurus FORM-nya. Apa yang terjadi saat disubmit (panggil API, muat ulang
// daftar) ditentukan parent lewat prop onSubmit. Pemisahan "tampilan form" vs "aksi" ini membuat
// form bisa dipakai ulang untuk edit produk.
//   categories : [{id,name}] untuk <select>
//   onSubmit   : async (data) => void. Kalau melempar Error, pesannya tampil di bawah form.
//   initial    : objek produk → mode UBAH (judul & tombol berubah, isian diisi dari produk).
//                Tidak dikirim → mode TAMBAH seperti sebelumnya.
//   onCancel   : dipanggil tombol Batal (hanya tampil kalau mode ubah).
//
// Gambar (R4): user memilih file → divalidasi (tipe + ukuran) → preview langsung tampil →
// file BARU benar-benar di-upload ke POST /images hanya saat tombol Simpan ditekan.
// Tidak ada upload saat memilih file, jadi file yang dibatalkan tidak menumpuk di server.
export default function ProductForm({ categories, onSubmit, initial = null, onCancel }) {
  const editing = !!initial

  // Gambar yang sudah melekat di produk (mode edit). Disimpan terpisah dari isian lain
  // karena tidak bisa diedit lewat <input> biasa — hanya bisa diganti file baru / dihapus.
  const [currentImage] = useState(() => initial?.image_path ?? '')

  // Semua isian disimpan sebagai string, sesuai sifat <input>. Diubah ke angka saat submit.
  // Isian awal diambil dari `initial` saat mode edit; categories_id bisa berupa angka
  // dari backend, jadi dikonversi ke angka dulu supaya cocok dengan nilai <option>.
  const [form, setForm] = useState(() => {
    if (!editing) return { name: '', categories_id: '', price: '', stock: '0', description: '' }
    const cid = initial.categories_id ?? initial.category_id ?? ''
    return {
      name: initial.name ?? '',
      categories_id: cid === '' ? '' : String(cid),
      price: String(initial.price ?? ''),
      stock: String(initial.stock ?? '0'),
      description: initial.description ?? '',
    }
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // State gambar: file baru (belum di-upload), pratinjau lokal, dan niat menghapus gambar lama
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [imageError, setImageError] = useState('')
  const [removeImage, setRemoveImage] = useState(false)

  // Revoke object URL saat pratinjau diganti/di-unmount — kalau tidak, URL-nya bocor
  // di memori browser selama sesi berlangsung.
  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }
  }, [previewUrl])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  function handleFile(e) {
    const picked = e.target.files?.[0]
    if (!picked) return

    // Validasi sebelum upload: pesan tampil di bawah input (role="alert").
    // e.target.value = '' supaya file yang sama bisa dipilih lagi setelah user menggantinya.
    if (!IMAGE_TYPES.includes(picked.type)) {
      e.target.value = ''
      setFile(null)
      setPreviewUrl('')
      setImageError('Format gambar harus JPG, PNG, WebP, atau GIF.')
      return
    }
    if (picked.size > MAX_IMAGE_BYTES) {
      e.target.value = ''
      setFile(null)
      setPreviewUrl('')
      setImageError(`Ukuran gambar maksimal ${MAX_IMAGE_MB} MB.`)
      return
    }

    setImageError('')
    setRemoveImage(false) // memilih file baru membatalkan niat hapus gambar lama
    setFile(picked)
    setPreviewUrl(URL.createObjectURL(picked))
  }

  function clearImage() {
    // Pratinjau lokal dibuang; URL lama di-revoke oleh cleanup effect di atas.
    setFile(null)
    setPreviewUrl('')
    setImageError('')
    // Kalau ada gambar lama, tandai untuk dihapus saat disimpan
    if (currentImage) setRemoveImage(true)
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      // Gambar hasil submit: file baru > hapus gambar lama > gambar lama tetap
      let image_path = removeImage ? '' : currentImage
      if (file) image_path = await t2api.uploadImage(file)

      await onSubmit({
        ...form,
        name: form.name.trim(),
        price: Number(form.price),
        stock: Number(form.stock),
        categories_id: Number(form.categories_id),
        image_path,
      })
      // Sukses: parent mengganti key/mengosongkan form. Tidak perlu reset state di sini.
    } catch (err) {
      // Gagal upload atau gagal simpan — dua-duanya pesannya tampil di bawah form
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const showCurrent = currentImage && !removeImage && !previewUrl

  return (
    <form onSubmit={submit} className="bg-soft p-5 flex flex-col gap-4">
      <h2 className="text-xl font-bold">{editing ? 'Ubah produk' : 'Tambah produk'}</h2>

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

      {/* --- Gambar (R4): validasi tipe + ukuran, preview, upload saat Simpan --- */}
      <div className="flex gap-4 items-start">
        <div className="w-24 h-24 shrink-0 bg-ph overflow-hidden grid place-items-center">
          {previewUrl ? (
            <img src={previewUrl} alt="Pratinjau gambar baru" className="w-full h-full object-cover" />
          ) : showCurrent ? (
            <ProductImage path={currentImage} alt="Gambar saat ini" className="w-full h-full" />
          ) : (
            <span className="text-xs text-black/50">Tanpa gambar</span>
          )}
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-sm">
            Gambar produk
            <input
              type="file"
              accept={IMAGE_TYPES.join(',')}
              onChange={handleFile}
              className={fileField}
              aria-describedby="gambar-hint"
            />
          </label>
          <span id="gambar-hint" className="text-xs">
            {IMAGE_TYPES.map((t) => t.replace('image/', '').toUpperCase()).join(', ')} · maks {MAX_IMAGE_MB} MB.{' '}
            {showCurrent && 'Pilih file baru untuk mengganti gambar.'}
          </span>

          {removeImage && (
            <p className="text-xs bg-header px-2 py-1">Gambar akan dihapus saat disimpan.</p>
          )}

          {(previewUrl || showCurrent) && (
            <button type="button" onClick={clearImage} className="text-xs underline self-start">
              Hapus gambar
            </button>
          )}
        </div>
      </div>

      {imageError && <p role="alert" className="text-sm bg-header px-3 py-2">{imageError}</p>}

      {error && <p role="alert" className="text-sm bg-header px-3 py-2">{error}</p>}

      <button
        disabled={busy}
        className="h-12 bg-brand rounded-2xl font-bold hover:brightness-95 disabled:opacity-60"
      >
        {busy ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Tambah produk'}
      </button>

      {editing && onCancel && (
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="h-12 rounded-2xl font-bold underline disabled:opacity-60"
        >
          Batal
        </button>
      )}
    </form>
  )
}
