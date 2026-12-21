import { Link } from 'react-router-dom'
import ProductImage from './ProductImage'
import { rupiah } from '../utils/format'

// Props sekarang = nama kolom tabel products, jadi `<ItemCard {...product} />` langsung jalan.
// Seluruh card adalah <Link> ke /products/:id, jadi area kliknya besar (bagus untuk HP).
export default function ItemCard({ id, name, price, description, image_path, stock, category_name }) {
  return (
    <Link
      to={`/products/${id}`}
      className="bg-soft p-4 flex flex-col gap-3 hover:brightness-95 transition"
    >
      <ProductImage path={image_path} alt={name} className="aspect-square" />
      <h3 className="text-xl font-medium">{name}</h3>
      <p className="text-sm font-bold">{rupiah(price)}</p>
      <p className="text-xs flex flex-wrap justify-between gap-2">
        <span className="bg-brand px-2 py-1">{category_name}</span>
        <span className="py-1">{stock > 0 ? `Stok ${stock}` : 'Stok habis'}</span>
      </p>
      {/* line-clamp-4: deskripsi dipotong 4 baris, supaya semua card tingginya seragam */}
      <p className="text-sm leading-snug line-clamp-4">{description}</p>
    </Link>
  )
}
