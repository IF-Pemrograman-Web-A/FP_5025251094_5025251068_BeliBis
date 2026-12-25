import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

// Filter rentang harga untuk katalog (T2: "Cari dan filter produk (kategori, rentang harga)").
// Nilainya disimpan di URL (?min=10000&max=50000) supaya bisa di-bookmark, tombol Back
// berfungsi, dan refresh tidak menghapus filter — pola yang sama dengan ?q, ?category,
// dan ?page di halaman Home.
//
// Menerapkan filter = membuang ?page (hasil berubah, mulai lagi dari halaman 1);
// ?q dan ?category tetap dipertahankan supaya pencarian/kategori tidak hilang.
export default function PriceFilter() {
  const [params, setParams] = useSearchParams()
  const min = params.get('min') ?? ''
  const max = params.get('max') ?? ''
  const active = min !== '' || max !== ''

  function apply(next) {
    const n = new URLSearchParams(params)
    if (next.min) n.set('min', next.min)
    else n.delete('min')
    if (next.max) n.set('max', next.max)
    else n.delete('max')
    n.delete('page')
    setParams(n)
  }

  function reset() {
    const n = new URLSearchParams(params)
    n.delete('min')
    n.delete('max')
    n.delete('page')
    setParams(n)
  }

  // key: saat URL berubah (Terapkan / Reset / tombol Back), React membuat form BARU
  // dengan isian baru — trik yang sama dengan SearchBar, tanpa useEffect tambahan.
  return (
    <PriceForm key={`${min}-${max}`} min={min} max={max} active={active} onApply={apply} onReset={reset} />
  )
}

function PriceForm({ min, max, active, onApply, onReset }) {
  const [error, setError] = useState('')

  function submit(e) {
    e.preventDefault() // tanpa ini browser me-reload halaman
    const data = new FormData(e.currentTarget)
    const next = {
      min: String(data.get('min') ?? '').trim(),
      max: String(data.get('max') ?? '').trim(),
    }

    // Validasi sebelum menyentuh URL: pesan tampil di bawah form (role="alert")
    // dan filter lama tetap berlaku.
    if ((next.min && Number(next.min) < 0) || (next.max && Number(next.max) < 0)) {
      return setError('Harga tidak boleh negatif.')
    }
    if (next.min && next.max && Number(next.max) < Number(next.min)) {
      return setError('Harga maksimum harus lebih besar dari harga minimum.')
    }

    setError('')
    onApply(next)
  }

  const field = 'w-28 sm:w-32 h-10 bg-main px-3 outline-none focus:ring-2 focus:ring-brand'

  return (
    <form onSubmit={submit} aria-label="Filter rentang harga" className="bg-soft px-4 py-3 flex flex-wrap items-end gap-3">
      <span className="text-sm font-bold pb-2">Rentang harga</span>

      <label className="flex flex-col gap-1 text-xs">
        Minimum (Rp)
        <input
          className={field}
          type="number"
          name="min"
          min="0"
          step="1"
          inputMode="numeric"
          defaultValue={min}
          placeholder="0"
        />
      </label>

      <span className="pb-2" aria-hidden="true">–</span>

      <label className="flex flex-col gap-1 text-xs">
        Maksimum (Rp)
        <input
          className={field}
          type="number"
          name="max"
          min="0"
          step="1"
          inputMode="numeric"
          defaultValue={max}
          placeholder="999999"
        />
      </label>

      <button className="h-10 bg-brand rounded-2xl px-5 text-sm font-bold hover:brightness-95">
        Terapkan
      </button>

      {active && (
        <button type="button" onClick={onReset} className="text-sm underline pb-2">
          Reset
        </button>
      )}

      {error && (
        <p role="alert" className="w-full text-sm bg-main px-3 py-2">{error}</p>
      )}
    </form>
  )
}
