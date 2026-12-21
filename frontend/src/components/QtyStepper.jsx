// Tombol  −  [angka]  +   Dipakai di halaman produk dan cart.
// Komponen "bodoh": tidak menyimpan angka sendiri, cuma menampilkan `value` dan
// melapor lewat onChange. Yang menyimpan angkanya adalah pemakai (parent).
export default function QtyStepper({ value, onChange, min = 1, max = Infinity, disabled = false }) {
  const btn = 'size-10 grid place-items-center bg-header text-xl font-bold disabled:opacity-40'
  return (
    <div className="inline-flex items-center">
      <button
        type="button"
        aria-label="Kurangi"
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
        className={btn}
      >
        −
      </button>
      <span className="min-w-12 text-center bg-main py-2" aria-live="polite">{value}</span>
      <button
        type="button"
        aria-label="Tambah"
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
        className={btn}
      >
        +
      </button>
    </div>
  )
}
