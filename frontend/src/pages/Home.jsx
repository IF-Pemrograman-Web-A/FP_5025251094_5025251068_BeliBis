import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api'
import Carousel from '../components/Carousel'
import ItemCard from '../components/ItemCard'
import Pagination from '../components/Pagination'

const SLIDES = [{ id: 1 }, { id: 2 }, { id: 3 }] // isi { id, src: '/img/promo1.jpg' } kalau sudah ada gambar

export default function Home() {
  // Halaman & kategori disimpan di URL (?page=2&category=1), BUKAN useState.
  // URL jadi satu-satunya sumber kebenaran: refresh tidak mereset, Back berfungsi.
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page') ?? 1)
  const category = params.get('category')

  const [data, setData] = useState({ items: [], totalPages: 1 })
  const [loading, setLoading] = useState(true)

  // Fetch ulang tiap page/category berubah. `ignore` mencegah balapan: kalau user klik
  // halaman 2 lalu cepat-cepat halaman 3, hasil halaman 2 yang telat datang dibuang.
  useEffect(() => {
    let ignore = false
    setLoading(true)
    api
      .getProducts({ page, category })
      .then((d) => { if (!ignore) setData(d) })
      .catch(() => { if (!ignore) setData({ items: [], totalPages: 1 }) })
      .finally(() => { if (!ignore) setLoading(false) })
    return () => { ignore = true }
  }, [page, category])

  const changePage = (p) => {
    const next = Math.min(Math.max(p, 1), data.totalPages)
    // salin param yang ada (supaya ?category tidak hilang), ubah page saja
    setParams((prev) => {
      const n = new URLSearchParams(prev)
      n.set('page', String(next))
      return n
    })
  }

  return (
    <>
      <Carousel slides={SLIDES} />

      <section
        className={`mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 transition-opacity ${loading ? 'opacity-50' : ''}`}
      >
        {data.items.map((p) => (
          <ItemCard key={p.id} {...p} />
        ))}
      </section>

      {!loading && data.items.length === 0 && (
        <p className="text-center py-16">Belum ada produk di kategori ini.</p>
      )}

      <Pagination page={page} totalPages={data.totalPages} onChange={changePage} />
    </>
  )
}
