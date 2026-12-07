# Silsilah — Pencatat Silsilah Keluarga

Aplikasi web statis untuk mencatat dan mengelola silsilah keluarga langsung di browser.  
Data disimpan secara lokal di perangkat (localStorage), tanpa backend.

## Fitur

- Kelola anggota keluarga (tambah/ubah/hapus)
- Relasi dinamis dari sudut pandang orang yang dipilih (fokus)
- Tambah relasi: orang tua, pasangan, anak, saudara
- Relasi khusus (mis. “dibesarkan oleh”) dengan warna/label
- Peta silsilah interaktif (zoom/pan, fullscreen, toggle tampilan)
- Urutan anak/saudara dan tahun lahir (opsional) untuk pengurutan
- Pengaturan tampilan (warna relasi, mode ringkas, tampil/sembunyi catatan)
- Ekspor/Impor data JSON
- Ekspor PDF (via dialog cetak browser)
- Responsif (desktop/mobile)

## Struktur file

- `index.html` — halaman utama
- `404.html` — halaman not found (Netlify)
- `assets/css/styles.css` — gaya tampilan
- `assets/js/app.js` — logika aplikasi & penyimpanan lokal
- `assets/js/i18n.js` — terjemahan & sistem bahasa
- `assets/icons/` — ikon app/PWA
- `site.webmanifest` — manifest PWA
- `sw.js` — service worker (offline cache dasar)
- `robots.txt`, `sitemap.xml` — SEO dasar
- `404.html` — halaman tidak ditemukan
- `netlify.toml` — konfigurasi deploy Netlify

## Menjalankan secara lokal

Karena ini situs statis, Anda bisa:

1. Buka langsung `index.html` di browser, atau
2. Jalankan server statis lokal (disarankan), misalnya:

```bash
# Python
python -m http.server 8000
```

Lalu buka `http://localhost:8000`.

## Deploy ke Netlify

### Opsi A — Drag & drop (paling cepat)
1. Buka [Netlify](https://app.netlify.com/).
2. Masuk ke area deploy manual (Drag and drop).
3. Seret folder proyek ini.
4. Situs langsung online.

### Opsi B — Dari Git repository
1. Push proyek ini ke GitHub/GitLab/Bitbucket.
2. Di Netlify pilih **Add new site** → **Import an existing project**.
3. Pilih repository.
4. Pengaturan build:
   - **Build command:** *(kosongkan)*
   - **Publish directory:** `.`
5. Deploy.

Konfigurasi `netlify.toml` sudah disertakan (publish directory + header dasar).



## Bahasa (i18n)
Tersedia pilihan bahasa di sidebar:
- Bahasa Indonesia (default)
- Bahasa Melayu
- English
- 中文 (Mandarin)
- 日本語 (Japanese)

Pilihan bahasa disimpan di browser (localStorage).

## PWA (bisa di-install)
- Manifest: `site.webmanifest`
- Service worker: `sw.js` (cache offline dasar untuk aset statis, path root agar scope mencakup seluruh app)
- Ikon: `assets/icons/icon-192.png`, `assets/icons/icon-512.png`, `assets/icons/apple-touch-icon.png`, `assets/icons/favicon.svg`

Catatan: instalasi PWA dan service worker berjalan normal saat situs diakses lewat HTTPS (mis. Netlify) atau localhost.
## Catatan penting

- **Data tersimpan di browser lokal** (localStorage). Data tidak otomatis pindah antar perangkat/browser.
- Gunakan fitur **Ekspor JSON** untuk backup/pindah perangkat, lalu **Impor JSON**.
- Setelah domain Netlify final diketahui, perbarui URL di `sitemap.xml` (ganti `/` dengan URL lengkap situs Anda) agar SEO lebih optimal.
