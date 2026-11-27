# Tugas Analisis — Modul 2

**Bahan:** hasil Lab 1–3 pada [LAPORAN.md](LAPORAN.md), [myplan.json](myplan.json), dan kode proyek. Pengukuran 27 November 2026; Linux x86-64, Node 24.22.3, npm 10.9.4, Chrome 158.0.8127.88 headless/SwiftShader, Three.js 0.160.0. Hasil di bawah adalah hasil yang tersedia, bukan klaim bahwa semua persyaratan yang membutuhkan berkas atau layanan eksternal sudah terpenuhi.

## A1. Input dan penempatan pipeline

[myplan.json](myplan.json) memuat denah sederhana yang ditelusuri dari [sketsa Borobudur karya Indon](https://commons.wikimedia.org/wiki/File:Borobudur_Ground_Plan.png), 2007, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Lebar sketsa dikalibrasi dengan 123 m berdasarkan [UNESCO](https://whc.unesco.org/document/186919). Titik dalam meter adalah perkiraan, bukan hasil survei; skala 4 px/m dan origin (7,7) m. Ada 26 polyline, termasuk dinding luar, batas galeri/teras, stupa, dan tangga akses. Dinding luar masih tertutup, sehingga bukaan belum dimodelkan sebagai celah. `cella` adalah nama kategori skema untuk galeri/teras, bukan klaim bahwa Borobudur memiliki cella.

Contoh segmen pertama dinding luar adalah A=(38,03;123) dan B=(84,97;123) meter.

| Tahap | Perlakuan pada segmen A–B |
|---|---|
| Input/model | JSON dibaca; dua titik, kategori `wall`, satuan, skala dan origin diambil. |
| Transformasi | `(x+7)×4` dan `599−(y+7)×4`, dibulatkan, menghasilkan A=(180,79), B=(368,79) pada framebuffer 800×600. Pembalikan y mengubah y-atas menjadi y-bawah. |
| Vertex/proyeksi | Di viewer, titik dimasukkan ke `BufferGeometry`; kamera ortografik memetakan koordinatnya ke ruang clip. |
| Clipping dan viewport | Bagian di luar volume pandang dipotong; koordinat terproyeksi dipetakan ke framebuffer 800×600. |
| Rasterisasi | Segmen yang terlihat menjadi sampel garis; jalur CPU memakai Bresenham dan jalur Three.js/WebGL memakai rasterisasi implementasi GPU. |
| Fragment dan output | Warna kategori dan cakupan sampel menentukan warna fragment; hasil lulus pengujian terkait dan ditulis ke framebuffer, lalu canvas menampilkan piksel. |

**Jika transformasi pembalikan y dilewatkan:** sumbu dunia positif ke atas akan ditafsirkan sebagai positif ke bawah, sehingga susunan atas-bawah denah tercermin. Simetri Borobudur dapat menyembunyikannya; titik berlabel dan tangga yang tidak simetris lebih cocok sebagai uji daripada hanya melihat siluet.

## A2. Primitif from-scratch dan kecocokan referensi

### Satu piksel dihitung manual

Ambil segitiga pertama pada quad uji: A=(2,2), B=(8,2), C=(8,8), dan piksel (3,3) dengan pusat P=(3,5;3,5). Konvensi y ke bawah dan `edge(U,V,P)=(Vx−Ux)(Py−Uy)−(Vy−Uy)(Px−Ux)`. Luas bertanda `edge(A,B,C)=36`, sehingga winding tidak dibalik.

| Edge | Perhitungan | Nilai | Termasuk top-left? |
|---|---|---:|---|
| B→C | `0×1,5 − 6×(−4,5)` | 27 | Tidak: turun, bukan horizontal atas. |
| C→A | `(−6)×(−4,5) − (−6)×(−4,5)` | 0 | Ya: bergerak ke atas, `dy<0`. |
| A→B | `6×1,5 − 0×1,5` | 9 | Ya: horizontal ke kanan, `dy=0, dx>0`. |

P tepat **pada edge C→A** dan berada di dalam dua edge lainnya. Edge C→A inklusif, sehingga `triangle()` menyalakan piksel (3,3). Untuk formulasi bias integer §9, jika semua koordinat digandakan agar pusat sampel menjadi integer, edge `(BC,CA,AB)=(108,0,36)`; bias `(−1,0,0)` menjadi `(107,0,36)`, semuanya `>=0`. **Kode aktual tidak menambah −1**: ia mengecek `v>0 || (inclusive && v===0)`. Ini setara dengan bias integer pada grid tersebut dan tetap benar untuk nilai edge pecahan; menambahkan −1 langsung ke nilai float dapat salah menolak nilai positif kecil.

### Garis dan referensi

Kedua fungsi menghasilkan daftar yang sama:

```text
(2,1), (3,2), (4,2), (5,3), (6,3), (7,4), (8,4), (9,5)
```

`node tests.mjs` memeriksa daftar tersebut, delapan oktan, edge dan barycentric. **Referensi `ref/tri_ref.ppm` tidak ada di bahan yang diterima**, sehingga `max |diff|=0` terhadap referensi itu belum dapat dibuktikan. `ref/square_fill_ref.ppm` memang cocok di tes, tetapi dibuat ulang setelah perbaikan sehingga bukan referensi independen untuk menggantikan `tri_ref.ppm`.

## A3. Diagnosis dan perbaikan shared-edge

Pada quad 6×6, kedua segitiga berbagi diagonal `(2,2)→(8,8)`. Dengan pengujian `>=0` untuk kedua sisi, piksel `(2,2)` sampai `(7,7)` memiliki pusat tepat di diagonal dan **enam piksel tertutup dua kali**. Dengan `>0` untuk semua sisi, enam piksel yang sama menjadi celah. Penyebabnya: kedua segitiga mengambil keputusan sama untuk edge bersama, tanpa aturan kepemilikan.

| Mode | Sekali | Ganda | Celah |
|---|---:|---:|---:|
| Naif `>=0` | 30 | 6 | 0 |
| Naif `>0` | 30 | 0 | 6 |
| Top-left | 36 | 0 | 0 |

[Bukti coverage sebelum](bukti/gap_coverage_buggy.ppm): merah = ganda. [Bukti sesudah](bukti/gap_coverage_fixed.ppm): abu-abu = tepat sekali; bagian quad tidak merah atau hitam. Hitungan berasal dari `node triangle_gap_bug.mjs`. **Riwayat:** diagnosis ini didokumentasikan setelah implementasi yang sudah ada dibaca, sehingga tidak diklaim sebagai diagnosis yang dicatat sebelum membaca perbaikan.

Untuk winding positif dan y-bawah pada implementasi ini, edge dengan `dy<0`, atau `dy=0` dan `dx>0`, termasuk top-left. Dalam skema edge integer dengan `>=0`, edge inklusif mendapat bias **0** dan edge lainnya **−1**. Dua segitiga mengarahkan edge bersama secara berlawanan; satu inklusif dan satu eksklusif. Implementasi aktual menggunakan uji kesetaraan seperti dijelaskan di A2.

## A4. Render pustaka dan diff piksel

Citra [plan_three.png](plan_three.png) dihasilkan Three.js pada 800×600 dan pixel ratio 1. Perbandingan dengan `out/plan_scratch.ppm` setelah `node draw_plan.mjs --fill`:

| Total piksel | Identik | Persentase identik | PSNR | Maksimum selisih kanal |
|---:|---:|---:|---:|---:|
| 480.000 | 469.080 | 97,73% | 27,5 dB | 235 |

[Citra selisih](bukti/diff.ppm) menampilkan `|scratch−Three|×6`. Audit `node audit_diff.mjs` menghitung **10.920 piksel berbeda**: 10.874 berada dalam jarak satu piksel dan seluruh 10.920 dalam jarak dua piksel dari segmen polyline atau batas siluet yang dipetakan ke layar. Jarak dihitung dari pusat piksel ke segmen; audit ini mengelompokkan lokasi **semua** selisih, bukan membuktikan penyebab individualnya.

Perbedaan masuk akal di sekitar tepi karena Bresenham dan aturan cakupan garis WebGL tidak identik, lokasi sampel bisa berbeda, dan MSAA/blending menghasilkan warna campuran. Max diff 235 menunjukkan beberapa piksel berbeda tajam, sehingga tidak layak menyatakan semuanya hanya warna anti-aliasing. Untuk membuktikan sebab per piksel, diperlukan render kontrol tanpa MSAA, penyelarasan aturan garis dan uji ulang; itu belum dilakukan.

## A4. Keputusan forward vs backward

Prediksi tertulis sebelum benchmark [PREDIKSI.md](PREDIKSI.md): forward lebih cepat kira-kira 100× pada 1× dan 10× pada 10×. Hasil tiga iterasi sesudah warm-up, 152 segmen, viewport 800×600:

| Zoom | Forward | Backward | Rasio backward/forward |
|---|---:|---:|---:|
| 1× | 1,133 ms | 2.321,396 ms | 2.049,4× |
| 10× | 2,752 ms | 3.963,232 ms | 1.440,1× |

Arah prediksi benar, tetapi faktor prediksi jauh lebih kecil dari hasil. Backward melakukan uji jarak berulang untuk piksel dan segmen; forward menelusuri panjang segmen, meski belum memotong segmen sebelum iterasi. Rasio juga dipengaruhi optimisasi runtime dan penghentian dini backward, yang berubah saat geometri bergerak keluar viewport. Ini perbandingan waktu dua implementasi dengan cakupan tidak identik: Bresenham dibanding jarak ≤0,75 piksel. Pada viewer pan/zoom ini saya memilih **forward**, dengan clipping dan batching sebagai perbaikan berikutnya. Pilihan ini terdokumentasi, tetapi belum dapat disebut sebagai pilihan yang sudah di-commit karena checkout Git belum tersedia.

## A5. Aksesibilitas

- [Sebelum simulasi](bukti/deuteranopia_off.png) dan [sesudah simulasi](bukti/deuteranopia_on.png).
- Lima kategori memakai warna ramp viridis dengan luminansi bervariasi, label teks, dan bentuk berbeda: persegi, wajik, segitiga, lingkaran, dan garis ganda. Label dan bentuk tetap berbeda ketika filter aktif. `cella` pada skema dipakai untuk galeri/teras dan `shrine` untuk stupa; legenda menjelaskannya.
- Filter merupakan simulasi. Keterbedaan visual untuk semua orang dan kontras tiap garis terhadap latar belum dibuktikan lewat pengujian pengguna.

## Keterbatasan dan kondisi keputusan dapat berubah

1. **Viewport sangat kecil dan banyak segmen panjang jauh di luar layar:** forward saat ini menelusuri bagian off-screen tanpa clipping. Backward dengan spatial index/culling dan early exit dapat menang; ukur keduanya dengan cakupan identik.
2. **Efek per-pixel penuh layar atau distance field:** backward pada GPU yang memproses banyak piksel paralel dan memakai indeks spasial dapat lebih sesuai daripada forward CPU ditambah pass efek; hasil bergantung pada beban dan perangkat.
3. **10.000 segmen:** forward masih dapat unggul, tetapi banyak draw call pada viewer dapat mendominasi; batching, clipping dan pengukuran profiling diperlukan. Jumlah segmen saja tidak membuktikan urutan akan berbalik.
4. **Canvas 4K:** 3840×2160 memiliki 17,28× piksel dibanding 800×600; pengujian backward naif dapat bertambah mendekati faktor ini jika distribusi dan early exit tetap. Pemakaian memori, transfer dan kualitas antialiasing juga perlu diukur.

## A6. Reproducibility dan persiapan viva

Pengujian salinan bersih aktual: proyek disalin ke direktori sementara tanpa `node_modules` dan `out`; ini **bukan clone Git**. Di dalam salinan, keluaran ringkasnya:

```text
$ npm install --no-audit --no-fund
added 87 packages in 810ms
$ npm test
... 13 pemeriksaan OK ...
ALL CHECKS PASSED  (13 ok, 0 fail)
$ node tests.mjs
... 13 pemeriksaan OK ...
ALL CHECKS PASSED  (13 ok, 0 fail)
```

Perintah tersebut menggunakan Node/npm yang ditambahkan sementara ke `PATH` pada mesin uji; Node dan npm tidak tersedia langsung di PATH mesin tersebut. Viewer sebelumnya juga diuji dengan `npx serve web`. **Transkrip clone bersih, commit, dan URL GitHub Pages belum tersedia**: folder yang diberikan bukan repositori Git valid dan belum ada remote atau akses GitHub. Jangan menuliskan URL atau hash commit fiktif. Setelah repo tujuan tersedia, lakukan clone sungguhan, `npm install`, `npm test`, `npx serve web`, dan verifikasi URL Pages.

### Latihan menjawab viva

- **Jalankan langsung:** `node tests.mjs`; tunjukkan daftar pemeriksaan dan `ALL CHECKS PASSED`. Hasil tes tidak mencakup referensi segitiga yang hilang.
- **Mengapa forward, bukan backward?** Pada data dan mesin ini forward sekitar 1.440–2.049× lebih cepat; setiap piksel backward harus memeriksa banyak segmen. Perbandingan belum menyamakan cakupan dan tidak boleh digeneralisasi tanpa benchmark.
- **Jelaskan satu perubahan yang dapat dijadikan commit:** auto-flip winding serta pemeriksaan top-left eksak pada [raster.mjs](raster.mjs). Winding negatif ditukar agar tanda edge konsisten; edge pecahan memakai uji inklusif pada nol sehingga bias −1 integer tidak salah menolak nilai kecil positif. Uji winding dan fractional edge tersedia. Ini **contoh penjelasan perubahan**, bukan commit yang sudah dibuat.
- **Jika target WebGPU?** Port data dan pipeline ke GPU, gabungkan geometri, ukur biaya upload/draw, dan validasi cakupan serta colour space terhadap output rujukan. API baru tidak menjamin piksel identik.
- **Jika canvas 4K?** Ukur biaya rasterisasi, memori, upload dan device pixel ratio; clipping dan batching lebih penting, sedangkan backward naif memproses jauh lebih banyak piksel.

## Screenshot untuk lampiran

1. **A1:** buka [myplan.json](myplan.json) pada bagian `scale_px_per_m`, `origin_m`, dan titik `batas_luar`; ambil screenshot bersama [sumber sketsa](bukti/borobudur_ground_plan_source.png). Tambahkan screenshot tabel tahap A1 dalam laporan ini.
2. **A2:** screenshot `node tests.mjs` sampai `ALL CHECKS PASSED`, serta tabel hitungan manual A2. Tampilkan daftar delapan piksel dari laporan atau `RUNLINE` pada [tests.mjs](tests.mjs). Jelaskan referensi segitiga belum tersedia.
3. **A3:** jalankan `node triangle_gap_bug.mjs`; screenshot baris 6 ganda/6 celah dan `twice=0, gaps=0`, lalu screenshot kedua citra coverage sebelum dan sesudah secara berdampingan.
4. **A4:** jalankan `node draw_plan.mjs --fill`, `node compare.mjs out/plan_scratch.ppm plan_three.png --diff out/diff.ppm`, dan `node audit_diff.mjs`; screenshot output, PNG hasil, dan citra selisih. Screenshot prediksi dan tabel pengukuran benchmark di laporan; pengukuran ulang dapat berbeda.
5. **A5:** screenshot kedua gambar deuteranopia mati/menyala dengan kelima label dan marker terlihat. Gambar siap pakai tersedia pada tautan A5.
6. **A6:** screenshot `npm install`, `npm test`, dan `node tests.mjs` pada clone bersih setelah repo tersedia, serta halaman Pages dan URL browser. Hingga itu tersedia, screenshot salinan bersih hanya boleh diberi label **salinan bersih**, bukan clone atau hosting.
