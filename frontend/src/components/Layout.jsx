import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Header from './Header'
import Sidebar from './Sidebar'
import Footer from './Footer'

const isDesktop = () => window.matchMedia('(min-width: 768px)').matches

// Sekarang jadi "route layout": isi halaman tidak lagi lewat {children}, tapi lewat <Outlet />,
// yaitu lubang tempat React Router memasang halaman yang cocok dengan URL.
// Header/Sidebar/Footer tetap, hanya isi <Outlet /> yang berganti saat pindah halaman.
//
// Prop `sidebar`: beranda butuh sidebar kategori, halaman produk/cart/login tidak.
export default function Layout({ sidebar = true }) {
  const [sidebarOpen, setSidebarOpen] = useState(isDesktop)

  // Di HP sidebar menutupi layar; setelah user memilih kategori, tutup otomatis.
  const closeOnMobile = () => { if (!isDesktop()) setSidebarOpen(false) }

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        showMenu={sidebar}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
      />

      <div className="flex flex-1 relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 bg-brand rounded-b-xl px-6 md:px-10 py-1 text-xs whitespace-nowrap">
          Location: Surabaya Timur
        </div>

        {sidebar && sidebarOpen && (
          <div
            className="md:hidden absolute inset-0 z-20 bg-black/30"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {sidebar && <Sidebar open={sidebarOpen} onNavigate={closeOnMobile} />}

        <main className="flex-1 min-w-0 px-4 md:px-12 pt-14 pb-8">
          <Outlet />
        </main>
      </div>

      <Footer />
    </div>
  )
}
