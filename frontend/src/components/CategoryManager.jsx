import { useEffect, useState } from 'react'
import { api } from '../api'
import { t2api } from '../api/t2'

// Kelola kategori — bagian dari T2: "Form tambah / ubah / hapus produk dan kategori".
// Pola statenya sengaja sama dengan AdminPage: version counter untuk memuat ulang
// daftar, konfirmasi dua langkah untuk hapus, dan pesan role="status"/"alert"
// untuk hasil aksi. Daftar kategori dibaca dari api lama (GET /categories),
// tulisnya lewat t2api (POST/PUT/DELETE /categories).
const field = 'flex-1 min-w-40 h-12 bg-main px-4 outline-none focus:ring-2 focus:ring-brand'

export default function CategoryManager() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState(null) // { type: 'ok' | 'err', text }

  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)

  const [name, setName] = useState('') // input "kategori baru"
  const [editingId, setEditingId] = useState(null) // id yang sedang diganti namanya
  const [editName, setEditName] = useState('')
  const [confirmId, setConfirmId] = useState(null) // id yang menunggu "Ya, hapus"
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let ignore = false
    api.getCategories()
      .then((c) => { if (!ignore) setCategories(c) })
      .catch((err) => { if (!ignore) setMsg({ type: 'err', text: err.message }) })
      .finally(() => { if (!ignore) setLoading(false) })
    return () => { ignore = true }
  }, [version])

  async function add(e) {
    e.preventDefault() // tanpa ini browser me-reload halaman
    const value = name.trim()
    if (!value || busy) return
    setMsg(null)
    setBusy(true)
    try {
      await t2api.createCategory(value)
      setName('') // kosongkan input hanya kalau sukses
      setMsg({ type: 'ok', text: `Kategori “${value}” ditambahkan.` })
      reload()
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  async function saveEdit(id) {
    const value = editName.trim()
    if (!value || busy) return
    setMsg(null)
    setBusy(true)
    try {
      await t2api.updateCategory(id, value)
      setEditingId(null)
      setMsg({ type: 'ok', text: `Kategori diubah menjadi “${value}”.` })
      reload()
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  async function remove(c) {
    try {
      await t2api.deleteCategory(c.id)
      setMsg({ type: 'ok', text: `Kategori “${c.name}” dihapus.` })
      reload()
    } catch (err) {
      // 409: kategori masih dipakai produk (ON DELETE RESTRICT) — pesan dari backend
      setMsg({ type: 'err', text: err.message })
    } finally {
      setConfirmId(null)
    }
  }

  return (
    <section className="bg-soft p-5 flex flex-col gap-4">
      <h2 className="text-xl font-bold">Kelola kategori</h2>

      {msg && (
        <p role={msg.type === 'err' ? 'alert' : 'status'} className="text-sm bg-main px-3 py-2">
          {msg.text}
        </p>
      )}

      <form onSubmit={add} className="flex flex-wrap items-end gap-3">
        <label className="flex-1 min-w-52 flex flex-col gap-1 text-sm">
          Kategori baru
          <input
            className={field}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            required
          />
        </label>
        <button
          disabled={busy}
          className="h-12 bg-brand rounded-2xl px-6 font-bold hover:brightness-95 disabled:opacity-60"
        >
          {busy ? 'Menyimpan…' : 'Tambah'}
        </button>
      </form>

      {loading ? (
        <p className="py-6 text-center">Memuat…</p>
      ) : categories.length === 0 ? (
        <p className="bg-main p-6 text-center text-sm">Belum ada kategori.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {categories.map((c) => (
            <li key={c.id} className="bg-main p-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {editingId === c.id ? (
                <>
                  <label className="flex-1 min-w-44 flex flex-col gap-1 text-xs">
                    Nama kategori
                    <input
                      className="flex-1 h-10 bg-soft px-3 outline-none focus:ring-2 focus:ring-brand"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      maxLength={100}
                      autoFocus
                      onKeyDown={(e) => { if (e.key === 'Escape') setEditingId(null) }}
                    />
                  </label>
                  <button onClick={() => saveEdit(c.id)} disabled={busy} className="font-bold underline disabled:opacity-50">
                    Simpan
                  </button>
                  <button onClick={() => setEditingId(null)} className="underline">Batal</button>
                </>
              ) : (
                <>
                  <span className="flex-1 min-w-40 font-medium">{c.name}</span>
                  <span className="text-xs">{c.product_count ?? 0} produk</span>
                  <button
                    onClick={() => { setEditingId(c.id); setEditName(c.name) }}
                    className="underline"
                  >
                    Ubah
                  </button>
                  {confirmId === c.id ? (
                    <span className="flex items-center gap-3">
                      <button onClick={() => remove(c)} className="font-bold underline">Ya, hapus</button>
                      <button onClick={() => setConfirmId(null)} className="underline">Batal</button>
                    </span>
                  ) : (
                    <button onClick={() => setConfirmId(c.id)} className="underline">Hapus</button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
