import { useState } from 'react'
import Carousel from '../components/Carousel'
import ItemCard from '../components/ItemCard'
import Pagination from '../components/Pagination'

// DATA DUMMY. Nanti diganti fetch ke backend (lihat src/api), mis.:
//   useEffect(() => { getBuses({ page }).then(setItems) }, [page])
const SLIDES = [{ id: 1 }, { id: 2 }, { id: 3 }] // isi { id, src: '/img/promo1.jpg' } kalau sudah ada gambar
const ITEMS = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  title: 'Lorem Ipsum',
  description:
    'dolor sit amet, consectetur adipiscing elit. Nulla semper in massa non fermentum. Sed vitae eleifend nibh. Etiam eget vehicula velit, eget maximus mauris. Donec in neque id sem dapibus gravida.',
}))

// Halaman = susunan komponen + state yang dibagi antar komponen.
export default function Home() {
  const [page, setPage] = useState(1)
  const totalPages = 3

  // Pagination minta ganti halaman; kita jaga supaya tidak keluar rentang 1..totalPages
  const changePage = (p) => setPage(Math.min(Math.max(p, 1), totalPages))

  return (
    <>
      <Carousel slides={SLIDES} />

      {/* 1 kolom di HP, 2 dari 640px, 3 dari 1024px (12 item -> 4 baris x 3 kolom).
          Card berisi teks panjang, jadi 2 kolom di HP kecil terlalu sempit. */}
      <section className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {ITEMS.map((item) => (
          // {...item} meneruskan semua field (title, description, image) jadi props
          <ItemCard key={item.id} {...item} />
        ))}
      </section>

      <Pagination page={page} totalPages={totalPages} onChange={changePage} />
    </>
  )
}
