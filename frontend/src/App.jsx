import Layout from './components/Layout'
import Home from './pages/Home'

// App cuma merakit: "kerangka" (Layout) + "isi halaman" (Home).
// Nanti kalau sudah pakai react-router, <Home /> diganti <Outlet /> di Layout,
// dan tiap halaman didaftarkan di router, bukan di sini.
export default function App() {
  return (
    <Layout>
      <Home />
    </Layout>
  )
}
