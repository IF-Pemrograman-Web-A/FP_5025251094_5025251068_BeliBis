// Header: satu baris flex. Urutan elemen = urutan di Figma, kiri ke kanan.
export default function Header() {
  return (
    // sticky top-0: tetap di atas saat scroll. z-30: di atas konten lain.
    <header className="sticky top-0 z-30 bg-header h-24 flex items-center gap-6 pr-6">
      {/* Logo: h-full bikin blok ungu setinggi header, rounded-br-3xl hanya
          membulatkan pojok kanan-bawah (sesuai Figma) */}
      <a href="/" className="h-full bg-brand rounded-br-3xl flex items-center gap-3 px-2 pr-4 shrink-0">
        <span className="size-14 rounded-full bg-main" />
        <span className="text-3xl font-bold">BeliBis</span>
      </a>

      {/* Hamburger: 3 garis dibuat dari span, tanpa icon library */}
      <button className="flex flex-col gap-2 w-10 shrink-0" aria-label="Menu">
        <span className="h-0.5 bg-black" />
        <span className="h-0.5 bg-black" />
        <span className="h-0.5 bg-black" />
      </button>

      {/* Search: flex-1 = ambil semua sisa lebar. Elemen lain pakai shrink-0
          supaya tidak ikut mengecil saat layar sempit, cuma search yang mengalah */}
      <input
        type="search"
        aria-label="Cari bis"
        className="flex-1 h-12 bg-main px-4 outline-none focus:ring-2 focus:ring-brand"
      />

      <button aria-label="Keranjang" className="shrink-0 px-6">
        <svg viewBox="0 0 64 48" className="w-14" fill="none" stroke="black" strokeWidth="2.5">
          <path d="M2 4h8l6 26h32l6-20H12" />
          <circle cx="22" cy="40" r="4" />
          <circle cx="44" cy="40" r="4" />
        </svg>
      </button>

      {/* Garis pemisah vertikal */}
      <span className="w-0.5 h-16 bg-brand shrink-0" />

      <button className="shrink-0 bg-brand rounded-2xl px-8 h-14 text-sm font-bold hover:brightness-95">
        Masuk/Daftar
      </button>
    </header>
  )
}
