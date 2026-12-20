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
// Controlled component: state halaman dipegang parent (Home).
export default function Pagination({ page, totalPages, onChange }) {
  // Lingkaran lebih kecil di HP (40px) dan penuh dari 640px (56px)
  const circle = 'size-10 sm:size-14 rounded-full bg-header grid place-items-center'
  const label = 'text-lg sm:text-2xl font-bold'

  return (
    // Di HP di tengah, dari sm ke atas rata kanan sesuai Figma
    <nav className="mt-10 flex justify-center sm:justify-end" aria-label="Halaman">
      <div className="bg-soft flex items-center gap-2 sm:gap-4 px-3 sm:px-4 py-3">
        <button
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Sebelumnya"
          className={`${circle} disabled:opacity-40`}
        >
          <svg viewBox="0 0 24 24" className="w-5 sm:w-6 text-brand" fill="currentColor">
            <path d="M20 3v18L4 12z" />
          </svg>
        </button>

        {getPages(page, totalPages).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className={`${circle} ${label}`}>…</span>
          ) : (
            <button
              key={p}
              onClick={() => onChange(p)}
              className={`${circle} ${label} ${p === page ? 'ring-4 ring-brand' : ''}`}
            >
              {p}
            </button>
          )
        )}

        <button
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Berikutnya"
          className={`${circle} sm:ml-4 disabled:opacity-40`}
        >
          <svg viewBox="0 0 24 24" className="w-5 sm:w-6 text-brand" fill="currentColor">
            <path d="M4 3v18l16-9z" />
          </svg>
        </button>
      </div>
    </nav>
  )
}
