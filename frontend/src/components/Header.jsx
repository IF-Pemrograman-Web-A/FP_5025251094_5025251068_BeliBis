// Props: onToggleSidebar (fungsi dari Layout), sidebarOpen (untuk aria-expanded)
export default function Header({ onToggleSidebar, sidebarOpen }) {
  return (
    // RESPONSIVE: tanpa prefix = ukuran HP, `sm:`/`md:` = dari lebar itu ke atas (mobile-first).
    // Jadi h-16 untuk HP, h-24 dari 768px. Jarak antar elemen juga dirapatkan di HP.
    <header className="sticky top-0 z-40 bg-header h-16 md:h-24 flex items-center gap-2 md:gap-6 pr-3 md:pr-6">
      {/* Logo: teks "BeliBis" disembunyikan di layar sangat kecil supaya ruang
          tidak habis; lingkaran logo tetap ada */}
      <a
        href="/"
        className="h-full bg-brand rounded-br-3xl flex items-center gap-3 px-2 sm:pr-4 shrink-0"
      >
        <span className="size-10 md:size-14 rounded-full bg-main" />
        <span className="hidden sm:inline text-2xl md:text-3xl font-bold">BeliBis</span>
      </a>

      {/* Hamburger = tombol collapse sidebar kategori */}
      <button
        onClick={onToggleSidebar}
        aria-label="Buka/tutup kategori"
        aria-expanded={sidebarOpen}
        className="flex flex-col gap-1.5 md:gap-2 w-8 md:w-10 shrink-0 py-2"
      >
        <span className="h-0.5 bg-black" />
        <span className="h-0.5 bg-black" />
        <span className="h-0.5 bg-black" />
      </button>

      {/* min-w-0: flex item input punya lebar minimum bawaan; tanpa ini dia menolak mengecil
          dan mendorong tombol lain keluar layar di HP */}
      <input
        type="search"
        aria-label="Cari bis"
        className="flex-1 min-w-0 h-10 md:h-12 bg-main px-3 md:px-4 outline-none focus:ring-2 focus:ring-brand"
      />

      <button aria-label="Keranjang" className="shrink-0 px-1 md:px-6">
        <svg viewBox="0 0 64 48" className="w-9 md:w-14" fill="none" stroke="black" strokeWidth="2.5">
          <path d="M2 4h8l6 26h32l6-20H12" />
          <circle cx="22" cy="40" r="4" />
          <circle cx="44" cy="40" r="4" />
        </svg>
      </button>

      {/* Garis pemisah: dibuang di HP karena cuma dekorasi */}
      <span className="hidden sm:block w-0.5 h-16 bg-brand shrink-0" />

      <button className="shrink-0 whitespace-nowrap bg-brand rounded-2xl px-3 md:px-8 h-10 md:h-14 text-xs md:text-sm font-bold hover:brightness-95">
        Masuk/Daftar
      </button>
    </header>
  )
}
