import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import ProductImage from '../components/ProductImage'
import QtyStepper from '../components/QtyStepper'
import { rupiah } from '../utils/format'

// Pembungkus tipis. `key={id}` memaksa React membuat ProductDetail BARU tiap kali id di
// URL berganti, jadi loading, jumlah, dan pesan otomatis kembali ke awal. Tanpa ini kamu
// harus menulis useEffect untuk mereset semua state satu-satu.
export default function ProductPage() {
  const { id } = useParams() // dari path "/products/:id"
  return <ProductDetail key={id} id={id} />
}

function ProductDetail({ id }) {
  const { user } = useAuth()
  const { add } = useCart()
  const navigate = useNavigate()
  const location = useLocation()

  const [product, setProduct] = useState(null)
  const [status, setStatus] = useState('loading') // 'loading' | 'ok' | 'error'
  const [qty, setQty] = useState(1)
  const [msg, setMsg] = useState(null) // { type: 'ok' | 'err', text }
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let ignore = false
    api
      .getProduct(id)
      .then((p) => { if (!ignore) { setProduct(p); setStatus('ok') } })
      .catch(() => { if (!ignore) setStatus('error') })
    return () => { ignore = true }
  }, [id])

  async function addToCart() {
    // Belum login -> ke /login, bawa alamat halaman ini supaya balik lagi setelah login
    if (!user) return navigate('/login', { state: { from: location.pathname } })
    setBusy(true)
    setMsg(null)
    try {
      await add(product.id, qty)
      setMsg({ type: 'ok', text: 'Ditambahkan ke keranjang.' })
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  if (status === 'loading') return <p className="text-center py-20">Memuat…</p>
  if (status === 'error')
    return (
      <div className="text-center py-20">
        <p className="mb-4">Produk tidak ditemukan.</p>
        <Link to="/" className="underline font-bold">Kembali ke beranda</Link>
      </div>
    )

  const soldOut = product.stock < 1

  return (
    <div>
      <Link to="/" className="inline-block mb-6 text-sm underline">← Kembali</Link>

      {/* HP: gambar di atas, info di bawah. md+: dua kolom sejajar. */}
      <div className="grid md:grid-cols-2 gap-6 md:gap-10">
        <ProductImage path={product.image_path} alt={product.name} className="aspect-square w-full" />

        <div className="flex flex-col gap-4">
          <span className="self-start bg-brand px-3 py-1 text-xs">{product.category_name}</span>
          <h1 className="text-3xl font-bold">{product.name}</h1>
          <p className="text-2xl font-bold">{rupiah(product.price)}</p>
          <p className="leading-relaxed">{product.description}</p>
          <p className="text-sm">{soldOut ? 'Stok habis' : `Stok tersedia: ${product.stock}`}</p>

          {!soldOut && (
            <div className="flex items-center gap-3">
              <span className="text-sm">Jumlah</span>
              {/* max = stok, supaya user tidak bisa memesan lebih dari yang ada */}
              <QtyStepper value={qty} onChange={setQty} max={product.stock} />
            </div>
          )}

          <button
            onClick={addToCart}
            disabled={soldOut || busy}
            className="h-14 bg-brand rounded-2xl font-bold hover:brightness-95 disabled:opacity-50"
          >
            {soldOut ? 'Stok habis' : busy ? 'Menambahkan…' : 'Tambah ke keranjang'}
          </button>

          {msg && (
            <p role="status" className="text-sm bg-soft px-3 py-2">
              {msg.text}{' '}
              {msg.type === 'ok' && <Link to="/cart" className="underline font-bold">Lihat keranjang</Link>}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
