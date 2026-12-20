import { useNavigate, useSearchParams } from 'react-router-dom'

// Search adalah FORM, bukan input yang memanggil API tiap ketukan. Alasannya:
//  - Enter (dan tombol "Go"/"Search" di keyboard HP) otomatis men-submit form
//  - tidak membanjiri backend dengan request setiap huruf
// Hasil pencarian disimpan di URL (/?q=bis+tingkat), jadi bisa di-refresh, di-bookmark,
// dan tombol Back mengembalikan pencarian sebelumnya, sama seperti ?page dan ?category.
export default function SearchBar() {
  const [params] = useSearchParams()
  const q = params.get('q') ?? ''

  // key={q}: kalau q di URL berubah dari luar (tombol Back, klik "Hapus pencarian"),
  // React membuat form baru dengan isian baru. Ini cara paling sederhana menyinkronkan
  // input dengan URL tanpa useEffect + state tambahan.
  return <SearchForm key={q} initial={q} />
}

function SearchForm({ initial }) {
  const navigate = useNavigate()

  function submit(e) {
    e.preventDefault() // tanpa ini browser me-reload halaman
    const value = new FormData(e.currentTarget).get('q').trim()
    // Pencarian bersifat global: pindah ke beranda dan kategori/halaman lama dibuang.
    // Dari halaman produk atau cart pun, search tetap membawa user ke daftar hasil.
    navigate(value ? `/?${new URLSearchParams({ q: value })}` : '/')
  }

  return (
    // role="search" menandai area ini sebagai pencarian untuk screen reader.
    // flex-1 min-w-0: form yang mengambil sisa lebar header (dulu di <input>-nya).
    <form role="search" onSubmit={submit} className="flex-1 min-w-0">
      <input
        type="search"
        name="q"
        defaultValue={initial}
        aria-label="Cari bis"
        placeholder="Cari bis…"
        enterKeyHint="search"
        className="w-full h-10 md:h-12 bg-main px-3 md:px-4 outline-none focus:ring-2 focus:ring-brand placeholder:text-black/40"
      />
    </form>
  )
}
