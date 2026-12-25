/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../api'

// CONTEXT = "papan pengumuman global". Siapa pun komponen di bawah <AuthProvider>
// bisa baca `user` / panggil login() lewat useAuth(), tanpa oper props berlapis-lapis.
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)

  // Backend memakai SESI COOKIE: browser yang menyimpan & mengirimnya otomatis, jadi
  // frontend tidak bisa "melihat" apakah sedang login. Satu-satunya cara tahu adalah
  // bertanya ke backend (GET /auth/me) saat aplikasi dibuka. Selama jawabannya belum
  // datang, `loading` = true supaya ProtectedRoute tidak salah menendang user ke /login.
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .catch(() => {}) // 401 = belum login, itu normal, bukan error
      .finally(() => setLoading(false))
  }, [])

  // login & register di backend langsung mengembalikan objek user (sesi sudah dibuat di server)
  const login = async (email, password) => setUser(await api.login(email, password))
  const register = async (name, email, password) => setUser(await api.register(name, email, password))
  const logout = async () => {
    // Sesi harus dihancurkan di SERVER; kalau cuma setUser(null), cookie masih valid
    // dan setelah refresh user otomatis login lagi.
    await api.logout().catch(() => {})
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
