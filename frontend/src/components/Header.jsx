import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import SearchBar from './SearchBar'

// Props: showMenu (tampilkan hamburger?), sidebarOpen, onToggleSidebar
export default function Header({ showMenu = true, sidebarOpen, onToggleSidebar }) {
  const { user, logout } = useAuth()
  const { count } = useCart()

  return (
    <header className="sticky top-0 z-40 bg-header h-16 md:h-24 flex items-center gap-2 md:gap-6 pr-3 md:pr-6">
      {/* <a href> diganti <Link to>: pindah halaman tanpa reload penuh, state app tidak hilang */}
      <Link
        to="/"
        aria-label="BeliBis"
        className="h-full bg-brand rounded-br-3xl flex items-center gap-3 px-2 sm:pr-4 shrink-0"
      >
        {/* Logo menggantikan placeholder lingkaran. Ikon yang sama dipakai untuk
            favicon/PWA (belibis-128.png). alt="" karena nama link sudah di
            aria-label — di HP teks "BeliBis" disembunyikan, jadi screen reader
            jangan mengandalkan teksnya. */}
        <span className="size-10 md:size-14 rounded-full bg-main overflow-hidden grid place-items-center shrink-0">
          <img src="/belibis-128.png" alt="" className="size-full object-contain p-1" />
        </span>
        <span className="hidden sm:inline text-2xl md:text-3xl font-bold">BeliBis</span>
      </Link>

      {/* Hamburger hanya ada di halaman yang punya sidebar */}
      {showMenu && (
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
      )}

      <SearchBar />

      {/* Cart: link ke /cart + badge jumlah barang (dari CartContext) */}
      <Link to="/cart" aria-label={`Keranjang, ${count} barang`} className="relative shrink-0 px-1 md:px-6">
        <svg viewBox="0 0 64 48" className="w-9 md:w-14" fill="none" stroke="black" strokeWidth="2.5">
          <path d="M2 4h8l6 26h32l6-20H12" />
          <circle cx="22" cy="40" r="4" />
          <circle cx="44" cy="40" r="4" />
        </svg>
        {count > 0 && (
          <span className="absolute -top-1 right-0 md:right-3 min-w-5 h-5 px-1 rounded-full bg-brand text-xs font-bold grid place-items-center">
            {count}
          </span>
        )}
      </Link>

      <span className="hidden sm:block w-0.5 h-16 bg-brand shrink-0" />

      {/* Belum login: Masuk/Daftar. Sudah login: nama + tombol Keluar. */}
      {user ? (
        <div className="flex items-center gap-3 shrink-0">
          {/* Link Admin cuma muncul untuk role admin. Ini sekadar menyembunyikan menu;
              pengamannya tetap di backend (lihat catatan di ProtectedRoute). */}
          {user.role === 'admin' && (
            <Link to="/admin" className="text-xs md:text-sm font-bold underline">Admin</Link>
          )}
          {/* Riwayat & status pesanan (T2) — untuk semua user yang login */}
          <Link to="/orders" className="text-xs md:text-sm font-bold underline">Pesanan</Link>
          <span className="hidden lg:block max-w-32 truncate text-sm">Hai, {user.name}</span>
          <button
            onClick={logout}
            className="whitespace-nowrap bg-brand rounded-2xl px-3 md:px-8 h-10 md:h-14 text-xs md:text-sm font-bold hover:brightness-95"
          >
            Keluar
          </button>
        </div>
      ) : (
        <Link
          to="/login"
          className="shrink-0 whitespace-nowrap bg-brand rounded-2xl px-3 md:px-8 h-10 md:h-14 grid place-items-center text-xs md:text-sm font-bold hover:brightness-95"
        >
          Masuk/Daftar
        </Link>
      )}
    </header>
  )
}
