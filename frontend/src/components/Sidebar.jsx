const CATEGORIES = [
  { name: 'Single Decker', count: 84 },
  { name: 'Double Decker', count: 20 },
  { name: 'Sleeper', count: 44 },
]

// Prop `open` datang dari Layout.
//
// Dua perilaku dalam satu elemen:
//  - HP (<768px): `absolute` = melayang menimpa konten (drawer), digeser keluar layar
//    pakai translate-x saat tertutup.
//  - Desktop (>=768px): `md:static` = ikut alur layout, ditutup dengan mengecilkan
//    lebar ke 0 sehingga konten main otomatis melebar mengisi ruangnya.
export default function Sidebar({ open }) {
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
      {/* Isi dikunci w-56 supaya teks tidak ikut "ngelipat" selagi lebar aside
          menyusut (overflow-hidden yang memotongnya) */}
      <div className="w-56 px-5 pt-6">
        <h2 className="text-center text-3xl font-bold mb-8">Kategori</h2>

        <ul className="space-y-4 text-sm font-medium">
          {CATEGORIES.map((c) => (
            <li key={c.name}>
              <a href="#" className="flex justify-between hover:underline">
                <span>{c.name}</span>
                <span>({c.count})</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}
