import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { t2api } from '../api/t2'
import Carousel from '../components/Carousel'
import ItemCard from '../components/ItemCard'
import Pagination from '../components/Pagination'
import PriceFilter from '../components/PriceFilter'

const SLIDES = [{ id: 1 }, { id: 2 }, { id: 3 }] // isi { id, src: '/img/promo1.jpg' } kalau sudah ada gambar

export default function Home() {
  // Halaman, kategori, kata kunci, dan rentang harga disimpan di URL
  // (?page=2&category=1&q=sleeper&min=10000&max=50000), BUKAN useState.
  // URL jadi satu-satunya sumber kebenaran: refresh tidak mereset, Back berfungsi.
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page') ?? 1)
  const category = params.get('category')
  const q = params.get('q')
  const min = params.get('min')
  const max = params.get('max')

  const [data, setData] = useState({ items: [], totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0) // naikkan untuk memuat ulang

  // Fetch ulang tiap page/category/q/min/max berubah. `ignore` mencegah balapan: kalau user
  // mencari "double" lalu cepat-cepat "sleeper", hasil "double" yang telat datang dibuang.
  useEffect(() => {
    let ignore = false
    setLoading(true)
    setError('')
    t2api
      .getProducts({ page, category, q, min, max })
      .then((d) => { if (!ignore) setData(d) })
      .catch((err) => {
        if (ignore) return
        setData({ items: [], totalPages: 1 })
        setError(err.message)
      })
      .finally(() => { if (!ignore) setLoading(false) })
    return () => { ignore = true }
  }, [page, category, q, min, max, retry])

  const changePage = (p) => {
    const next = Math.min(Math.max(p, 1), data.totalPages)
    // salin param yang ada (supaya ?category, ?q, ?min, ?max tidak hilang), ubah page saja
    setParams((prev) => {
      const n = new URLSearchParams(prev)
      n.set('page', String(next))
      return n
    })
  }

  // Pesan "kosong" yang tepat: beda untuk pencarian, filter harga, dan kategori biasa.
  let emptyText = 'Belum ada produk di kategori ini.'
  if (q) emptyText = `Tidak ada produk yang cocok dengan “${q}”.`
  else if (min || max) emptyText = 'Tidak ada produk pada rentang harga tersebut.'

  return (
    <>
      {/* Logo etalase + Carousel = etalase promo. Saat user sedang mencari, yang ia
          mau hanya hasilnya, jadi logo & carousel diganti judul hasil pencarian. */}
      {q ? (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h1 className="text-2xl font-bold break-words min-w-0">Hasil untuk “{q}”</h1>
          <Link to="/" className="text-sm underline shrink-0">Hapus pencarian</Link>
        </div>
      ) : (
        <>
          <div className="flex justify-center pt-2 pb-1">
            {/* Logo BeliBis (512x512, file yang sama dipakai sebagai ikon PWA).
                width/height eksplisit supaya area tidak "melompat" saat gambar dimuat. */}
            <img
              src="/belibis-512.png"
              alt="Logo BeliBis"
              width={512}
              height={512}
              className="w-36 md:w-48 h-auto"
            />
          </div>
          <Carousel slides={SLIDES} />
        </>
      )}

      {/* Filter rentang harga — menulis ?min/?max ke URL, membuang ?page (hasil baru
          berarti kembali ke halaman 1), ?q dan ?category tetap dipertahankan. */}
      <div className="mt-6">
        <PriceFilter />
      </div>

      <section
        className={`mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 transition-opacity ${loading ? 'opacity-50' : ''}`}
      >
        {data.items.map((p) => (
          <ItemCard key={p.id} {...p} />
        ))}
      </section>

      {!loading && error && (
        <div role="alert" className="text-center py-16">
          <p className="mb-4">Produk gagal dimuat: {error}</p>
          <button onClick={() => setRetry((n) => n + 1)} className="underline font-bold">Coba lagi</button>
        </div>
      )}

      {!loading && !error && data.items.length === 0 && (
        <p className="text-center py-16 break-words">{emptyText}</p>
      )}

      {/* Tanpa hasil, pagination "1" sendirian tidak ada gunanya */}
      {data.items.length > 0 && (
        <Pagination page={page} totalPages={data.totalPages} onChange={changePage} />
      )}
    </>
  )
}
