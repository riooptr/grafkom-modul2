# Laporan kegiatan Modul 2

Tanggal pengamatan dan akses sumber: 27 November 2026. Toolchain: Linux x86-64 7.2.15-76070215-generic, Node 24.22.3, npm 10.9.4, Google Chrome 158.0.8127.88 headless/SwiftShader, Three.js 0.160.0. Lihat README untuk reproduksi.

## Lab 1 — input, pipeline, dan refleksi

**Input.** Denah dipilih dan ditelusuri dari [Borobudur Ground Plan](https://commons.wikimedia.org/wiki/File:Borobudur_Ground_Plan.png), karya Indon (2007), lisensi [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/); [salinan sumber](bukti/borobudur_ground_plan_source.png). Koordinat polyline menyederhanakan dinding terluar, pembagian galeri, teras lingkar, stupa dan empat akses tangga dari gambar. Konversi perkiraan memakai lebar 760 piksel gambar sebagai 123 m berdasarkan [UNESCO](https://whc.unesco.org/document/186919); ini bukan denah ukur dan tidak menjamin ketepatan bagian dalam. Satuan meter, skala 4 piksel/m, origin (7,7), sumbu dunia y ke atas. Tangga merupakan akses masuk; garis dinding luar masih disederhanakan sebagai garis tertutup sehingga bukaan pintu tidak dimodelkan sebagai celah. Borobudur tidak memiliki cella; untuk mempertahankan skema kategori tugas, `cella` menandai galeri/teras dan `shrine` menandai stupa, bukan klaim ruangan cella.

**Perjalanan satu segmen dinding**, misalnya (38,03; 123) → (84,97; 123):

1. Aplikasi membaca JSON dan memperoleh endpoint, kategori serta skala/origin.
2. Pemodelan/transformasi memetakan meter ke posisi layar; y dibalik satu kali, menghasilkan kira-kira (180,79) → (368,79) pada 800×600.
3. Pada jalur Three.js, vertex masuk ke `BufferGeometry`, kemudian transformasi kamera ortografik menghasilkan koordinat clip.
4. Clipping membatasi primitif pada viewport; viewport mengubah koordinat terproyeksi ke koordinat framebuffer.
5. Rasterisasi memilih sampel yang terkena garis; implementasi sendiri memakai Bresenham, WebGL memilih cakupan menurut implementasinya dan multisampling.
6. Fragment diberi warna kategori, diuji dan di-blend; hasil disimpan dalam framebuffer dan ditampilkan sebagai piksel layar.

**Prediksi sebelum benchmark.** Lihat [PREDIKSI.md](PREDIKSI.md): forward menang sekitar 100× pada 1× dan 10× pada 10×. Perkiraan didasarkan pada jumlah operasi, bukan angka terukur.

**Membaca pipeline WebGL.** [WebGL Fundamentals: How It Works](https://webglfundamentals.org/webgl/lessons/webgl-how-it-works.html) menjelaskan vertex shader yang menghasilkan posisi lalu GPU merasterisasi segitiga dan memanggil fragment shader dengan nilai yang diinterpolasi. Berbeda dari `raster.mjs`, yang menghitung edge function pada CPU di dalam dua loop dan langsung memanggil `fb.set`, WebGL memisahkan pemrosesan vertex dan fragment serta menyerahkan pembangkitan fragment dan interpolasi ke pipeline GPU. Pemisahan ini memungkinkan transformasi dan shading dapat diprogram, sementara rasterisasi dijalankan oleh perangkat. Top-left, pusat sampel, dan ruang warna tetap harus dipahami ketika hasilnya dibandingkan; bentuk API yang lebih ringkas tidak menjamin dua algoritme menghasilkan piksel identik.

**Refleksi pusat piksel.** [Microsoft, Directly Mapping Texels to Pixels (D3D9)](https://learn.microsoft.com/en-us/windows/win32/direct3d9/directly-mapping-texels-to-pixels) menjelaskan bahwa pusat piksel D3D9 berada di koordinat integer; origin (0,0) adalah pusat piksel kiri atas. D3D10 menempatkan origin di sudut kiri atas render target sehingga pusat piksel pertama (0.5,0.5), seperti dijelaskan pula dalam [dokumentasi koordinat D3D10](https://learn.microsoft.com/en-us/windows/win32/direct3d10/d3d10-graphics-programming-guide-resources-coordinates). Perbedaan konvensinya setengah piksel pada masing-masing sumbu. Pada quad D3D9 yang sejajar layar, menggeser posisi geometri sebesar (−0.5,−0.5) piksel menyelaraskan batasnya; koreksi UV saja tidak selalu memperbaiki cakupan MSAA. Sumber independen [Josh Jers, Understanding Half-Pixel and Half-Texel Offsets](https://www.drilian.com/posts/2008.11.24-understanding-half-pixel-and-half-texel-offsets/) menunjukkan bahwa sampling di sudut texel mencampur tetangga dengan bilinear filtering dan menjelaskan konsekuensi MSAA.

Di `raster.mjs`, baris `const px = x + 0.5, py = y + 0.5` (lihat baris 149) mengodekan pusat D3D10-style. Uji blit checkerboard hitam-putih satu texel per sel ke target berukuran sama, dengan bilinear filtering: offset salah menghasilkan abu-abu atau pergeseran; grid satu piksel mengungkap batas atas/kiri yang pudar atau hilang. Perubahan pada studi kasus: tambahkan gambar checkerboard dan grid referensi yang membandingkan hasil per piksel, termasuk batas viewport, dengan MSAA menyala dan mati. Ini menangkap kesalahan yang dapat tersembunyi di foto atau denah dengan bidang warna luas.

## Lab 2 — primitif dan diagnosis

DDA dan Bresenham menghasilkan daftar `[(2,1),(3,2),(4,2),(5,3),(6,3),(7,4),(8,4),(9,5)]`. E4: edge pada (3,3) = (8,12,8); dua titik lain berada di luar. E5: bobot (0.5,0.25,0.25), jumlah 1, interpolasi 20. Uji 24 jari-jari memastikan ujungnya dalam ±1 piksel dari radius geometris dan setiap langkah terhubung. Gambar: [asterisk](bukti/asterisk.ppm).

**Diagnosis coverage.** Enam piksel diagonal `(2,2)` hingga `(7,7)` tertulis dua kali dengan `>= 0`; dengan `> 0`, enam itu hilang. Keduanya menilai edge bersama bernilai nol secara sama. Aturan top-left memasukkan hanya salah satu sisi, sehingga hasil 36 sekali, 0 ganda, 0 celah. [Coverage sebelum](bukti/gap_coverage_buggy.ppm) menandai ganda dengan merah; [coverage sesudah](bukti/gap_coverage_fixed.ppm) menunjukkan seluruh 36 sampel sekali. Diagnosis ini dicatat setelah pemeriksaan implementasi yang sudah ada, sehingga urutan “sebelum membaca perbaikan” tidak dapat diklaim.

Untuk persegi [1,3] × [1,3], menguji pusat `(x+0.5,y+0.5)` menghasilkan x,y = 1,2 (2×2). Menguji titik integer dan memasukkan kedua ujung menghasilkan x,y = 1,2,3 (3×3); pusat yang dianggap di integer berjarak setengah piksel ke kiri-atas dari pusat konvensi pertama, dan memasukkan kedua batas menambah baris/kolom bawah-kanan. Ini dua perubahan konvensi yang perlu dibedakan.

Perbaikan pitfall: winding negatif dibalik otomatis, segitiga degenerat dilewati, dan edge non-top-left diuji secara eksak alih-alih bias −1 yang tidak valid untuk koordinat pecahan. Bounding box sudah di-clamp. Referensi `ref/tri_ref.ppm` yang diminta tidak tersedia; kecocokan pixel demi pixel terhadapnya belum diverifikasi. `ref/square_fill_ref.ppm` diperbarui setelah perbaikan orientasi top-left dan karenanya bukan referensi independen untuk validasi algoritme.

## Lab 3 — perbandingan dan keputusan

Viewer merender `THREE.Line` dan `ShapeGeometry`, pada 800×600 dengan pixel ratio 1. [PNG hasil](plan_three.png); [selisih diperbesar 6×](bukti/diff.ppm). Setelah `node draw_plan.mjs --fill`, perbandingan memperoleh **469080/480000 piksel identik (97,73%)**, PSNR **27,5 dB**, SSIM global 0,995. Siluet dan latar cocok di daerah luas. Selisih terkonsentrasi pada garis/batas: rasterisasi Bresenham integer dan aturan garis/posisi sampel WebGL berbeda, dan MSAA menghasilkan campuran warna. Karena belum ada klasifikasi otomatis atas setiap piksel selisih, tidak dapat dibuktikan bahwa semuanya murni anti-aliasing; perbedaan aturan garis dan blending juga mungkin berkontribusi.

| Zoom | Forward (ms) | Backward (ms) | Backward / forward |
|---|---:|---:|---:|
| 1× | 1,133 | 2321,396 | 2049,4× |
| 10× | 2,752 | 3963,232 | 1440,1× |

Tiga iterasi setelah warm-up, 152 segmen dan viewport 800×600; pengukuran bersifat lokal dan metode berbeda cakupannya (Bresenham vs jarak ≤0,75 piksel), jadi bukan benchmark kualitas identik. Arah prediksi benar, tetapi faktornya terlalu rendah, terutama 10×; jumlah segmen, operasi jarak, clipping penulisan framebuffer, dan optimisasi runtime memengaruhi hasil; pada 10× banyak segmen berada di luar layar sehingga lebih sedikit pixel yang menghentikan loop lebih awal. Pilih forward untuk viewer pan/zoom: biaya bergantung pada panjang garis, bukan seluruh kombinasi piksel dan segmen. Untuk zoom tinggi perlu clipping segmen sebelum rasterisasi agar titik yang jauh di luar layar tidak diiterasi.

Legenda memakai lima warna viridis, teks, dan bentuk berbeda. [Filter mati](bukti/deuteranopia_off.png), [filter menyala](bukti/deuteranopia_on.png). Label dan bentuk tetap membedakan semua kategori; simulasi tidak menggantikan pengujian pengguna. Halaman belum dipublikasikan karena tidak ada checkout Git atau remote GitHub yang tersedia.

**Refleksi pustaka.** Three.js menyiapkan buffer, kamera, geometri dan material, sementara WebGL menangani transformasi, clipping, rasterisasi, interpolasi serta fragment pada GPU. Kita tetap menentukan denah yang sah, urutan dan orientasi vertex, skala, transformasi y, ukuran viewport, pixel ratio, serta ruang warna dan pilihan material. Kesalahan winding sempat membuat siluet tak terlihat; `DoubleSide` membuat kedua sisinya terlihat. Pada 10.000 segmen, overhead banyak objek/geometri dan draw call menjadi bottleneck viewer; gabungkan buffer menurut kategori, lakukan culling dan gunakan level of detail. Pada metode backward yang naif, jumlah uji jarak justru tumbuh sebagai jumlah piksel dikali jumlah segmen. Ukur profil aktual sebelum memilih optimasi.
