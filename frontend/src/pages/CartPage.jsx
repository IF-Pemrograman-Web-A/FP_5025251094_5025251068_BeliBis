import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import ProductImage from '../components/ProductImage'
import QtyStepper from '../components/QtyStepper'
import { rupiah } from '../utils/format'

// Halaman ini dibungkus <ProtectedRoute>, jadi di sini user PASTI sudah login.
export default function CartPage() {
  const { items, loading, total, setQuantity, remove, checkout } = useCart()
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(null) // id item, 'checkout', atau null

  async function run(fn) {
    setBusy(true)
    setMsg(null)
    try { return await fn() }
    catch (err) { setMsg({ type: 'err', text: err.message }) }
    finally { setBusy(false) }
  }

  const onCheckout = () =>
    run(async () => {
      const order = await checkout()
      setMsg({
        type: 'ok',
        text: `Pesanan #${order.id} dibuat (${order.status}). Total ${rupiah(order.total_price)}.`,
      })
    })

  if (loading) return <p className="text-center py-20">Memuat…</p>

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Keranjang</h1>

      {msg && (
        <p role="status" className="bg-soft px-4 py-3 mb-6 text-sm">{msg.text}</p>
      )}

      {items.length === 0 ? (
        <div className="bg-soft p-10 text-center">
          <p className="mb-4">Keranjang kamu masih kosong.</p>
          <Link to="/" className="underline font-bold">Mulai belanja</Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[1fr_20rem] gap-6 items-start">
          <ul className="flex flex-col gap-4">
            {items.map(({ id, quantity, product }) => (
              <li key={id} className="bg-soft p-4 flex gap-4">
                <ProductImage path={product.image_path} alt={product.name} className="size-20 sm:size-28 shrink-0" />

                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  <Link to={`/products/${product.id}`} className="text-lg font-medium hover:underline truncate">
                    {product.name}
                  </Link>
                  <p className="text-sm">{rupiah(product.price)}</p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-auto">
                    <QtyStepper
                      value={quantity}
                      max={product.stock}
                      disabled={busy}
                      onChange={(q) => run(() => setQuantity(id, q))}
                    />
                    {confirm === id ? (
                      <span className="flex gap-3 text-sm">
                        <button onClick={() => { setConfirm(null); run(() => remove(id)) }} className="font-bold underline">Ya, hapus</button>
                        <button autoFocus onClick={() => setConfirm(null)} className="underline">Batal</button>
                      </span>
                    ) : (
                      <button onClick={() => setConfirm(id)} disabled={busy} className="text-sm underline disabled:opacity-50">
                        Hapus
                      </button>
                    )}
                  </div>
                </div>

                {/* Subtotal baris = harga x jumlah */}
                <p className="font-bold text-right shrink-0">{rupiah(Number(product.price) * quantity)}</p>
              </li>
            ))}
          </ul>

          {/* Ringkasan: lengket di desktop supaya tetap terlihat saat daftar panjang di-scroll */}
          <aside className="bg-soft p-6 flex flex-col gap-4 lg:sticky lg:top-28">
            <h2 className="text-xl font-bold">Ringkasan</h2>
            <div className="flex justify-between">
              <span>Total</span>
              <span className="font-bold">{rupiah(total)}</span>
            </div>
            {confirm === 'checkout' && <p className="text-sm">Buat pesanan senilai {rupiah(total)}?</p>}
            <button
              onClick={() => {
                if (confirm !== 'checkout') return setConfirm('checkout')
                setConfirm(null)
                onCheckout()
              }}
              disabled={busy}
              className="h-14 bg-brand rounded-2xl font-bold hover:brightness-95 disabled:opacity-50"
            >
              {busy ? 'Memproses…' : confirm === 'checkout' ? 'Ya, buat pesanan' : 'Checkout'}
            </button>
            {confirm === 'checkout' && (
              <button onClick={() => setConfirm(null)} className="text-sm underline">Batal</button>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
