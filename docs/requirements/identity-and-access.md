# Requirement — Identity & Access

> **Jenis dokumen:** Functional / non-functional requirements
> **Status:** Draft
> **Tujuan:** Mengatur identitas, onboarding, Business/Outlet, membership, role, permission, dan employee.

Dokumen ini adalah sumber requirement untuk cakupan yang disebutkan. Interpretasi teknis berada di `docs/architecture/`; acceptance criteria implementasi berada di `docs/planning/phase-targets.md`. Jika behavior diubah, perbarui dokumen ini dan catat keputusan yang relevan.

---

## Organization & Multi-Tenancy

### 1 Core Organization Model

Model organisasi:

```text
User
  ↓
Business Membership
  ↓
Business
  ↓
Outlet Access
  ↓
Permissions
```

Bukan:

```text
User
  ↓
Fixed Role
  ↓
Fixed Application
```

Role tidak boleh menentukan seluruh pengalaman aplikasi secara kaku.

---

---

## Owner-as-Operator Model

Ini merupakan **keputusan product utama Dagana**.

### 1 Owner Dapat Berjualan

Owner harus dapat melakukan seluruh aktivitas operasional yang dibutuhkan tanpa harus membuat akun Cashier terlebih dahulu.

Contoh:

```text
Owner
  ↓
Login
  ↓
Open Cash Session
  ↓
POS
  ↓
Sell
  ↓
Payment
  ↓
Close Cash Session
```

Tidak boleh ada requirement:

```text
Owner
  ↓
Create Cashier
  ↓
Assign Cashier
  ↓
Login Cashier
  ↓
Start Selling
```

untuk merchant yang hanya dijalankan oleh satu orang.

---

---

## Single Operator Mode

Dagana harus mendukung mode:

> **Single Operator**

Digunakan untuk merchant yang menjalankan bisnis sendiri.

Contoh:

```text
Pak Budi
   ↓
Owner
   ↓
Warung Budi
   ↓
1 Outlet
   ↓
Pak Budi jualan sendiri
```

Pada kondisi ini, Dagana tidak perlu menampilkan:

- employee management
- shift scheduling
- role administration
- employee assignment

sebagai bagian dari onboarding awal.

Fitur tersebut baru muncul ketika merchant membutuhkannya.

---

---

## Onboarding

Onboarding harus mengikuti kebutuhan merchant, bukan struktur enterprise.

### 1 Target Flow

```text
Register
   ↓
Business Name
   ↓
Outlet
   ↓
Add Menu
   ↓
Start Selling
```

Verifikasi email tidak termasuk prasyarat register/setup; gate-nya berada tepat sebelum transaksi pertama (lihat bagian Verifikasi Email).

### 2 First-Time Merchant

Setelah registration:

```text
Create User
      ↓
Create Business
      ↓
Create First Outlet
      ↓
Create Owner Membership
      ↓
Grant Default Owner Permissions
      ↓
Add Menu
      ↓
Ready to Sell
```

### 3 Primary CTA

Aplikasi harus memiliki entry point yang jelas:

> **Mulai Jualan**

bukan:

> Kelola Organisasi

atau:

> Setup Business

Dashboard tetap tersedia, tetapi aktivitas menjual harus menjadi workflow utama.

---

---

## User, Membership, Role & Permission

### 1 User dan Business

Satu User hanya terhubung dengan **satu Business**. Satu Business dimiliki oleh satu Owner dan dapat mempunyai banyak Outlet serta banyak akun employee. User tidak dapat bergabung ke Business lain menggunakan akun yang sama.

Model:

```text
Business
  ├── Owner User (tepat satu)
  ├── Employee Users
  └── Many Outlets
```

Business Membership tetap digunakan untuk menyimpan hubungan User dengan Business, role, status, dan outlet access, tetapi setiap User hanya boleh memiliki satu membership aktif dan satu Business sepanjang model MVP. Tegakkan aturan ini dengan unique constraint, validasi backend, dan test.

### 2 Outlet Access

User dapat diberi akses ke satu atau beberapa Outlet dalam Business-nya. Owner memiliki akses ke seluruh Outlet secara default. Semua permintaan tetap harus memvalidasi `business_id`, membership, dan `outlet_id` di backend.

---

## Role sebagai Permission Preset

MVP hanya memiliki tiga role preset:

- `OWNER`: kontrol penuh terhadap Business dan operasional.
- `MANAGER`: mengelola operasional dan employee sesuai permission yang diberikan; tidak dapat menonaktifkan atau mengambil alih Owner.
- `CASHIER`: menjalankan penjualan, pembayaran, dan Cash Session sesuai permission.

**Revisi (2026-11-17, disetujui): izin tambahan per member.** Owner dapat memberikan atau mencabut izin tambahan (`extra_permissions`) dari katalog `resource.action` di luar preset role untuk setiap member, saat membuat maupun mengubah member. Izin efektif member = preset role ∪ izin tambahan. Preset role tidak dapat dicabut. Hanya Owner yang dapat mengatur izin tambahan. UI menampilkan izin sebagai toggle berlabel ramah pengguna; string katalog mentah tidak boleh ditampilkan.

Baseline akses role:

| Kapabilitas | Owner | Manager | Cashier |
|---|---:|---:|---:|
| POS, order, pembayaran, Cash Session | Ya | Ya | Ya |
| Kelola catalog/menu | Ya | Ya | Tidak |
| Ubah stok menu pada outlet yang diakses | Ya | Ya | Ya |
| Lihat laporan | Ya | Ya | Tidak |
| Kelola employee dan outlet access | Ya | Ya, kecuali Owner/permission | Tidak |
| Ubah pengaturan bisnis/billing | Ya | Terbatas | Tidak |

Akses aktual tetap ditentukan oleh permission preset dan outlet scope yang diperiksa backend. Manager tidak dapat mengubah Owner atau memberikan hak yang lebih tinggi daripada hak yang dimilikinya.

**Revisi (2026-11-21, disetujui): stok sebagai penentu habis.** D-35 dibatalkan, termasuk `products.update_availability`. Cashier menerima `products.update_stock` sehingga dapat menandai menu habis lewat stok 0 pada outlet yang ia akses tanpa memperoleh `products.update` (master catalog tetap milik Owner/Manager).

Tidak ada role `INVENTORY`, `KITCHEN`, `STAFF`, atau custom role pada MVP. Kebutuhan akses khusus ditangani melalui permission yang tersedia dan outlet access, bukan dengan menambah role baru.

Role adalah preset awal; authorization tetap berdasarkan permission preset dan scope Business/Outlet. Owner dapat langsung berjualan tanpa membuat akun Cashier.

---

## Permission Model

Permission memakai pola `resource.action`. Katalog awal:

```text
business.read
business.update

outlets.read
outlets.create
outlets.update
outlets.delete

members.read
members.invite
members.update
members.delete

categories.read
categories.create
categories.update
categories.delete

products.read
products.create
products.update
products.update_stock
products.delete

orders.read
orders.create
orders.update
orders.cancel

payments.read
payments.create
payments.refund

cash.read
cash.open
cash.cash_in
cash.cash_out
cash.close
cash.reconcile

reports.read
reports.export

qr.read
qr.manage

kitchen.read
kitchen.update_status

billing.read
billing.manage_settings

audit.read
settings.read
settings.update
```

### 1 Authorization Rules

- Backend memeriksa permission dan Business/Outlet scope pada setiap operasi; menyembunyikan tombol di frontend bukan pengamanan.
- `delete` berarti menghapus record, bukan soft-delete. Gunakan `delete` hanya untuk resource yang aman dihapus; untuk master data yang masih punya referensi historis, gunakan perubahan status/deaktivasi melalui permission `update` dan method `PATCH`.
- User/member yang tidak lagi boleh mengakses Business dinonaktifkan melalui `PATCH /api/v1/members/{membership}` dengan field `status` dan permission `members.update`. Deaktivasi mencabut token tetapi mempertahankan record membership dan outlet access; reaktivasi memakai role dan outlet yang sama. `DELETE /api/v1/members/{membership}` dengan permission `members.delete` melakukan hard delete membership employee; hanya Owner yang boleh, tidak dapat menghapus Owner atau dirinya sendiri, token dicabut, dan user dipertahankan untuk atribusi historis. Member yang masih direferensikan data historis (order, pembayaran, kas) ditolak `422` dan harus dinonaktifkan alih-alih dihapus.
- Order selesai, payment, cash movement, dan audit log **tidak boleh dihapus permanen**. Koreksi dilakukan melalui cancel, refund, reversal, atau adjustment yang tercatat.
- Business tidak memiliki permission `business.delete` pada MVP; perubahan pengaturan Business memakai `business.update`. Penghapusan Business belum diimplementasikan.
- Perubahan role hanya dapat dilakukan Owner; Manager tidak dapat mengubah role Owner atau menaikkan hak aksesnya sendiri.
- Permission efektif dan outlet access harus dites di backend; role name saja tidak cukup untuk memberi akses.

### 2 Pengelolaan Role

MVP tidak menyediakan custom role. Role preset dikelola terpusat dan tidak dapat diedit oleh merchant. Satu-satunya penyesuaian izin yang diizinkan adalah izin tambahan per member dari katalog yang sudah disetujui (revisi 2026-11-17 di atas); permission baru memerlukan revisi PRD/ADR.

---

## Owner Default Permissions

Owner memperoleh seluruh permission yang relevan untuk Business dan seluruh Outlet miliknya. Owner dapat langsung membuka Cash Session, mengakses POS, membuat order, mencatat pembayaran, mengelola menu, melihat laporan, dan mengelola employee tanpa konfigurasi tambahan.

---

---

## Employee Management

Employee tidak wajib dibuat pada onboarding.

Employee management hanya dibutuhkan ketika merchant mulai bekerja dengan orang lain.

Flow (MVP, disetujui 2026-11-16 — direct-create tanpa email invitation):

```text
Owner/Manager
  ↓
Employee Management
  ↓
Buat Akun Employee (nama, email, password awal dari operator)
  ↓
Select Role (hanya MANAGER / CASHIER)
  ↓
Select Outlet Access
  ↓
Employee Ready
```

Owner tetap dapat menggunakan POS setelah employee ditambahkan.

---
## Verifikasi Email dan Atur Ulang Password

Keputusan (2026-11-18, direvisi 2026-11-26): verifikasi email hanya wajib untuk akun self-register (Owner), dan gate-nya berada pada transaksi pertama—bukan pada onboarding.

- Registrasi mandiri membuat akun tanpa `email_verified_at` dan mengirim email verifikasi. Login, onboarding Business/Outlet, pembuatan outlet tambahan, dan pengelolaan katalog tetap diizinkan. Endpoint transaksi (`orders`, `payments/confirm`, `cash-sessions` write) serta `POST /members` ditolak `403` sampai email terverifikasi.
- Setelah onboarding selesai (`membership` tersedia) dan selama email belum terverifikasi, admin-web menampilkan alert in-app di layout workspace: status setup selesai, ajakan verifikasi sebelum menggunakan fitur yang digate, tombol kirim ulang tautan, dan tombol perbarui status dari `/me`.
- Akun employee yang dibuat langsung oleh Owner otomatis terverifikasi (Owner memvouch email karyawan); karyawan tidak menerima email verifikasi.
- Tautan verifikasi bertanda tangan (kedaluwarsa 60 menit) dan hanya valid untuk satu email; tautan kedaluwarsa/invalid ditolak.
- User yang terdaftar sebelum fitur ini tidak diwajibkan verifikasi ulang (grandfathered).
- Lupa password: user memasukkan email, sistem selalu menjawab dengan pesan sama (tidak membocorkan keberadaan akun), dan mengirim tautan reset ke email terdaftar (kedaluwarsa 60 menit).
- Reset password memperbarui password dan mencabut semua sesi token user; respons konsisten dan throttle per permintaan.
- Tautan verifikasi/reset membuka halaman admin-web (`/verify-email`, `/reset-password`); POS mobile cukup membuka URL halaman reset web lewat browser.
