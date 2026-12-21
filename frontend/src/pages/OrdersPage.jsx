import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { t2api } from '../api/t2'
import ProductImage from '../components/ProductImage'
import { rupiah } from '../utils/format'

// Riwayat + status pesanan pembeli (T2: "Riwayat dan status pesanan pembeli" dan
// "Checkout + simulasi pembayaran (pending → paid)").
// Pesanan berstatus pending punya tombol "Bayar sekarang": backend mensimulasikan
// pembayaran — status pending → paid dan stok otomatis berkurang (KONTRAK-API.md).
//
// Halaman ini dipasang di route /protected (lihat CARA-PASANG.md), jadi hanya
// user login yang bisa membukanya.
const STATUS_LABEL = { pending: 'Menunggu bayar', paid: 'Lunas' }

// "2026-12-21 22:00:00" (format MySQL) → tanggal lokal yang enak dibaca
function formatTanggal(value) {
  if (!value) return '—'
  const d = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(d)) return String(value)
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function OrdersPage() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState(null) // { type: 'ok' | 'err', text }

  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)

  const [confirmId, setConfirmId] = useState(null) // id pesanan yang menunggu "Ya, bayar"
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let ignore = false
    t2api.getOrders()
      .then((o) => { if (!ignore) setOrders(o) })
      .catch((err) => { if (!ignore) setError(err.message) })
      .finally(() => { if (!ignore) setLoading(false) })
    return () => { ignore = true }
  }, [version])

  async function pay(order) {
    setBusy(true)
    setMsg(null)
    try {
      await t2api.payOrder(order.id)
      setMsg({ type: 'ok', text: `Pesanan #${order.id} lunas — stok otomatis berkurang.` })
      reload()
    } catch (err) {
      // 409: stok kurang / pesanan bukan pending — pesan dari backend
      setMsg({ type: 'err', text: err.message })
    } finally {
      setBusy(false)
      setConfirmId(null)
    }
  }

  if (loading) return <p className="text-center py-20">Memuat…</p>

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Pesanan saya</h1>

      {msg && (
        <p role="status" className="bg-soft px-4 py-3 mb-6 text-sm">{msg.text}</p>
      )}

      {error && (
        <div role="alert" className="text-center py-16">
          <p className="mb-4">Pesanan gagal dimuat: {error}</p>
          <button onClick={reload} className="underline font-bold">Coba lagi</button>
        </div>
      )}

      {!error && orders.length === 0 && (
        <div className="bg-soft p-10 text-center">
          <p className="mb-4">Belum ada pesanan.</p>
          <Link to="/" className="underline font-bold">Mulai belanja</Link>
        </div>
      )}

      <ul className="flex flex-col gap-4">
        {orders.map((o) => (
          <li key={o.id} className="bg-soft p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <span className="font-bold text-lg">#{o.id}</span>
              <span>{formatTanggal(o.created_at)}</span>
              <span className={`px-2 py-1 ${o.status === 'paid' ? 'bg-brand' : 'bg-header'}`}>
                {STATUS_LABEL[o.status] ?? o.status}
              </span>
              <span className="ml-auto font-bold">{rupiah(Number(o.total_price))}</span>
            </div>

            <ul className="flex flex-col gap-2">
              {(o.items ?? []).map((it) => (
                <li key={it.id} className="flex items-center gap-3 bg-main p-2">
                  <ProductImage
                    path={it.product?.image_path}
                    alt={it.product?.name ?? ''}
                    className="size-12 shrink-0"
                  />
                  <span className="flex-1 min-w-0 text-sm truncate">
                    {it.product?.name ?? 'Produk'}
                  </span>
                  <span className="text-xs shrink-0">× {it.quantity}</span>
                  <span className="text-sm font-bold shrink-0">
                    {rupiah(Number(it.price) * it.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Bayar: konfirmasi dua langkah, sama polanya dengan checkout di CartPage */}
            {o.status === 'pending' && (
              <div className="flex flex-wrap items-center gap-3">
                {confirmId === o.id ? (
                  <>
                    <span className="text-sm">
                      Bayar pesanan #{o.id} senilai {rupiah(Number(o.total_price))}? (simulasi)
                    </span>
                    <button
                      onClick={() => pay(o)}
                      disabled={busy}
                      className="h-10 bg-brand rounded-2xl px-5 text-sm font-bold hover:brightness-95 disabled:opacity-50"
                    >
                      {busy ? 'Memproses…' : 'Ya, bayar'}
                    </button>
                    <button onClick={() => setConfirmId(null)} className="text-sm underline">Batal</button>
                  </>
                ) : (
                  <button
                    onClick={() => setConfirmId(o.id)}
                    className="h-10 bg-brand rounded-2xl px-5 text-sm font-bold hover:brightness-95"
                  >
                    Bayar sekarang
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
