import Header from './Header'
import Sidebar from './Sidebar'
import Footer from './Footer'

// Kerangka yang SAMA di semua halaman: header di atas, sidebar di kiri, footer di bawah.
// Isi yang beda-beda per halaman masuk lewat `children`.
export default function Layout({ children }) {
  return (
    // min-h-screen + flex-col: footer selalu nempel di dasar layar walau konten sedikit
    <div className="min-h-screen flex flex-col">
      <Header />

      {/* flex-1: bagian tengah mengambil semua sisa tinggi.
          relative: jadi patokan buat location pill yang absolute */}
      <div className="flex flex-1 relative">
        {/* Location pill menempel di bawah header, di tengah */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 bg-brand rounded-b-xl px-10 py-1 text-xs">
          Location: Surabaya Timur
        </div>

        <Sidebar />

        {/* min-w-0 penting: tanpa ini, konten lebar (carousel/grid) bisa
            mendorong main melebar keluar layar karena flex item default min-width: auto */}
        <main className="flex-1 min-w-0 px-6 md:px-12 pt-14 pb-8">{children}</main>
      </div>

      <Footer />
    </div>
  )
}
