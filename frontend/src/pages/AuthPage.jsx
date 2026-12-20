import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const input =
  'w-full h-12 bg-main px-4 outline-none focus:ring-2 focus:ring-brand placeholder:text-black/40'

// ---------------------------------------------------------------------------
// JAWABAN "cara ganti card login <-> register":
// Login & register itu SATU komponen, dua mode. Modenya ditentukan oleh URL
// (/login atau /register), bukan oleh state tersembunyi. Keuntungannya:
//   - tombol Back di browser bekerja, dan /register bisa di-link langsung
//   - "ganti card" cukup <Link>, tanpa useState tambahan
//   - isi form beda cuma lewat kondisi: {!isLogin && <field nama>}
// ---------------------------------------------------------------------------
export default function AuthPage({ mode }) {
  const { user } = useAuth()
  const location = useLocation()
  const from = location.state?.from ?? '/'

  // Sudah login (atau baru saja berhasil login/register) -> pergi ke tujuan awal.
  // Redirect-nya otomatis karena `user` berubah; handler submit tidak perlu navigate().
  if (user) return <Navigate to={from} replace />

  return (
    <div className="flex justify-center">
      {/* key={mode}: React menganggap form login dan form register sebagai komponen
          BERBEDA, jadi saat pindah, isian & pesan error lama terhapus sendiri.
          Tanpa key, <AuthForm> yang sama dipakai ulang dan isiannya terbawa. */}
      <AuthForm key={mode} mode={mode} />
    </div>
  )
}

function AuthForm({ mode }) {
  const { login, register } = useAuth()
  const location = useLocation()
  const isLogin = mode === 'login'

  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // set('email') menghasilkan handler onChange untuk field email: satu fungsi, semua input
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(e) {
    e.preventDefault() // tanpa ini browser reload halaman
    setError('')
    setBusy(true)
    try {
      if (isLogin) await login(form.email, form.password)
      else await register(form.name, form.email, form.password)
      // sukses: AuthPage akan me-redirect, form ini hilang. Tidak perlu setBusy(false).
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="w-full max-w-md bg-soft p-6 md:p-8 flex flex-col gap-4">
      <h1 className="text-3xl font-bold text-center mb-2">{isLogin ? 'Masuk' : 'Daftar'}</h1>

      {/* Hanya mode register yang punya field nama (kolom users.name, maks 60 karakter) */}
      {!isLogin && (
        <label className="flex flex-col gap-1 text-sm">
          Nama
          <input
            className={input}
            value={form.name}
            onChange={set('name')}
            maxLength={60}
            required
            autoComplete="name"
          />
        </label>
      )}

      <label className="flex flex-col gap-1 text-sm">
        Email
        <input
          className={input}
          type="email"
          value={form.email}
          onChange={set('email')}
          maxLength={100}
          required
          autoComplete="email"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm">
        Password
        <input
          className={input}
          type="password"
          value={form.password}
          onChange={set('password')}
          minLength={6}
          required
          autoComplete={isLogin ? 'current-password' : 'new-password'}
        />
      </label>

      {/* role: kita TIDAK mengirim role dari form. Itu harus ditentukan backend
          (default 'buyer'); kalau dikirim dari browser, siapa pun bisa daftar jadi admin. */}

      {error && (
        <p role="alert" className="text-sm bg-header px-3 py-2">
          {error}
        </p>
      )}

      <button
        disabled={busy}
        className="h-12 bg-brand rounded-2xl font-bold hover:brightness-95 disabled:opacity-60"
      >
        {busy ? 'Memproses…' : isLogin ? 'Masuk' : 'Daftar'}
      </button>

      <p className="text-sm text-center">
        {isLogin ? 'Belum punya akun? ' : 'Sudah punya akun? '}
        {/* state diteruskan supaya tujuan awal ("from") tidak hilang saat pindah card */}
        <Link
          to={isLogin ? '/register' : '/login'}
          state={location.state}
          className="font-bold underline"
        >
          {isLogin ? 'Daftar' : 'Masuk'}
        </Link>
      </p>
    </form>
  )
}
