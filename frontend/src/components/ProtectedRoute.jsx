import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// "Satpam" untuk halaman yang wajib login (cart). Dipasang sebagai route pembungkus:
//   <Route element={<ProtectedRoute />}> <Route path="cart" .../> </Route>
export default function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <p className="text-center py-20">Memuat…</p>

  // `state.from` = alamat yang tadinya mau dibuka. AuthPage memakainya untuk
  // mengembalikan user ke sana setelah login, bukan selalu ke beranda.
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />

  return <Outlet />
}
