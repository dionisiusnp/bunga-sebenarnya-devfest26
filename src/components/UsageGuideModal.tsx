import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Calculator, Play, Wallet, X } from 'lucide-react';

interface UsageGuideModalProps {
  open: boolean;
  onClose: () => void;
  onTryOfferP2: () => void;
  onTryCapacityS2: () => void;
  onStartDemo: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}

const GUIDE_SECTIONS = [
  { id: 'guide-mulai', label: '1. Mulai cepat' },
  { id: 'guide-gambar', label: '2. Unggah gambar' },
  { id: 'guide-manual', label: '3. Isi manual' },
  { id: 'guide-hasil', label: '4. Baca hasil' },
  { id: 'guide-kapasitas', label: '5. Kapasitas Kredit' },
  { id: 'guide-batas', label: '6. Batas Alat' },
  { id: 'guide-privasi', label: '7. Privasi' },
  { id: 'guide-istilah', label: '8. Istilah sederhana' },
] as const;

const GLOSSARY_ITEMS: Array<{ term: string; meaning: string }> = [
  {
    term: 'Pokok pinjaman',
    meaning:
      'Jumlah uang dasar yang Anda pinjam atau harga tunai barang sebelum ditambah bunga dan biaya.',
  },
  {
    term: 'Tenor',
    meaning: 'Lama waktu cicilan atau jangka waktu pinjaman sampai lunas, dihitung dalam bulan atau hari.',
  },
  {
    term: 'Cicilan',
    meaning: 'Sejumlah uang yang Anda bayarkan secara rutin di setiap periode (tiap bulan atau tiap hari).',
  },
  {
    term: 'Bunga nominal',
    meaning:
      'Persentase bunga per bulan dikali 12, belum memperhitungkan bunga berbunga [bunga majemuk].',
  },
  {
    term: 'Bunga efektif',
    meaning:
      'Persentase bunga tahunan sebenarnya karena sudah memperhitungkan bunga berbunga [majemuk] serta potongan biaya awal.',
  },
  {
    term: 'Biaya admin',
    meaning:
      'Biaya layanan atau administrasi dari penyedia tawaran, baik yang dipotong di awal maupun yang ditambahkan tiap bulan.',
  },
  {
    term: 'Paylater',
    meaning:
      'Fasilitas belanja sekarang bayar nanti di aplikasi atau toko online, biasanya dibayar bulan berikutnya atau dicicil.',
  },
  {
    term: 'Pinjol',
    meaning:
      'Pinjaman online melalui aplikasi atau situs, sering menawarkan tenor harian dan pelunasan sekaligus.',
  },
  {
    term: 'Rasio cicilan / DSR',
    meaning:
      'Debt Service Ratio [persentase penghasilan bersih bulanan yang habis untuk membayar seluruh cicilan aktif].',
  },
  {
    term: 'SLIK',
    meaning:
      'Sistem Layanan Informasi Keuangan [catatan riwayat kredit resmi di OJK] yang dicek bank atau lembaga pinjaman saat menilai pengajuan.',
  },
  {
    term: 'Patokan',
    meaning:
      'Angka pembanding umum (seperti 30%, 35%, dan 40%) untuk melihat posisi total cicilan terhadap penghasilan, bukan keputusan disetujui atau ditolak.',
  },
];

export function UsageGuideModal({
  open,
  onClose,
  onTryOfferP2,
  onTryCapacityS2,
  onStartDemo,
  triggerRef,
}: UsageGuideModalProps) {
  const [activeSection, setActiveSection] = useState<string>(GUIDE_SECTIONS[0].id);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 10);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      triggerRef.current?.focus();
    };
  }, [open, onClose, triggerRef]);

  if (!open) return null;

  const jumpToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    const target = scrollBodyRef.current?.querySelector<HTMLElement>(`#${sectionId}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-modal-title"
        className="w-full h-[100dvh] sm:h-auto sm:max-h-[88vh] sm:max-w-3xl bg-white sm:rounded-2xl border-0 sm:border sm:border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-teal-700 shrink-0" aria-hidden="true" />
            <h2
              id="guide-modal-title"
              className="text-lg sm:text-xl font-bold text-slate-900 truncate"
            >
              Panduan Penggunaan
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Sticky Table of Contents */}
        <nav
          aria-label="Daftar isi panduan"
          className="shrink-0 bg-slate-50 border-b border-slate-200 px-3 sm:px-6 py-2 overflow-x-auto"
        >
          <div className="flex items-center gap-1 min-w-max">
            {GUIDE_SECTIONS.map((sec) => {
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => jumpToSection(sec.id)}
                  className={`min-h-[44px] px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white text-teal-800 border border-slate-200 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Scrollable Content */}
        <div
          ref={scrollBodyRef}
          className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6 text-sm text-slate-700 leading-relaxed wrap-anywhere"
        >
          {/* 1. Mulai cepat */}
          <section id="guide-mulai" className="scroll-mt-4 space-y-2">
            <h3 className="text-base font-bold text-slate-900">1. Mulai cepat</h3>
            <p>Cukup ikuti 3 langkah sederhana untuk melihat biaya asli sebuah tawaran:</p>
            <ol className="list-decimal pl-5 space-y-1">
              <li>
                Masukkan angka penawaran lewat <strong>Unggah tangkapan layar</strong> atau{' '}
                <strong>Isi manual</strong>.
              </li>
              <li>
                Periksa kembali semua kolom, lalu tekan tombol <strong>Hitung</strong>.
              </li>
              <li>
                Baca total uang yang harus dibayar, selisih biaya dalam Rupiah, bunga efektif
                tahunan, serta jadwal pembayarannya.
              </li>
            </ol>
            <p className="text-xs text-slate-600">
              Jika ingin langsung mencoba tanpa mengetik dari awal, tekan tombol{' '}
              <strong>Coba contoh</strong> di bagian atas halaman atau tombol contoh di bagian
              bawah panduan ini.
            </p>
          </section>

          {/* 2. Unggah tangkapan layar */}
          <section id="guide-gambar" className="scroll-mt-4 pt-4 border-t border-slate-100 space-y-2">
            <h3 className="text-base font-bold text-slate-900">2. Unggah tangkapan layar</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Pilih foto atau tangkapan layar [screenshot] rincian cicilan atau pinjaman berformat{' '}
                <strong>JPG</strong>, <strong>PNG</strong>, atau <strong>WebP</strong> dengan ukuran
                maksimal <strong>5 MB</strong>.
              </li>
              <li>
                <strong>Potong atau tutup bagian nama lengkap, nomor HP, dan nomor rekening</strong>{' '}
                sebelum mengunggah demi privasi Anda.
              </li>
              <li>
                Setelah angka terbaca otomatis, periksa ulang seluruh kolom yang terisi maupun yang
                masih ditandai kosong, perbaiki bila perlu, lalu baru tekan <strong>Hitung</strong>.
              </li>
            </ul>
          </section>

          {/* 3. Isi manual */}
          <section id="guide-manual" className="scroll-mt-4 pt-4 border-t border-slate-100 space-y-2">
            <h3 className="text-base font-bold text-slate-900">3. Isi manual</h3>
            <p>
              Anda dapat mengetik langsung rincian dari brosur atau aplikasi pada tiap kolom (klik
              ikon <strong>?</strong> di samping nama kolom jika ingin melihat contoh pengisian):
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Skema pembayaran</strong>: pilih <strong>Cicilan berkala</strong> bila Anda
                membayar rutin tiap periode, atau pilih <strong>Bayar sekaligus</strong> bila Anda
                menerima uang sekarang lalu melunasi satu kali saat jatuh tempo (umum pada pinjaman
                online harian).
              </li>
              <li>
                <strong>Satuan tenor</strong>: pilih <strong>Bulan</strong> untuk cicilan bulanan
                dan <strong>Hari</strong> untuk pinjaman harian.
              </li>
              <li>
                <strong>Pilih skenario contoh</strong>: menu di atas formulir manual berisi kelompok{' '}
                <strong>Positif</strong> (contoh penawaran normal), <strong>Negatif</strong>{' '}
                (contoh input salah untuk melihat pesan peringatan), <strong>Edge</strong> (kasus
                batas angka seperti tenor maksimal atau angka 1 triliun), dan{' '}
                <strong>Kosongkan</strong> untuk menghapus semua kolom dan mengisi sendiri.
              </li>
            </ul>
          </section>

          {/* 4. Membaca hasil */}
          <section id="guide-hasil" className="scroll-mt-4 pt-4 border-t border-slate-100 space-y-2">
            <h3 className="text-base font-bold text-slate-900">4. Membaca hasil</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Total dibayar</strong>: jumlah seluruh uang yang keluar dari kantong Anda
                dari awal sampai lunas (termasuk biaya admin di awal dan biaya rutin).
              </li>
              <li>
                <strong>Biaya tambahan</strong>: selisih antara total dibayar dengan harga barang
                atau uang bersih yang Anda terima; ini adalah total bunga dan biaya admin dalam
                Rupiah.
              </li>
              <li>
                <strong>Bunga nominal vs bunga efektif</strong>: misalnya Anda mencicil Rp
                3.000.000 selama 6 bulan dengan cicilan Rp 520.000/bulan. Bunga per bulannya sekitar
                1,13%. Jika dikali 12 saja hasilnya <strong>13,59% (bunga nominal)</strong>. Namun
                karena ada efek bunga berbunga [majemuk] tiap bulan, beban tahunan sebenarnya adalah{' '}
                <strong>14,47% (bunga efektif)</strong>. Gunakan angka bunga efektif untuk
                membandingkan tawaran satu dengan lainnya secara setara.
              </li>
              <li>
                <strong>Jadwal pembayaran &amp; Ringkasan angka</strong>: memperlihatkan rincian
                angsuran tiap periode serta ringkasan singkat dalam bahasa Indonesia sederhana.
              </li>
            </ul>
          </section>

          {/* 5. Kapasitas Kredit */}
          <section
            id="guide-kapasitas"
            className="scroll-mt-4 pt-4 border-t border-slate-100 space-y-2"
          >
            <h3 className="text-base font-bold text-slate-900">5. Kapasitas Kredit</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Isi <strong>penghasilan bulanan bersih</strong> (jika pendapatan tidak tetap tiap
                bulan, isi bulan terendah yang biasa Anda terima).
              </li>
              <li>
                Tekan <strong>Tambah kredit</strong> untuk memasukkan semua cicilan yang masih
                berjalan (motor, KPR, kartu kredit, paylater, pinjol, dan lain-lain).
              </li>
              <li>
                Isi kolom <strong>Tawaran yang sedang dipertimbangkan</strong>, atau klik tombol{' '}
                <strong>Cek kapasitas kredit dengan tawaran ini</strong> pada hasil kalkulator untuk
                mengisinya otomatis.
              </li>
              <li>
                Menu <strong>Isi data contoh</strong> menyediakan 6 simulasi siap pakai (
                <strong>S1–S6</strong>) dari kondisi longgar sampai cicilan melebihi penghasilan.
              </li>
              <li>
                <strong>Cara membaca rasio &amp; garis 30/35/40%</strong>: angka persen menunjukkan
                berapa bagian penghasilan yang terpakai untuk membayar cicilan. Garis{' '}
                <strong>30%</strong>, <strong>35%</strong>, dan <strong>40%</strong> adalah patokan
                umum sebagai pembanding.
              </li>
              <li>
                <strong>Sisa ruang vs Kelebihan</strong>: <em>sisa ruang</em> berarti masih ada
                selisih Rupiah di bawah garis patokan tersebut, sedangkan <em>kelebihan</em> berarti
                total cicilan Anda sudah melewati garis patokan sebesar selisih Rupiah yang tertulis.
              </li>
            </ul>
          </section>

          {/* 6. Batas Alat */}
          <section id="guide-batas" className="scroll-mt-4 pt-4 border-t border-slate-100 space-y-2">
            <h3 className="text-base font-bold text-slate-900">6. Batas Alat</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Alat ini hanya menghitung fakta angka dari data yang Anda masukkan; tidak pernah
                memberi saran untuk mengambil atau menolak penawaran.
              </li>
              <li>
                Hasil hitungan dan patokan 30/35/40% bukan keputusan kredit dari bank atau pemberi
                pinjaman.
              </li>
              <li>
                Alat ini tidak terhubung dengan dan tidak mengakses <strong>SLIK</strong> (catatan
                riwayat kredit resmi di OJK).
              </li>
            </ul>
          </section>

          {/* 7. Privasi */}
          <section id="guide-privasi" className="scroll-mt-4 pt-4 border-t border-slate-100 space-y-2">
            <h3 className="text-base font-bold text-slate-900">7. Privasi</h3>
            <p>
              Tangkapan layar yang Anda unggah, angka penghasilan, serta daftar cicilan hanya
              diproses sementara di memori agar perhitungan dapat berjalan. Tidak ada data yang
              disimpan di server maupun di penyimpanan browser perangkat Anda.
            </p>
          </section>

          {/* 8. Istilah sederhana */}
          <section id="guide-istilah" className="scroll-mt-4 pt-4 border-t border-slate-100 space-y-3">
            <h3 className="text-base font-bold text-slate-900">8. Istilah sederhana</h3>
            <dl className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-slate-50/50">
              {GLOSSARY_ITEMS.map((item) => (
                <div key={item.term} className="px-3.5 py-2.5 space-y-0.5">
                  <dt className="text-sm font-semibold text-slate-900">{item.term}</dt>
                  <dd className="text-xs text-slate-600 leading-relaxed">{item.meaning}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        {/* Interactive Quick-Try Footer */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-end gap-2">
          <button
            type="button"
            onClick={onStartDemo}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
            <span>Demo otomatis</span>
          </button>
          <button
            type="button"
            onClick={onTryOfferP2}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Coba dengan contoh</span>
          </button>
          <button
            type="button"
            onClick={onTryCapacityS2}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-teal-700 bg-white hover:bg-teal-50 text-teal-900 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Coba kapasitas kredit</span>
          </button>
        </div>
      </div>
    </div>
  );
}
