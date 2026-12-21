import { imageUrl } from '../api/client'

// Kotak abu-abu (placeholder dari Figma) yang berisi gambar kalau image_path ada.
// Dipakai di card, halaman produk, dan cart, jadi gaya gambar cukup diatur di satu tempat.
// Ukuran diatur dari luar lewat className (mis. "aspect-square" atau "size-24").
export default function ProductImage({ path, alt, className = '' }) {
  const src = imageUrl(path)
  return (
    <div className={`bg-ph overflow-hidden ${className}`}>
      {src && <img src={src} alt={alt} className="size-full object-cover" />}
    </div>
  )
}
