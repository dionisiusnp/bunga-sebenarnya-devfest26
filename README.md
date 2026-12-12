# Bunga Sebenarnya

Alat hitung transparan untuk melihat biaya asli, bunga efektif tahunan, dan rasio kapasitas cicilan dari tawaran kredit, paylater, maupun pinjaman online—berbasis fakta angka tanpa saran keuangan.

---

## Demo Langsung

- **Aplikasi Live**: https://bunga-sebenarnya-344294241321.asia-east1.run.app (Google Cloud Run, akses publik, tanpa login)
- Tangkapan layar aplikasi tersedia pada formulir pengumpulan; demo langsung dapat dicoba di URL Cloud Run di atas.

---

## Cara mencoba cepat untuk juri

1. Buka aplikasi live pada tautan di atas: https://bunga-sebenarnya-344294241321.asia-east1.run.app.
2. Tekan **Demo otomatis** di bilah atas (atau di dalam modal **Panduan**) untuk menjalankan tur presentasi terpandu 5 langkah (`P2`, `P4`, `P6`, `S1`, `S2`) dengan panel kontrol di kiri bawah (`Sebelumnya`, `Lanjut`, `Keluar demo` atau tombol panah keyboard).
3. Atau pilih **Isi manual** lalu buka **Pilih skenario contoh** untuk mencoba skenario **Positif**, **Negatif**, maupun **Tepi**—setiap skenario langsung dihitung otomatis begitu dipilih tanpa perlu menekan **Hitung** lagi (kecuali skenario peringatan konfirmasi atau validasi).
4. Buka bagian **Kapasitas Kredit** lalu gunakan **Isi data contoh** (misalnya **S2 · Mepet**) yang juga langsung menghitung rasio DSR, ringkasan netral, dan perbandingan terhadap patokan `30%`, `35%`, dan `40%`.

---

## Permasalahan

Setiap hari masyarakat Indonesia menerima tawaran paylater, cicilan barang, maupun pinjaman online (pinjol) yang sering kali menonjolkan cicilan ringan atau bunga per bulan rendah, sementara biaya admin di muka, biaya layanan rutin per periode, dan tenor singkat harian membuat biaya sebenarnya jauh lebih tinggi. Di sisi lain, calon peminjam kerap tidak mengetahui apakah gabungan **seluruh cicilan bulanannya**—termasuk tawaran baru—masih berada di bawah atau sudah melebihi penghasilan bulanan mereka.

**Target pengguna:**
- Pekerja muda yang sering menjumpai penawaran cicilan elektronik, kendaraan, atau KTA.
- Mahasiswa dan pengguna paylater harian.
- Pekerja informal dengan penghasilan tidak tetap yang perlu mengukur cicilan terhadap bulan penghasilan terendah.
- Keluarga di Indonesia yang mengelola beberapa kewajiban kredit sekaligus.

---

## Solusi & Fitur Utama

1. **Unggah Tangkapan Layar atau Isi Manual**
   - Mendukung unggah gambar tangkapan layar penawaran (`JPG`, `PNG`, atau `WebP`, maksimal `5 MB`) dengan validasi tipe dan ukuran di klien maupun server, serta pilihan **Isi manual** dan tombol **Coba contoh**.
   - Peringatan privasi tampil di awal: *"Alat hitung, bukan saran keuangan. Potong nama dan nomor sebelum mengunggah."*
2. **Formulir Konfirmasi yang Dapat Diedit**
   - Seluruh angka hasil ekstraksi ditampilkan di formulir yang bisa diedit terlebih dahulu.
   - Kolom yang masih kosong ditandai jelas agar pengguna memeriksa dan melengkapinya sebelum menekan tombol **Hitung**.
3. **Kalkulator Bunga Efektif Deterministik**
   - Menghitung tingkat bunga per periode dari arus kas bersih (`IRR`) menggunakan metode biseksi (`-0.99` hingga `10`, `300` iterasi) sepenuhnya di TypeScript tanpa LLM.
   - Menampilkan total yang dibayar, selisih biaya terhadap harga/pokok dalam Rupiah, bunga nominal tahunan, bunga efektif tahunan (atau keterangan `di atas 1.000% per tahun` untuk penawaran harian/sekali bayar ekstrem), jadwal pembayaran per periode, daftar asumsi, serta catatan denda keterlambatan bila tersedia.
4. **Kapasitas Kredit**
   - Membandingkan penghasilan bulanan terhadap total seluruh cicilan berjalan (maksimal 30 baris kredit) dan tawaran baru yang sedang dipertimbangkan.
   - Menghitung rasio cicilan terhadap penghasilan (*Debt Service Ratio* / DSR) **sebelum** dan **sesudah** tawaran baru, dilengkapi bilah visual hingga `100%` dan tabel perbandingan.
   - Menghitung sisa ruang (*headroom*) atau kelebihan dalam Rupiah terhadap tiga patokan umum: `30%`, `35%`, dan `40%` menggunakan aritmetika bilangan bulat eksak.
   - Dilengkapi tombol **Cek kapasitas kredit dengan tawaran ini** dari hasil kalkulator bunga serta dropdown **Isi data contoh** dengan 6 skenario (`S1`–`S6`).
5. **Ringkasan Netral dengan Penjaga Angka**
   - Menyajikan ringkasan singkat berbahasa Indonesia yang faktual tanpa kata perintah atau saran.
   - Setiap angka pada ringkasan diperiksa oleh penjaga angka (*number guard*); jika melenceng atau gagal, aplikasi otomatis menampilkan template deterministik.
6. **Kotak Penolakan Saran (`Batas Alat`)**
   - Menegaskan bahwa alat ini hanya menghitung fakta angka dan menolak memberikan rekomendasi untuk mengambil atau menolak penawaran, lengkap dengan contoh pertanyaan sekali klik, petunjuk jika kolom kosong, dan pintasan kembali ke kalkulator.
7. **Form manual dengan skenario contoh**
   - Dropdown **Pilih skenario contoh** di bagian atas form manual menyediakan pilihan **Kosongkan (isi manual sendiri)** serta **25 skenario** dalam tiga kelompok:
     - **Positif (`P1`–`P6`)**: kasus normal seperti cicilan tanpa bunga, bunga kecil, biaya admin + biaya rutin, tenor 12 bulan, biaya awal di muka, dan pinjaman online harian sekali bayar.
     - **Negatif (`N1`–`N10`)**: kasus validasi kesalahan input seperti harga `0`, tenor `0` atau `361` bulan, nilai negatif atau huruf, tenor desimal `6,5`, serta nominal di atas `Rp 1.000.000.000.000`.
     - **Tepi (`E1`–`E9`)**: kasus batas seperti total bayar lebih kecil dari harga barang, tenor `1` dan `360` bulan, tenor `1` dan `365` hari, serta batas nilai maksimum.
   - Setiap skenario langsung mengisi kolom dan otomatis menjalankan perhitungan (atau menampilkan pesan validasi/peringatan untuk kasus negatif dan batas) beserta catatan hasil yang diharapkan tanpa perlu menekan tombol **Hitung** lagi.
8. **Teks bantuan**
   - Setiap kolom input dan label hasil dilengkapi teks bantuan berbahasa sehari-hari yang mudah dipahami serta tombol info **`?`** yang membuka penjelasan singkat beserta contoh angka.
9. **Panduan penggunaan**
   - Tombol mengambang **Panduan** di sudut kanan bawah membuka modal panduan yang dapat diakses lewat keyboard dan berisi 8 bagian lengkap: *mulai cepat*, *unggah gambar*, *isi manual*, *baca hasil*, *kapasitas kredit*, *batas alat*, *privasi*, dan *istilah sederhana*, lengkap dengan tombol pintasan untuk mencoba contoh (`P2` dan `S2`).
10. **Ketahanan tata letak responsif**
    - Tata letak dirancang agar angka panjang hingga `Rp 1 triliun` (`Rp 1.000.000.000.000`) maupun persentase besar tidak meluap atau terpotong pada kartu maupun tabel di lebar layar `320px` hingga `1280px` (`tabular-nums`, penyesuaian ukuran huruf otomatis, pembungkusan kata, grid 2 kolom menjadi 1 kolom di bawah `640px`, serta tabel dengan kolom pertama menempel dan gulir horizontal pada layar sempit).

### Validasi

- **Tenor & Sisa Tenor**: Kolom tenor (dan sisa tenor pada Kapasitas Kredit) hanya menerima bilangan bulat (menolak angka desimal atau koma seperti `6,5`).
- **Batas Maksimal Nominal**: Seluruh kolom nilai uang (harga/pokok, dana diterima, cicilan, biaya awal, biaya rutin, total pelunasan, penghasilan, dan cicilan berjalan) dibatasi maksimal `Rp 1.000.000.000.000`.

---

## Pemanfaatan Google AI Studio & Gemini

- **Dibangun di Google AI Studio**: Aplikasi web *full-stack* beserta skema API dan konfigurasi lingkungannya dikembangkan di Google AI Studio.
- **Pemahaman Gambar Multimodal**: Endpoint `/api/extract` memproses tangkapan layar penawaran untuk mengenali harga, dana bersih diterima, tenor, cicilan, biaya di muka, biaya rutin, skema pelunasan sekaligus, dan catatan denda.
- **Output Terstruktur (`responseSchema`) & `systemInstruction`**: Ekstraksi mewajibkan keluaran JSON sesuai skema yang ditetapkan dan mengisi `null` bila angka tidak terlihat jelas tanpa menebak.
- **Model Flash-Lite dengan Pemikiran Minimal & Batas Waktu 10 Detik**: Baik ekstraksi maupun pembuatan ringkasan menggunakan model `gemini-3.5-flash-lite` dengan `ThinkingLevel.MINIMAL` agar respons cepat, serta batas waktu 10 detik pada panggilan ringkasan dengan fallback instan ke template deterministik.
- **Perhitungan Tetap di Kode**: Model Gemini tidak pernah melakukan perhitungan bunga, total bayar, maupun DSR—seluruh angka dihitung oleh fungsi TypeScript deterministik.

---

## Arsitektur & Privasi

| Komponen | Keterangan |
| :--- | :--- |
| Frontend | React + Vite + Tailwind CSS (desain *mobile-first* berbahasa Indonesia) |
| Backend | Node.js + Express (`server.ts`) pada port `3000` |
| Endpoint API | `POST /api/extract`, `POST /api/summary`, `POST /api/capacity-summary` |
| Keamanan Kunci API | `GEMINI_API_KEY` hanya dibaca di sisi server (`process.env`), tidak pernah dikirim ke browser |
| Privasi Data & Gambar | Gambar tangkapan layar, penghasilan, dan daftar kredit hanya diproses di memori; tidak pernah disimpan ke disk, basis data, `localStorage`, atau dicatat di log |
| Batas Data ke Model Ringkasan | Untuk ringkasan kapasitas kredit, server hanya meneruskan persentase rasio akhir dan label kategori—nominal Rupiah, penghasilan, dan nama kredit tidak pernah dikirim ke model |
| Pertahanan *Prompt Injection* | Gambar diperlakukan sebagai data tidak tepercaya; instruksi sistem melarang model mengikuti perintah apa pun di dalam gambar |
| Netralitas | Hanya fakta angka tanpa saran keuangan; selalu menampilkan keterangan **"Patokan umum, bukan keputusan kredit."** |

---

## Catatan Patokan Referensi

| Patokan Umum | Keterangan |
| :--- | :--- |
| **30%** | Batas sehat yang umum dikutip, serta batas maksimum rasio utang terhadap penghasilan OJK untuk penyelenggara pinjaman daring (pindar) mulai tahun 2026. |
| **35%** | Batas atas kisaran rasio cicilan ideal yang umum dikutip dalam perencanaan keuangan. |
| **40%** | Batas atas yang umum digunakan perbankan serta batas pindar OJK pada tahun 2025. |

> **Catatan:** Patokan di atas bersifat umum dan bukan keputusan persetujuan kredit. Bank serta penyelenggara pinjaman juga menilai riwayat kredit (SLIK OJK), stabilitas penghasilan, tanggungan, dan faktor penilaian lainnya.

---

## Tabel Kasus Uji Referensi

### 1. Kalkulator Bunga Efektif

| Kasus Uji | Masukan Utama | Total Dibayar | Bunga Nominal / Harian | Bunga Efektif Tahunan |
| :--- | :--- | :--- | :--- | :--- |
| Cicilan tanpa biaya | Harga `Rp 3.000.000`, `6 × Rp 500.000`, tanpa biaya | `Rp 3.000.000` | `0,00%` per tahun | `0,00%` |
| Cicilan berbunga | Harga `Rp 3.000.000`, `6 × Rp 520.000`, tanpa biaya | `Rp 3.120.000` | `13,59%` per tahun | `14,47%` |
| Biaya awal + rutin | Harga `Rp 3.000.000`, `6 × Rp 500.000`, awal `Rp 30.000`, rutin `Rp 25.000` | `Rp 3.180.000` | `20,49%` per tahun | `22,53%` |
| Pinjaman harian sekali bayar | Dana diterima `Rp 800.000`, bayar `Rp 1.200.000` di hari ke-14 | `Rp 1.200.000` | `2,94%` per hari | `di atas 1.000% per tahun` |
| Tenor 12 bulan | Harga `Rp 10.000.000`, `12 × Rp 1.000.000`, tanpa biaya | `Rp 12.000.000` | `35,07%` per tahun | `41,30%` |
| Contoh bawaan (biaya awal) | Harga `Rp 3.000.000`, `6 × Rp 500.000`, awal `Rp 60.000` | `Rp 3.060.000` | `6,96%` per tahun | `7,19%` |

### 2. Skenario Kapasitas Kredit (`S1`–`S6`)

| Skenario | Penghasilan | Total Berjalan | Tawaran Baru | Rasio Sebelum | Rasio Sesudah | Sisa Ruang / Kelebihan di 30% · 35% · 40% |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **S1 · Aman** | `Rp 12.000.000` | `Rp 1.700.000` | `Rp 500.000` | `14,17%` | `18,33%` | Sisa `Rp 1.400.000` · `Rp 2.000.000` · `Rp 2.600.000` |
| **S2 · Mepet** | `Rp 8.000.000` | `Rp 2.750.000` | `Rp 500.000` | `34,38%` | `40,63%` | Lebih `Rp 850.000` · `Rp 450.000` · `Rp 50.000` |
| **S3 · Melebihi penghasilan** | `Rp 5.000.000` | `Rp 4.700.000` | `Rp 1.200.000` (sekali bayar) | `94,00%` | `118,00%` | Melebihi penghasilan sebesar `Rp 900.000` |
| **S4 · Tepat 30%** | `Rp 10.000.000` | `Rp 3.000.000` | `Rp 0` | `30,00%` | `30,00%` | Sisa `Rp 0` · `Rp 500.000` · `Rp 1.000.000` |
| **S5 · Belum punya kredit** | `Rp 7.000.000` | `Rp 0` | `Rp 500.000` | `0,00%` | `7,14%` | Sisa `Rp 1.600.000` · `Rp 1.950.000` · `Rp 2.300.000` |
| **S6 · Penghasilan tidak tetap** | `Rp 4.000.000` | `Rp 600.000` | `Rp 400.000` | `15,00%` | `25,00%` | Sisa `Rp 200.000` · `Rp 400.000` · `Rp 600.000` |

---

## Deployment

Aplikasi ini di-deploy langsung dari **Google AI Studio** ke **Google Cloud Run** pada region `asia-east1` dengan akses publik tanpa login.

---

## Menjalankan Secara Lokal

1. Pasang dependensi proyek:
   ```bash
   npm install
   ```
2. Salin berkas contoh variabel lingkungan dan isi kunci API Gemini Anda pada berkas `.env`:
   ```bash
   cp .env.example .env
   ```
   Pastikan `GEMINI_API_KEY` diisi dengan kunci API Anda sendiri (jangan pernah menyertakan berkas `.env` ke repositori).
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Buka browser dan akses:
   ```text
   http://localhost:3000
   ```

---

## Batasan

- Alat ini hanya membaca dan menghitung angka dari apa yang diketik atau diunggah oleh pengguna; biaya tersembunyi yang tidak tercantum tidak dapat dihitung otomatis.
- Tidak memiliki akses ke SLIK OJK, data perbankan, maupun sistem penilaian kredit mana pun.
- Seluruh angka yang ditampilkan bersifat estimasi matematis berdasarkan asumsi pembayaran tepat waktu dan **bukan keputusan kredit maupun saran keuangan**.

---

## Kredit

Dibuat untuk **DevFest 2026 Surabaya Mini Hackathon** — **GDG Surabaya** (Tema: *Everyday Problem Solver with AI*).
