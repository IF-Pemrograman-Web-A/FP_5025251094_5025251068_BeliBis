# FP_5025251094_5025251068_BeliBis

Website E-Commerce bisnis dealer bis sistem Dealer to Customer (D2C)

**Fitur:** pencarian & filter produk (kategori, rentang harga) · auth session-cookie
(buyer/admin) · keranjang → checkout → pesanan `pending` → bayar simulasi `paid`
(stok berkurang otomatis) · riwayat & status pesanan · dashboard admin (CRUD produk
& kategori, kelola pesanan) · unggah gambar tervalidasi · PWA installable dengan
mode offline (antrean IndexedDB tersinkron otomatis) · aksesibel (label, alt, aria,
navigasi keyboard).

## ERD

<img width="987" height="613" alt="FP_ECommerce_PWeb_PDM-2026-12-22_09-11" src="https://github.com/user-attachments/assets/9a9de71d-e30f-41d3-8c5b-a408a8b5fe0b" />


## Endpoint

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/api/auth/register` | publik | daftar (role buyer) |
| POST | `/api/auth/login` | publik | login → cookie `PHPSESSID` |
| POST | `/api/auth/logout` | login | logout (sesi dihancurkan di server) |
| GET | `/api/auth/me` | login | user sesi,401 kalau belum login |
| GET | `/api/products` | publik | list + filter `?page&category_id&q&min_price&max_price` |
| GET | `/api/products/:id` | publik | detail (termasuk `categories_id`) |
| POST | `/api/products` | admin | tambah produk |
| PUT | `/api/products/:id` | admin | ubah produk |
| DELETE | `/api/products/:id` | admin | hapus —409 kalau pernah dipesan |
| GET | `/api/categories` | publik | list + `product_count` |
| POST | `/api/categories` | admin | tambah kategori |
| PUT | `/api/categories/:id` | admin | ubah kategori |
| DELETE | `/api/categories/:id` | admin | hapus —409 kalau masih dipakai produk |
| GET | `/api/cart` | login | lihat keranjang |
| POST | `/api/cart` | login | tambah item (`products_id`, `quantity`) |
| PATCH | `/api/cart/:id` | login | ubah jumlah (`quantity`) |
| DELETE | `/api/cart/:id` | login | hapus item |
| POST | `/api/orders` | login | checkout: cart → pesanan `pending`, keranjang dikosongkan |
| GET | `/api/orders` | login | riwayat pesanan saya (+ items, status) |
| POST | `/api/orders/:id/pay` | login | bayar: `pending → paid` + stok berkurang |
| GET | `/api/admin/orders` | admin | semua pesanan (+ `user_name`) |
| PATCH | `/api/admin/orders/:id` | admin | ubah status (`pending`/`paid`) |
| POST | `/api/images` | admin | unggah gambar →201 `{ path }` |

## Testing (A3)

### 1. Automated test — 23 test, tanpa dependensi

Butuh Node.js 18+ (sudah termasuk `node:test`, tidak perlu `npm install` apa pun):

```bash
node --test tests/
```

Harus berakhir dengan:

```
# tests 23
# pass 23
# fail 0
```

| File | Jumlah | Yang diuji |
|---|---|---|
| `tests/t2-api.test.mjs` | 16 | Klien API (`src/api/t2.js`): pembentukan BASE/URL (trailing slash, suffix `/api`), query filter produk, normalisasi response, pesan error backend, guard HTML, upload FormData, `credentials: include` |
| `tests/offline-queue.test.mjs` | 7 | Antrean offline IndexedDB (`public/offline.js`): simpan mutasi saat offline, sinkron berurutan saat online, berhenti saat koneksi putus, tolakan 4xx tidak diulang, reload setelah tersinkron |

Opsional — tambahkan ke `package.json` supaya bisa `npm test`:

```json
"scripts": { "test": "node --test tests/" }
```

### 2. Koleksi Postman

1. Import **`postman/BeliBis-API.postman_collection.json`** ke Postman.
2. Sesuaikan variabel collection **`base_url`** (default `http://localhost:8000/api`).
3. Aktifkan **Postman → Settings → Enable Cookie Jar** — sesi memakai cookie `PHPSESSID`.
4. Jalankan folder **Auth → Login** dulu (akun **admin** untuk folder Produk
   create/update/delete, Kategori, Pesanan admin, dan Gambar), lalu endpoint lain.
5. Folder **Keranjang** memakai path konvensi (`/cart`, `/checkout`) — cocokkan
   dengan `api/client.js` kalau berbeda.

Isi koleksi: Auth (4) · Produk (5) · Kategori (4) · Keranjang (5) · Pesanan (4) ·
Gambar (1) = **23 request**, lengkap dengan contoh body dan kode status yang
diharapkan.

---

## Struktur

```
/backend
|-- /config/database.php
|-- /database/schema.sql
|-- /public
      |-- uploads
      |-- 490d12c6f521efb3.svg+xml
      |-- .htaccess
      `-- index.php
|-- /src
      |-- auth.php
      |-- cart.php
      |-- categories.php
      |-- helpers.php
      |-- orders.php
      |-- products.php
      `-- uploads.php
`-- .env.example
/docs
|-- demo.mp4
`-- laporan.pdf
/frontend
|-- /public
      |-- /img
            |-- bus1.jpg
            |-- bus2.jpg
            `-- bus3.jpg
      |-- belibis-128.png
      |-- belibis-512.png
      |-- manifest.webmanifest
      |-- offline.js
      `-- sw.js
|-- /src
      |-- /api
            |-- client.js
            |-- index.js
            |-- mock.js
            `-- t2.js
      |-- /assets
            |-- hero.png
            |-- react.svg
            `-- vite.svg
      |-- /components
            |-- AdminOrders.jsx
            |-- Carousel.jsx 
            |-- CategoryManager.jsx
            |-- Footer.jsx
            |-- Header.jsx
            |-- ItemCard.jsx
            |-- Layout.jsx
            |-- Pagination.jsx
            |-- PriceFilter.jsx
            |-- ProductForm.jsx
            |-- ProductImage.jsx
            |-- ProtectedRoute.jsx
            |-- QtyStepper.jsx
            |-- SearchBar.jsx
            `-- Sidebar.jsx
      |-- /context
            |-- AuthContext.jsx
            `-- CartContext.jsx
      |-- /pages
            |-- AdminPage.jsx
            |-- AuthPage.jsx 
            |-- CartPage.jsx
            |-- Home.jsx
            |-- OrdersPage.jsx
            `-- ProductPage.jsx
      |-- /utils/format.js
      |-- App.css
      |-- App.jsx
      |-- index.css
      `-- main.jsx
|-- /tests
      |-- offline-queue.test.mjs
      `-- t2-api.test.mjs
|-- .gitignore 
|-- README.md
|-- eslint.config.js
|-- index.html
|-- package-lock.json
|-- package.json
|-- vercel.json
`-- vite.config.js
/postman
|-- collections
|-- globals/workspace.globals.yaml
`-- BeliBis-API.postman_collection.json
.gitignore
README.md
admin_cookies.txt
package.json
package-lock.json
```

## Video Demo

[demo.mp4](https://github.com/IF-Pemrograman-Web-A/FP_5025251094_5025251068_BeliBis/blob/main/docs/demo.mp4)

## Laporan

[laporan.pdf](https://github.com/user-attachments/files/36844509/laporan.pdf)

alt:
[laporan.pdf](https://github.com/IF-Pemrograman-Web-A/FP_5025251094_5025251068_BeliBis/blob/main/docs/laporan.pdf)

