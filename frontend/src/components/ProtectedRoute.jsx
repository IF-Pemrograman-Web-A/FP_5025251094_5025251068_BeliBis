import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// "Satpam" untuk halaman yang wajib login. Dipasang sebagai route pembungkus:
//   <Route element={<ProtectedRoute />}>             halaman untuk semua yang login (cart)
//   <Route element={<ProtectedRoute role="admin" />}> halaman khusus admin
// Prop `role` opsional: kalau diisi, user juga harus punya role itu.
export default function ProtectedRoute({ role }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <p className="text-center py-20">Memuat…</p>

  // `state.from` = alamat yang tadinya mau dibuka. AuthPage memakainya untuk
  // mengembalikan user ke sana setelah login, bukan selalu ke beranda.
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />

  // Sudah login tapi bukan role yang dibutuhkan. Tampilkan pesan, jangan redirect diam-diam,
  // supaya user tahu kenapa ia tidak bisa masuk.
  //
  // PENTING: ini cuma kenyamanan (UX), BUKAN keamanan. Kode frontend ada di browser user dan
  // bisa diubah siapa pun; mengakali pengecekan ini cuma butuh DevTools. Yang benar-benar
  // melindungi data adalah requireAdmin() di backend, yang menolak request dari non-admin
  // dengan 403 apa pun yang dilakukan frontend.
  if (role && user.role !== role)
    return (
      <div className="text-center py-20">
        <p className="mb-4">Kamu tidak punya akses ke halaman ini.</p>
        <Link to="/" className="underline font-bold">Kembali ke beranda</Link>
      </div>
    )

  return <Outlet />
}
