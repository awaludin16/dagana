# Task: Implement Product Image Management — Dagana

Kamu bertindak sebagai Senior Backend Engineer yang bertanggung jawab mengimplementasikan fitur Product Image Management pada project Dagana.

## 1. Project Context

Dagana adalah Multi-Tenant POS & Ordering Platform untuk usaha F&B, seperti food stall, restoran, coffee shop, dan bakery.

Arsitektur project menggunakan monorepo dengan teknologi:

- Backend: Laravel (PHP).
- Database: PostgreSQL.
- Frontend Admin: React + TypeScript + Vite.
- Frontend mobile: Flutter (rencana pengembangan).
- Infrastructure: Docker dan Docker Compose.
- Backend production: Render.
- Database production: Neon PostgreSQL.
- Frontend production: Vercel.
- Cache/queue: Redis (Upstash untuk production).

Struktur direktori utama:

```text
dagana/
├── apps/
│   ├── api/
│   ├── admin-web/
│   └── mobile/
├── packages/
├── infra/
├── compose.yaml
└── ...
```

Sesuaikan implementasi dengan struktur repository aktual. Jangan mengasumsikan seluruh direktori di atas sudah tersedia.

### Business rules

Dagana menggunakan model multi-tenant dengan ketentuan:

1. Satu user hanya memiliki satu business.
2. Satu business dapat memiliki banyak outlet.
3. Data produk merupakan milik business, bukan milik outlet secara individual.
4. Akses pengelolaan produk mengikuti membership, role, dan permission yang sudah diterapkan.
5. Semua operasi harus memastikan pengguna hanya dapat mengakses data business miliknya.

Jangan membuat ulang mekanisme autentikasi, membership, permission, atau tenant resolution yang sudah ada.

## 2. Objective

Implementasikan sistem pengelolaan gambar produk yang:

- Mendukung upload gambar produk.
- Mendukung penggantian gambar produk.
- Mendukung penghapusan gambar produk.
- Menyimpan file menggunakan Laravel Filesystem.
- Menggunakan local storage untuk development.
- Mendukung Cloudflare R2 sebagai object storage production.
- Menyediakan URL gambar melalui API.
- Dapat digunakan oleh Admin Web, QR Ordering, dan Flutter.
- Aman untuk arsitektur multi-tenant.

Implementasi harus mengikuti standar engineering yang sudah digunakan dalam project Dagana.

## 3. Architecture Decisions

Gunakan pendekatan berikut.

### A. Storage strategy

Development:

```dotenv
FILESYSTEM_DISK=public
```

File disimpan menggunakan Laravel local public disk.

Production:

```dotenv
FILESYSTEM_DISK=r2
```

File disimpan menggunakan Cloudflare R2 melalui S3-compatible API.

Jangan menyimpan file upload pengguna di direktori frontend atau repository Git.

Jangan menggunakan filesystem ephemeral milik Render sebagai penyimpanan permanen production.

### B. File organization

Gunakan struktur path berdasarkan business dan product:

```text
businesses/
└── {business_id}/
    └── products/
        └── {product_id}/
            └── {uuid}.{extension}
```

Contoh:

```text
businesses/1/products/15/550e8400-e29b-41d4-a716-446655440000.webp
```

Ketentuan:

- Gunakan UUID atau nama file random yang aman.
- Jangan menggunakan nama file asli dari pengguna sebagai nama file storage.
- Jangan menerima path storage langsung dari request pengguna.
- Jangan memperbolehkan user menentukan business_id untuk lokasi penyimpanan.
- Business ID harus berasal dari authenticated business context.
- File gambar tidak boleh dapat ditimpa oleh upload dari business lain.

### C. Database strategy

Untuk MVP, satu produk memiliki maksimal satu gambar utama.

Periksa terlebih dahulu struktur tabel `products` dan model yang sudah tersedia.

Jika belum tersedia kolom gambar, tambahkan nullable column:

```text
image_path
```

Simpan relative path, bukan URL absolut.

Jangan menyimpan binary gambar ke PostgreSQL.

Jangan membuat tabel `product_images` untuk MVP kecuali arsitektur atau requirements yang sudah ada memang mengharuskannya.

URL gambar harus dihasilkan oleh backend berdasarkan storage disk yang aktif.

## 4. Backend Implementation

Lakukan implementasi di `apps/api`.

### A. Laravel Filesystem

Periksa konfigurasi:

```text
config/filesystems.php
```

Pastikan tersedia:

1. Public local disk untuk development.
2. R2 disk untuk production.

Konfigurasi R2 harus mendukung environment variable:

```dotenv
FILESYSTEM_DISK=r2

R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_ENDPOINT=
R2_PUBLIC_URL=
R2_REGION=auto
```

Gunakan S3-compatible driver Laravel.

Periksa apakah dependency `league/flysystem-aws-s3-v3` sudah tersedia. Jika belum, tambahkan dependency yang kompatibel dengan versi Laravel dan PHP project.

Ketentuan R2:

- Gunakan endpoint S3 API untuk proses upload dan delete.
- Gunakan `R2_PUBLIC_URL` untuk menghasilkan public image URL.
- Jangan mengasumsikan endpoint S3 API merupakan URL publik untuk menampilkan gambar.
- Jangan mengirim ACL atau permission header yang tidak didukung oleh Cloudflare R2.
- Jangan hardcode credentials.
- Jangan mengaktifkan R2 secara otomatis ketika credentials belum tersedia.
- Dokumentasikan penggunaan public bucket dan temporary `r2.dev` URL untuk testing.
- Jelaskan bahwa custom domain dapat dikonfigurasikan kemudian.

Jangan membuat koneksi nyata ke R2 ketika menjalankan automated tests.

### B. Product upload validation

Gunakan validasi Laravel untuk upload gambar.

Ketentuan awal:

- Format: JPEG, JPG, PNG, WebP.
- Maksimal ukuran file: 5 MB.
- Maksimal dimensi gambar: 4096 x 4096 pixel.
- Validasi MIME type dan file image yang sebenarnya.
- Tolak SVG.
- Tolak file yang tidak valid.

Jangan menambahkan library image-processing baru kecuali benar-benar diperlukan. Jika dependency pengolahan gambar sudah tersedia, evaluasi sebelum menggunakannya.

### C. Upload dan update lifecycle

Implementasikan lifecycle gambar dengan aman.

**Upload gambar:**

1. Validasi request.
2. Verifikasi authenticated user dan business membership.
3. Pastikan produk merupakan milik business yang sedang aktif.
4. Upload file ke storage.
5. Simpan relative path pada produk.
6. Jika penyimpanan database gagal setelah file berhasil di-upload, hapus file baru agar tidak menjadi orphan.

**Replace gambar:**

1. Validasi file baru.
2. Simpan file baru menggunakan nama unik.
3. Update `image_path`.
4. Setelah perubahan database berhasil, hapus gambar lama.
5. Jika update database gagal, hapus file baru dan pertahankan gambar lama.

**Delete gambar:**

1. Pastikan pengguna memiliki permission yang sesuai.
2. Update `image_path` menjadi null.
3. Setelah perubahan database berhasil, hapus file lama.
4. Jangan menghapus file yang bukan milik produk atau business tersebut.

Gunakan service/action class sesuai pola arsitektur Laravel Dagana yang sudah ada.

Hindari meletakkan seluruh business logic di Controller.

Perhatikan bahwa operasi filesystem dan database tidak berada dalam satu transaksi atomik. Implementasikan error handling dan kompensasi agar kegagalan operasi tidak meninggalkan file yang tidak terkelola.

### D. Tenant isolation and permissions

Semua operasi gambar wajib mengikuti tenant isolation.

- Jangan hanya melakukan pencarian product berdasarkan ID tanpa business scope.
- Jangan mempercayai business_id dari request.
- Gunakan existing membership/business context.
- Gunakan existing authorization middleware atau policy.
- Ikuti permission pengelolaan produk yang sudah tersedia.
- Jangan memperkenalkan role atau permission baru tanpa kebutuhan yang jelas.

Pastikan skenario akses lintas business tidak memungkinkan user mengunggah, mengganti, melihat informasi internal, atau menghapus gambar produk milik business lain.

### E. API endpoint

Periksa terlebih dahulu endpoint Product CRUD yang sudah tersedia.

Utamakan konsistensi dengan API convention Dagana.

Jika belum tersedia mekanisme khusus, gunakan endpoint seperti:

```http
POST /api/v1/products/{product}/image
Content-Type: multipart/form-data
```

Field:

```text
image: file
```

Untuk mengganti gambar, endpoint upload yang sama dapat digunakan.

Untuk menghapus:

```http
DELETE /api/v1/products/{product}/image
```

Jangan membuat endpoint duplikat jika Product CRUD yang ada sudah menangani upload gambar dengan pola yang lebih tepat.

API response harus menyertakan:

```json
{
  "data": {
    "id": 15,
    "name": "Nasi Goreng",
    "image_path": "businesses/1/products/15/example.webp",
    "image_url": "https://storage.example.com/businesses/1/products/15/example.webp"
  }
}
```

Sesuaikan dengan API Resource dan response envelope yang sudah digunakan Dagana.

Ketentuan:

- `image_url` bernilai null jika produk belum memiliki gambar.
- `image_url` dihasilkan berdasarkan storage disk yang aktif.
- Jangan menyimpan absolute URL ke database.
- Jangan mengekspos credentials atau informasi konfigurasi storage.
- Pertahankan konsistensi response API dan error format yang sudah ada.

### F. Product deletion

Periksa proses penghapusan produk yang sudah ada.

Pastikan gambar produk ikut dibersihkan setelah penghapusan produk berhasil.

Jangan mengubah perilaku penghapusan produk yang sudah diterapkan tanpa alasan teknis.

Jika terdapat mekanisme soft delete, sesuaikan lifecycle gambar agar tidak merusak kebutuhan restore data.

## 5. Frontend Integration

Periksa implementasi Admin Web yang sudah tersedia di:

```text
apps/admin-web
```

Jika halaman manajemen produk sudah tersedia, integrasikan fitur:

- Menampilkan gambar produk.
- Upload gambar.
- Preview gambar sebelum upload.
- Mengganti gambar.
- Menghapus gambar.
- Menampilkan placeholder jika produk belum memiliki gambar.
- Menampilkan loading dan error state.
- Menampilkan validasi format dan ukuran gambar.

Ikuti pola API client, state management, form handling, dan UI components yang sudah digunakan.

Jangan menambahkan dependency frontend baru jika implementasi dapat menggunakan dependency yang sudah tersedia.

Jangan membuat aplikasi frontend baru.

Untuk Flutter, cukup pastikan API contract dapat digunakan oleh Flutter di masa mendatang. Tidak perlu mengimplementasikan UI Flutter apabila fase pengembangannya belum dimulai.

## 6. Docker and Development Environment

Periksa `compose.yaml` dan Dockerfile backend.

Pastikan file yang disimpan menggunakan local public disk tetap tersedia setelah container restart atau recreate.

Jika diperlukan, tambahkan persistent Docker volume khusus untuk storage upload development.

Ketentuan:

- Jangan mengubah konfigurasi database yang sudah ada.
- Jangan mengganggu konfigurasi Docker Desktop dan WSL 2.
- Jangan menghapus volume database.
- Jangan membuat mount baru yang menimpa direktori aplikasi atau storage yang sudah digunakan.
- Pastikan permission file dapat digunakan oleh user proses PHP dalam container.
- Hindari penggunaan chmod 777.

Pastikan mekanisme `storage:link` berjalan sesuai kebutuhan Laravel public disk.

## 7. Automated Testing

Buat Feature Tests untuk skenario berikut:

1. Berhasil upload gambar produk.
2. Berhasil mengganti gambar produk.
3. Gambar lama terhapus setelah replacement berhasil.
4. Berhasil menghapus gambar produk.
5. Produk tanpa gambar mengembalikan `image_url = null`.
6. File melebihi batas ukuran ditolak.
7. Format file yang tidak didukung ditolak.
8. User tanpa permission tidak dapat mengunggah gambar.
9. User business A tidak bisa mengubah gambar produk business B.
10. User business A tidak bisa menghapus gambar produk business B.
11. File baru dibersihkan jika penyimpanan database gagal.
12. Penghapusan produk mengikuti lifecycle gambar yang benar.

Gunakan:

```php
Storage::fake('public');
```

atau disk fake lain yang sesuai.

Jangan menggunakan credentials R2 sungguhan dalam testing.

Pastikan test menggunakan factory dan authorization fixture yang sesuai dengan implementasi Dagana.

## 8. Documentation

Perbarui dokumentasi engineering yang relevan.

Minimal dokumentasikan:

### Local development

```dotenv
FILESYSTEM_DISK=public
```

Lokasi penyimpanan file lokal, kebutuhan Docker volume, dan cara mengakses gambar.

### Production configuration

Dokumentasikan environment variable R2:

```dotenv
FILESYSTEM_DISK=r2
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_ENDPOINT=
R2_PUBLIC_URL=
R2_REGION=auto
```

Jelaskan cara memperoleh konfigurasi dari Cloudflare R2.

Jelaskan bahwa:

- API endpoint R2 berbeda dari public URL.
- Public bucket harus dikonfigurasikan secara eksplisit.
- `r2.dev` hanya untuk development/testing.
- Credentials tidak boleh dimasukkan ke repository.
- Storage local Render tidak cocok untuk penyimpanan permanen pada Free Web Service.

Tambahkan contoh request dan response API untuk upload, replace, dan delete.

## 9. Engineering Rules

Ikuti ketentuan engineering Dagana:

1. Pertahankan pemisahan business logic dan HTTP layer.
2. Gunakan service/action class mengikuti pola existing project.
3. Gunakan dependency dan versi package yang kompatibel dengan lockfile.
4. Jangan melakukan refactoring besar di luar scope fitur.
5. Jangan mengubah API contract lain tanpa alasan kuat.
6. Gunakan migration yang reversible.
7. Terapkan tenant isolation pada seluruh operasi.
8. Jangan menghardcode secret, storage endpoint, atau domain.
9. Jangan menambahkan dependency tanpa mengevaluasi dependency existing.
10. Gunakan Git dengan commit yang terfokus.
11. Kerjakan seluruh implementasi dari environment Docker yang sudah tersedia.
12. Gunakan Bahasa Indonesia untuk laporan dan penjelasan kepada saya.

## 10. Implementation Workflow

Kerjakan berdasarkan urutan berikut:

### Phase 1 — Repository Audit

Periksa:

- Struktur monorepo.
- Laravel version dan PHP version.
- Product migration, model, controller, resource, service/action.
- Tenant scoping dan authorization.
- Existing API routes.
- Existing Admin Web product management.
- `config/filesystems.php`.
- Docker Compose dan Dockerfile.
- Existing tests dan coding conventions.

Sampaikan ringkasan hasil audit, termasuk file yang akan diubah dan keputusan teknis.

Jangan langsung membuat implementasi sebelum memahami struktur existing project.

### Phase 2 — Backend Storage Foundation

Implementasikan:

- Laravel local storage.
- R2-compatible storage configuration.
- Environment configuration.
- Database image path.
- Storage service/action.
- Upload, replace, dan delete.
- API Resource `image_url`.
- Product deletion lifecycle.

### Phase 3 — Frontend Integration

Integrasikan fitur gambar pada existing Product Management Admin Web jika UI dan workflow-nya sudah tersedia.

### Phase 4 — Testing and Quality Assurance

Jalankan:

- Laravel Pint.
- Backend Feature Tests.
- Frontend lint.
- Type checking.
- Frontend tests yang relevan.
- Frontend build.

Jika ada test atau command yang gagal, analisis penyebabnya dan perbaiki apabila masih dalam scope fitur.

Jangan mengklaim test berhasil jika belum dijalankan.

### Phase 5 — Documentation and Git

Perbarui dokumentasi.

Buat commit terfokus apabila seluruh pemeriksaan berhasil.

Gunakan commit message:

```text
feat(api): implement product image management
```

Jika frontend dan backend memiliki perubahan yang tidak cocok dimasukkan dalam satu commit, pisahkan commit sesuai konvensi repository.

## 11. Definition of Done

Fitur dinyatakan selesai apabila:

- Upload gambar berfungsi pada local development.
- Local storage tidak kehilangan file akibat container restart.
- R2 configuration tersedia tanpa hardcoded credentials.
- Upload, replace, dan delete berjalan sesuai business rules.
- Product API mengembalikan `image_url` yang valid.
- Tenant isolation dan permission sudah diuji.
- File lifecycle tidak meninggalkan orphan akibat kegagalan normal yang sudah ditangani.
- Existing Admin Web dapat menggunakan gambar produk jika UI terkait tersedia.
- Automated tests lulus.
- Lint, type checking, dan build relevan lulus.
- Dokumentasi penggunaan local dan production tersedia.

## 12. Important Constraints

- Jangan mengarang struktur project atau nama class yang belum diperiksa.
- Jangan menimpa implementasi existing yang masih valid.
- Jangan mengubah konfigurasi email Dagana.
- Jangan mengubah Sanctum authentication.
- Jangan mengubah deployment backend/frontend di luar kebutuhan fitur.
- Jangan membuat bucket atau menggunakan credentials R2 tanpa akses dan izin yang tersedia.
- Jangan mengklaim production R2 sudah berfungsi sebelum pengujian menggunakan konfigurasi R2 yang valid.
- Jika ada keputusan teknis yang belum dapat dipastikan, jelaskan asumsi dan pilih implementasi yang paling kompatibel dengan arsitektur existing.
- Jika menemukan masalah existing di luar scope, dokumentasikan tanpa melakukan refactoring yang tidak diminta.

**Prioritas utama: membangun storage abstraction yang stabil, aman untuk multi-tenant, dan dapat digunakan oleh semua frontend Dagana tanpa ketergantungan pada lokasi penyimpanan file.**