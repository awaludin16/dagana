# Requirement — Catalog & POS

> **Jenis dokumen:** Functional / non-functional requirements
> **Status:** Draft
> **Tujuan:** Mengatur konteks operasional, catalog, POS, fast selling, quick sale, dan order.

Dokumen ini adalah sumber requirement untuk cakupan yang disebutkan. Interpretasi teknis berada di `docs/architecture/`; acceptance criteria implementasi berada di `docs/planning/phase-targets.md`. Jika behavior diubah, perbarui dokumen ini dan catat keputusan yang relevan.

---

## Operational Model

Dagana memiliki dua konteks utama:

### Operational Mode

Digunakan ketika merchant ingin bekerja:

```text
Sell
Orders
Payments
Cash
Kitchen
```

### Business Mode

Digunakan ketika merchant ingin mengelola:

```text
Products
Employees
Reports
Settings
Billing
```

Keduanya berada dalam aplikasi yang sama.

---

---

## Catalog

Catalog harus sederhana untuk merchant kecil.

Merchant dapat mulai dengan:

```text
Category
Menu
Price
```

Tidak diwajibkan langsung membuat:

- modifier kompleks

Contoh:

```text
Es Kopi Susu
Rp15.000
```

sudah cukup untuk mulai menjual.

### Gambar menu

Merchant dapat menambahkan satu gambar per menu (JPEG/PNG/WebP, maks. 5 MB, 4096×4096; SVG ditolak) saat membuat menu atau lewat detail menu. Gambar disimpan di bucket khusus `dagana-product-images` dengan path `businesses/{business_id}/products/{product_id}/{uuid}.{ext}`; URL publik hanya dibangun dari konfigurasi khusus, bukan endpoint S3/MinIO internal. Tanpa gambar atau tanpa konfigurasi public URL, `image_url` bernilai `null`. Mengganti atau menghapus gambar memerlukan `products.update`; pengguna dengan `products.read` melihat detail secara read-only. Hapus permanen tidak tersedia di detail menu—hanya nonaktifkan/aktifkan kembali. Bila unggah gambar gagal saat membuat menu, menu tetap tersimpan, dialog ditutup, dan notifikasi memberitahu pengguna untuk mengulang lewat detail menu.

### Ketersediaan menu

Menu dapat dinonaktifkan secara global lewat toggle `Menu aktif` (`is_active = false`), ditandai habis untuk seluruh Business lewat `is_available = false` (field backend masih diterima, tidak lagi ditampilkan di form menu), atau ditandai habis hanya pada outlet tertentu dengan menetapkan stok 0 (mis. bahan habis di satu cabang). Penandaan habis per outlet tidak mengubah harga dan tidak memengaruhi outlet lain (D-39). Operator dengan akses outlet, termasuk kasier, mengatur ketersediaan outlet lewat halaman **Stok Menu**, bukan lewat POS atau daftar katalog (D-40).

### Kategori, menu, dan stok menu (D-40)

Web memakai satu halaman `/catalog` dengan dua tab: **Menu** dan **Kategori**. Tab aktif hanya menampilkan section tersebut (default `Menu`; pengguna tanpa `products.read` otomatis melihat `Kategori`). Navigasi sidebar grup **Operasional** memuat parent **Katalog** yang dapat dibuka; di dalamnya ada `Kategori dan menu` (`/catalog`) dan `Stok menu` (`/catalog/stock`). Form menu hanya memuat nama, harga, gambar, kategori (boleh kosong), dan toggle `Menu aktif`; toggle `Kategori aktif` dipakai di form kategori. Tidak ada input stok awal maupun toggle ketersediaan di form. Setelah menyimpan, halaman tetap terbuka dengan notifikasi.

Seluruh manajemen stok ada di `/catalog/stock` (permission `products.update_stock`). Halaman memuat pemilih outlet dan tabel dengan kolom Nama, Stok, Status stok (`Habis`/`Menipis`/`Cukup`), dan Tindakan. Tombol **Atur stok** membuka dialog yang menampilkan gambar, nama, dan harga menu, lalu toggle switch **Atur stok penjualan**. Bila toggle aktif, field **Stok tersedia** (wajib), **Peringatan stok menipis (opsional)**, dan **Alasan (opsional)** ditampilkan; bila dimatikan, stok tidak lagi dipantau (`quantity: null`). Menu tanpa stok tetap dapat dijual tanpa batas, ditampilkan sebagai `—` dengan status `Cukup`. Tombol **Tandai habis** menetapkan `quantity = 0` plus penanda `restore_to_unlimited` bila menu sebelumnya tanpa stok; pada menu yang sudah habis tombol berubah menjadi **Batalkan habis** dan mengembalikan kondisi tanpa batas untuk menu yang ditandai habis dari tanpa stok. Jika menu sebelumnya dipantau, user wajib mengisi angka stok baru saat habis dibatalkan. Alasan ledger diisi otomatis (`Mulai memantau stok`, `Ditandai habis`, `Habis dibatalkan`, `Stok tidak lagi dipantau`) dan tetap dapat diubah di dialog. Jika belum ada menu, halaman menampilkan tautan ke `/catalog`.

Merchant dapat, tetapi tidak wajib, memantau jumlah menu yang dapat dijual di tiap outlet (D-37). Jika stok dipantau, angka habis di outlet itu menolak penjualan dan menu tidak tampil sebagai tersedia di POS. Stok berkurang otomatis saat checkout dan dapat dikoreksi manual oleh OWNER/MANAGER/CASHIER yang memiliki akses outlet; setiap perubahan tercatat dalam ledger. Batas stok menipis default **10 porsi** dimaterialisasi saat stok pertama kali diisi; `0` menonaktifkan peringatan. Badge `Menipis` ditampilkan di Stok Menu dan POS. Notifikasi aktif dan ringkasan dashboard belum menjadi bagian MVP.

D-39 menghapus ketersediaan per outlet dan aksi cepat `Tandai habis` / `Jeda penjualan` dari POS serta daftar katalog. Tombol `Tandai habis` kini hanya tersedia di halaman Stok Menu; kasier memiliki permission `products.update_stock` untuk melakukan ini pada outlet yang diaksesnya. Tidak ada lagi status `Dijeda di outlet ini`, sehingga stok yang masih tersisa selalu dilaporkan tersedia kecuali master switch global mati.

---

---

## POS

POS adalah **core workflow Dagana**.

### 1 POS Principle

POS harus:

- cepat
- minim klik
- mudah dipahami
- usable di layar kecil
- tidak membutuhkan konfigurasi panjang

---

---

## Fast Selling Flow

Target flow:

```text
Open Cash Session
       ↓
POS
       ↓
Select Menu
       ↓
Cart
       ↓
Checkout
       ↓
Payment
       ↓
Transaction Complete
```

### 1 Returning Operator

Jika Cash Session masih aktif:

```text
Login
  ↓
Active Cash Session
  ↓
POS
```

Tidak perlu membuka session berulang kali.

---

---

## Quick Sale

Dagana dapat menyediakan konsep **Quick Sale** jika hasil validasi menunjukkan merchant sering menjual item yang belum terdaftar.

Contoh:

```text
Quick Sale
Rp10.000
```

Namun Quick Sale harus divalidasi sebelum menjadi bagian final MVP.

Tujuannya:

> Merchant tidak kehilangan transaksi hanya karena catalog belum lengkap.

---

---

## Order

Semua channel menggunakan Order Engine yang sama.

```text
POS
 ↓
Order Engine
 ↓
Payment
 ↓
Reporting
```

QR:

```text
QR
 ↓
Order Engine
 ↓
Payment
 ↓
Reporting
```

Order source:

```text
POS
QR
ADMIN
```

---
