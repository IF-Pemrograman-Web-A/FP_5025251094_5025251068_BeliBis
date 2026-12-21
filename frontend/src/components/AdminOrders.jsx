import { useEffect, useState } from 'react'
import { t2api } from '../api/t2'
import { rupiah } from '../utils/format'

// Tab "Pesanan" di AdminPage (T2: "Admin: kelola produk, pesanan").
// Admin melihat SEMUA pesanan dari semua user, lalu bisa mengubah statusnya
// (misalnya pembayaran transfer yang masuk manual ditandai lunas).
// Nilai status hanya 'pending' | 'paid' — buyer menaikkannya lewat tombol Bayar
// di halaman Pesanan; mengubah ke paid di sini juga memotong stok di backend
// (lihat KONTRAK-API.md bagian PATCH /admin/orders/:id).

const STATUS_LABEL = { pending: 'Menunggu bayar', paid: 'Lunas' }

// "2026-12-21 22:00:00" (format MySQL) → Date yang bisa diparse di semua browser
function formatTanggal(value) {
  if (!value) return '—'
  const d = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(d)) return String(value)
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function AdminOrders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState(null) // { type: 'ok' | 'err', text }

  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)

  // Status pilihan admin per pesanan; hanya field yang berbeda dari data asli
  // yang perlu disimpan, jadi tombol Simpan aktif hanya kalau benar-benar ada ubahan.
  const [draft, setDraft] = useState({})
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    let ignore = false
    t2api.adminGetOrders()
      .then((o) => { if (!ignore) { setOrders(o); setDraft({}) } })
      .catch((err) => { if (!ignore) setMsg({ type: 'err', text: err.message }) })
      .finally(() => { if (!ignore) setLoading(false) })
    return () => { ignore = true }
  }, [version])

  async function save(o) {
    const status = draft[o.id]
    setBusyId(o.id)
    setMsg(null)
    try {
      await t2api.adminUpdateOrder(o.id, { status })
      setMsg({ type: 'ok', text: `Pesanan #${o.id} ditandai “${STATUS_LABEL[status]}”.` })
      reload() // muat ulang → draft ikut dikosongkan oleh efek di atas
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section>
      <h2 className="text-xl font-bold mb-4">Semua pesanan</h2>

      {msg && (
        <p role={msg.type === 'err' ? 'alert' : 'status'} className="bg-soft px-4 py-3 mb-4 text-sm">
          {msg.text}
        </p>
      )}

      {loading ? (
        <p className="py-10 text-center">Memuat…</p>
      ) : orders.length === 0 ? (
        <p className="bg-soft p-10 text-center">Belum ada pesanan.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map((o) => {
            const current = draft[o.id] ?? o.status
            const dirty = current !== o.status
            return (
              <li key={o.id} className="bg-soft p-4 flex flex-col gap-3 text-sm">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="font-bold text-lg">#{o.id}</span>
                  <span>{formatTanggal(o.created_at)}</span>
                  <span>{o.user_name ?? `User #${o.user_id}`}</span>
                  <span className={`px-2 py-1 ${o.status === 'paid' ? 'bg-brand' : 'bg-header'}`}>
                    {STATUS_LABEL[o.status] ?? o.status}
                  </span>
                  <span className="ml-auto font-bold">{rupiah(Number(o.total_price))}</span>
                </div>

                <ul className="text-xs flex flex-col gap-1">
                  {(o.items ?? []).map((it) => (
                    <li key={it.id}>
                      {it.product?.name ?? `Produk #${it.product_id}`} × {it.quantity}
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="text-xs">
                    Status
                    <select
                      value={current}
                      onChange={(e) => setDraft((d) => ({ ...d, [o.id]: e.target.value }))}
                      className="ml-2 bg-main px-2 py-1.5 outline-none focus:ring-2 focus:ring-brand"
                    >
                      <option value="pending">Menunggu bayar</option>
                      <option value="paid">Lunas</option>
                    </select>
                  </label>
                  <button
                    onClick={() => save(o)}
                    disabled={!dirty || busyId === o.id}
                    className="bg-brand rounded-xl px-4 py-1.5 font-bold hover:brightness-95 disabled:opacity-50"
                  >
                    {busyId === o.id ? 'Menyimpan…' : 'Simpan'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
