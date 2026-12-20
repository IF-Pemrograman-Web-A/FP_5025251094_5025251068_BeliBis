// Data dipisah dari tampilan. Nanti array ini tinggal diganti hasil fetch dari backend
// (mis. GET /api/categories), tanpa mengubah JSX di bawah.
const CATEGORIES = [
  { name: 'Single Decker', count: 84 },
  { name: 'Double Decker', count: 20 },
  { name: 'Sleeper', count: 44 },
]

export default function Sidebar() {
  return (
    // hidden md:block: disembunyikan di layar kecil, muncul mulai lebar 768px.
    // w-56 = 224px (Figma 227px). shrink-0 supaya lebarnya tidak ditekan konten.
    <aside className="hidden md:block w-56 shrink-0 bg-soft px-5 pt-6">
      <h2 className="text-center text-3xl font-bold mb-8">Kategori</h2>

      <ul className="space-y-4 text-sm font-medium">
        {CATEGORIES.map((c) => (
          // key wajib di list React: id stabil, bukan index, kalau data bisa berubah urutan
          <li key={c.name}>
            {/* justify-between: nama di kiri, jumlah mentok kanan */}
            <a href="#" className="flex justify-between hover:underline">
              <span>{c.name}</span>
              <span>({c.count})</span>
            </a>
          </li>
        ))}
      </ul>
    </aside>
  )
}
