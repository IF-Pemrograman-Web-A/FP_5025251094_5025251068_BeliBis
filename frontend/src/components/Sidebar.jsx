import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'

// Kategori sekarang dari backend (tabel categories). Memilih kategori = mengubah URL
// menjadi /?category=2. Beranda membaca parameter itu untuk memfilter produk, jadi
// filter bisa di-bookmark/dibagikan dan tombol Back berfungsi.
export default function Sidebar({ open, onNavigate }) {
  const [categories, setCategories] = useState([])
  const [params] = useSearchParams()
  const active = params.get('category') // null = "Semua"

  useEffect(() => {
    api.getCategories().then(setCategories).catch(() => {})
  }, [])

  const linkClass = (isActive) =>
    `flex justify-between hover:underline ${isActive ? 'font-bold underline' : ''}`

  return (
    <aside
      className={`
        absolute inset-y-0 left-0 z-30 md:static
        shrink-0 overflow-hidden bg-soft
        transition-[transform,width] duration-300
        w-56
        ${open ? 'translate-x-0' : '-translate-x-full md:translate-x-0 md:w-0'}
      `}
    >
      <div className="w-56 px-5 pt-6">
        <h2 className="text-center text-3xl font-bold mb-8">Kategori</h2>

        <ul className="space-y-4 text-sm font-medium">
          <li>
            <Link to="/" onClick={onNavigate} className={linkClass(!active)}>
              <span>Semua</span>
            </Link>
          </li>
          {categories.map((c) => (
            <li key={c.id}>
              <Link
                to={`/?category=${c.id}`}
                onClick={onNavigate}
                className={linkClass(active === String(c.id))}
              >
                <span>{c.name}</span>
                <span>({c.product_count})</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}
