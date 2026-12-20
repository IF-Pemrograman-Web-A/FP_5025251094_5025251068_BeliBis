// Hasilkan daftar tombol seperti di Figma: 1 … 3
// Selalu tampil halaman pertama, halaman aktif, dan halaman terakhir;
// kalau ada loncatan angka, selipkan '…'.
function getPages(page, total) {
  const nums = [...new Set([1, page, total])].sort((a, b) => a - b)
  const out = []
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push('…')
    out.push(n)
  })
  return out
}

// Props: page (halaman aktif), totalPages, onChange(pageBaru)
// Komponen ini TIDAK menyimpan state sendiri; state-nya dipegang parent (Home).
// Pola ini disebut "controlled component", jadi parent tahu halaman mana yang aktif
// dan bisa fetch data yang sesuai.
export default function Pagination({ page, totalPages, onChange }) {
  const circle = 'size-14 rounded-full bg-header grid place-items-center'

  return (
    // justify-end: rata kanan sesuai Figma
    <nav className="mt-10 flex justify-end" aria-label="Halaman">
      <div className="bg-soft flex items-center gap-4 px-4 py-3">
        <button
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Sebelumnya"
          className={`${circle} disabled:opacity-40`}
        >
          <svg viewBox="0 0 24 24" className="w-6 text-brand" fill="currentColor">
            <path d="M20 3v18L4 12z" />
          </svg>
        </button>

        {getPages(page, totalPages).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className={`${circle} text-2xl font-bold`}>…</span>
          ) : (
            <button
              key={p}
              onClick={() => onChange(p)}
              // halaman aktif dikasih ring ungu supaya kelihatan
              className={`${circle} text-2xl font-bold ${p === page ? 'ring-4 ring-brand' : ''}`}
            >
              {p}
            </button>
          )
        )}

        <button
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Berikutnya"
          className={`${circle} ml-4 disabled:opacity-40`}
        >
          <svg viewBox="0 0 24 24" className="w-6 text-brand" fill="currentColor">
            <path d="M4 3v18l16-9z" />
          </svg>
        </button>
      </div>
    </nav>
  )
}
