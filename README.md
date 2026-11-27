# Remi Joker

Game kartu **Remi Joker** (mirip Old Maid) yang bisa dimainkan di browser: lawan bot, atau bareng teman lewat **kode room**.

## Aturan

1. 52 kartu + **1 Joker** dibagi habis ke 2–4 pemain.
2. Di awal, cari sendiri 2 kartu yang angkanya sama (simbol dan warna bebas), lalu ketuk keduanya untuk menaruhnya ke meja. Joker tidak punya pasangan.
3. Bergiliran, ambil 1 kartu tertutup dari tetangga kiri atau kanan. Kalau cocok dengan salah satu kartumu, kamu wajib mencari dan menaruh pasangannya.
4. Pemain yang kartunya habis selamat dan keluar dari putaran.
5. Yang terakhir memegang Joker kalah.

**Mode Seru** menambahkan:
- **Angka Emas**: pasangan angka itu memberi ⭐.
- **Perisai**: kartu satu pemain tidak bisa diambil untuk sementara.
- **Joker Terbongkar**: semua orang tahu siapa pemegang Joker untuk sementara.

## Menjalankan

```bash
npm install
npm run dev      # buka http://localhost:5173
npm test         # tes mesin aturan, protokol, dan kalimat bot
npm run build    # hasil di folder dist
```

## Deploy ke Vercel

Proyek ini statis. Impor folder ini di Vercel apa adanya (preset Vite terdeteksi otomatis): build command `npm run build`, output `dist`. Tidak ada environment variable.

## Cara kerja main online

Tidak ada server game. Pemain terhubung langsung antar-browser lewat WebRTC (PeerJS); server perantara umum milik PeerJS hanya dipakai untuk mempertemukan mereka lewat kode room.

- **Host** menjalankan seluruh aturan dan satu-satunya pemegang state. Tamu hanya mengirim niat (`lay`, `take`) yang divalidasi host.
- Tiap tamu menerima salinan state yang sudah disaring: tangan lawan diganti kartu kosong, dan kartu yang diambil hanya terlihat oleh pengambil dan korbannya (`src/net/protocol.ts`).
- Kalau tamu keluar di tengah game, kursinya diambil alih bot. Kalau host keluar, game berhenti.
- Pemain yang diam lebih dari 30 detik dimainkan otomatis supaya yang lain tidak menunggu.

Keterbatasan: pada sebagian jaringan (misalnya NAT ketat atau jaringan kantor) koneksi WebRTC bisa gagal. Solusinya server relay seperti PartyKit, Ably, atau Supabase Realtime.

## Struktur

```
src/engine/   aturan murni (tanpa React): kartu, giliran, skor, event, bot
src/net/      protokol pesan, penyaringan informasi, sesi host/tamu (PeerJS)
src/ui/       React: meja, kartu SVG, lobi, omongan bot, efek suara
```

Mesin aturan tidak bergantung pada tampilan, jadi bisa dipindah ke server kalau suatu saat dibutuhkan.
