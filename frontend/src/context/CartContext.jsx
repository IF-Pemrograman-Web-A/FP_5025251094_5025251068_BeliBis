/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../api'
import { useAuth } from './AuthContext'

// Cart dibuat global (context) karena dibutuhkan di tiga tempat sekaligus:
// badge angka di Header, tombol "Tambah ke keranjang" di ProductPage, dan CartPage.
// Sumber kebenarannya tetap di database (tabel cart_items); state di sini cuma cermin.
const CartContext = createContext(null)

export function CartProvider({ children }) {
  const { user } = useAuth()
  // Kita simpan juga userId pemilik data, supaya saat ganti akun data akun lama
  // tidak sempat tampil. `ready` dan `items` di bawah DIHITUNG dari sini (derived state),
  // bukan di-set manual saat logout.
  const [state, setState] = useState({ userId: null, items: [] })

  useEffect(() => {
    if (!user) return
    let ignore = false // cegah hasil fetch lama menimpa yang baru
    api.getCart().then((items) => {
      if (!ignore) setState({ userId: user.id, items })
    }).catch(() => {})
    return () => { ignore = true }
  }, [user])

  const ready = !!user && state.userId === user.id
  const items = ready ? state.items : []
  const loading = !!user && !ready

  const refresh = async () => setState({ userId: user.id, items: await api.getCart() })
  const add = async (productId, qty) => { await api.addToCart(productId, qty); await refresh() }
  const setQuantity = async (id, qty) => { await api.updateCartItem(id, qty); await refresh() }
  const remove = async (id) => { await api.removeCartItem(id); await refresh() }
  const checkout = async () => { const order = await api.checkout(); await refresh(); return order }

  const count = items.reduce((s, i) => s + i.quantity, 0)
  const total = items.reduce((s, i) => s + Number(i.product.price) * i.quantity, 0)

  return (
    <CartContext.Provider value={{ items, loading, count, total, add, setQuantity, remove, checkout }}>
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => useContext(CartContext)
