# Modul 2 — Rasterisasi dan denah
# Praktikum Grafika Komputer Modul 2

# Nama / NIM: Satrio Putra Pratama / 20241337035
# Program Studi: S1 Informatika, Universitas Muhammadiyah Surabaya

Implementasi JavaScript rasterisasi garis/segitiga, viewer Three.js, hasil percobaan, dan keterbatasannya ada di [laporan](LAPORAN.md). Input [myplan.json](myplan.json) ditelusuri secara sederhana dari [denah Borobudur oleh Indon, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Borobudur_Ground_Plan.png), 2007, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Penelusuran dan penyederhanaan ini merupakan adaptasi; data yang diturunkan dibagikan di bawah lisensi yang sama. Lebar 123 m dikalibrasi menggunakan [UNESCO](https://whc.unesco.org/document/186919); titik-titik adalah perkiraan, bukan pengukuran survei. [Sumber gambar](bukti/borobudur_ground_plan_source.png) disertakan bersama atribusi ini. Salinan [web/myplan.json](web/myplan.json) diperlukan agar `serve web` dapat mengakses data. Jika mengubah denah, perbarui kedua salinan tersebut.

## Menjalankan

Memerlukan Node.js dan npm; hanya `three` dan `serve` merupakan dependensi langsung. Viewer menggunakan Three.js 0.160.0 melalui CDN, sehingga browser memerlukan internet.

```sh
npm install
npm test
node triangle_gap_bug.mjs
node draw_asterisk.mjs
node draw_plan.mjs --fill
node bench.mjs --iters 3
npx serve web
```

Buka URL yang dicetak `serve`. Pilih **Export PNG**, simpan sebagai `plan_three.png` di direktori proyek, lalu jalankan:

```sh
node compare.mjs out/plan_scratch.ppm plan_three.png --diff out/diff.ppm
```

`compare.mjs` mendukung PNG non-interlaced 8-bit RGB/RGBA dan PPM P6 tanpa dependensi tambahan. Gambar bukti tersedia di [bukti/](bukti/). Hasil PNG mentah viewer yang diukur ada di [plan_three.png](plan_three.png). File dalam `out/` merupakan keluaran yang dapat dibuat ulang.

## Toolchain dan Verified

27 November 2026 (Asia/Jakarta): Linux x86-64 kernel 7.2.15-76070215-generic; Node v24.22.3; npm 10.9.4; Google Chrome 158.0.8127.88 headless (SwiftShader); Three.js 0.160.0; `serve` 14.2.5. Node/npm pada mesin ini dijalankan dari runtime sementara karena tidak ada di PATH sistem.

**Verified:** salinan bersih tanpa `node_modules`/`out` → `npm ci` → `npm test` (13 lulus) → `npx serve web` → Chrome memuat canvas 800×600, lima baris legenda, toggle deuteranopia dan ekspor PNG. Ini salinan bersih, **bukan clone Git**, karena direktori yang disediakan tidak memiliki repositori Git yang valid. GitHub Pages belum terbit dan tidak ada URL atau remote yang tersedia. Referensi independen `ref/tri_ref.ppm` juga tidak disertakan; perbandingan terhadapnya belum dapat dilakukan.
