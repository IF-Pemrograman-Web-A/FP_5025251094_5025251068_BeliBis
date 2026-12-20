import { useState } from 'react'
import Header from './Header'
import Sidebar from './Sidebar'
import Footer from './Footer'

export default function Layout({ children }) {
  // STATE sidebar dipegang di Layout (bukan di Header/Sidebar) karena dua-duanya butuh:
  // Header punya tombolnya, Sidebar yang membuka/menutup. Pola "lifting state up":
  // state ditaruh di parent terdekat yang menaungi kedua komponen itu.
  // Default: terbuka di desktop (>=768px), tertutup di HP supaya tidak menutupi konten.
  const [sidebarOpen, setSidebarOpen] = useState(
    () => window.matchMedia('(min-width: 768px)').matches
  )

  return (
    <div className="min-h-screen flex flex-col">
      <Header onToggleSidebar={() => setSidebarOpen((o) => !o)} sidebarOpen={sidebarOpen} />

      <div className="flex flex-1 relative">
        {/* Location pill: z-20, di bawah sidebar (z-30) supaya drawer di HP menutupinya */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 bg-brand rounded-b-xl px-6 md:px-10 py-1 text-xs whitespace-nowrap">
          Location: Surabaya Timur
        </div>

        {/* Backdrop gelap, hanya di HP saat sidebar terbuka. Klik di luar = tutup. */}
        {sidebarOpen && (
          <div
            className="md:hidden absolute inset-0 z-20 bg-black/30"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        <Sidebar open={sidebarOpen} />

        <main className="flex-1 min-w-0 px-4 md:px-12 pt-14 pb-8">{children}</main>
      </div>

      <Footer />
    </div>
  )
}
