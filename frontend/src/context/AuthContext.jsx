/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../api'

// CONTEXT = "papan pengumuman global". Siapa pun komponen di bawah <AuthProvider>
// bisa baca `user` / panggil login() lewat useAuth(), tanpa oper props berlapis-lapis
// dari App sampai Header, Cart, ProductPage, dst.
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // Kalau ada token tersimpan, kita belum tahu siapa usernya sampai /auth/me selesai.
  // `loading` mencegah ProtectedRoute menendang user ke /login padahal dia sebenarnya login.
  const [loading, setLoading] = useState(() => !!localStorage.getItem('token'))

  useEffect(() => {
    if (!localStorage.getItem('token')) return
    api
      .me()
      .then(setUser)
      .catch(() => localStorage.removeItem('token')) // token kedaluwarsa/rusak -> buang
      .finally(() => setLoading(false))
  }, [])

  const save = ({ token, user }) => {
    localStorage.setItem('token', token)
    setUser(user)
  }
  const login = async (email, password) => save(await api.login(email, password))
  const register = async (name, email, password) => save(await api.register(name, email, password))
  const logout = () => {
    localStorage.removeItem('token')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
