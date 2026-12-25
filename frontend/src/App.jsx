import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Home from './pages/Home'
import ProductPage from './pages/ProductPage'
import CartPage from './pages/CartPage'
import AuthPage from './pages/AuthPage'
import AdminPage from './pages/AdminPage'
import OrdersPage from './pages/OrdersPage'

function NotFound() {
  return (
    <div className="text-center py-20">
      <p className="mb-4">Halaman tidak ditemukan.</p>
      <Link to="/" className="underline font-bold">Kembali ke beranda</Link>
    </div>
  )
}

// URUTAN pembungkus penting: CartProvider butuh useAuth(), jadi harus berada DI DALAM
// AuthProvider. Router paling luar karena Link/useNavigate dipakai di dalam semuanya.
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <Routes>
            {/* Grup 1: layout dengan sidebar kategori (beranda saja) */}
            <Route element={<Layout />}>
              <Route index element={<Home />} />
            </Route>

            {/* Grup 2: layout tanpa sidebar */}
            <Route element={<Layout sidebar={false} />}>
              <Route path="products/:id" element={<ProductPage />} />
              <Route path="login" element={<AuthPage mode="login" />} />
              <Route path="register" element={<AuthPage mode="register" />} />

              {/* Wajib login: kalau belum, ProtectedRoute melempar ke /login */}
              <Route element={<ProtectedRoute />}>
                <Route path="cart" element={<CartPage />} />
                <Route path="/orders" element={<OrdersPage />} />
              </Route>

              {/* Wajib login DAN role admin */}
              <Route element={<ProtectedRoute role="admin" />}>
                <Route path="admin" element={<AdminPage />} />
              </Route>

              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
