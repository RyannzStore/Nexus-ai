# Nexus AI

Aplikasi chat AI dengan antarmuka Liquid Glass. Seluruhnya bisa dijalankan di paket gratis: **Groq Free**, **Neon Free**, dan **Vercel Hobby**.

Stack: Next.js 15 (App Router), TypeScript, Tailwind CSS 4, Framer Motion, Lucide, Prisma 6, PostgreSQL, Auth.js v5.

## Status verifikasi

| Pemeriksaan | Status |
| --- | --- |
| 13 tes logika (konteks token, error kuota, parser SSE, client Groq ke server tiruan, validasi, password) | Lolos |
| SQL migrasi dan query rate limit di PostgreSQL lokal | Lolos |
| Tampilan landing dan chat (desktop dan ponsel) lewat pratinjau dengan pustaka pengganti | Dicek visual |
| `npm install`, `next build`, typecheck dengan tipe asli | **Belum dijalankan** |
| Login, Prisma, dan Groq asli secara end-to-end | **Belum dijalankan** |

Tidak ada `package-lock.json`; file itu terbentuk saat `npm install` pertama. Commit file tersebut.

## Menjalankan di lokal

Butuh Node.js 20 atau lebih baru.

1. `npm install`
2. Buat database gratis di https://console.neon.tech, buka **Connect**, salin string *pooled* dan *direct*.
3. Buat API key gratis di https://console.groq.com/keys.
4. `cp .env.example .env`, lalu isi `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET` (`openssl rand -base64 32`), dan `GROQ_API_KEY`.
   Pakai nama file `.env` (bukan `.env.local`) supaya Prisma CLI ikut membacanya.
5. `npm run db:deploy` untuk membuat tabel.
6. `npm run dev`, buka http://localhost:3000, lalu daftar.

Cek tambahan: `npm test`, `npm run typecheck`, `npm run build`. Koneksi database: `GET /api/health`.

## Deploy ke Vercel Hobby

1. Push folder ini ke GitHub, lalu **Import** di Vercel.
2. Isi semua variabel dari `.env.example` di **Settings > Environment Variables**.
3. Jalankan `npm run db:deploy` sekali dari komputermu (memakai database yang sama), dan ulangi setiap ada migrasi baru.
4. Deploy. Setelah akunmu dibuat, pertimbangkan `ALLOW_REGISTRATION="false"` lalu redeploy.

Pilih region Vercel yang dekat dengan region Neon.

## Mengganti model

| Preset | Variabel | Nilai contoh | Reasoning | Batas output |
| --- | --- | --- | --- | --- |
| Nexus Nova (bawaan) | `GROQ_MODEL_NOVA` | `openai/gpt-oss-20b` | low | 2048 |
| Nexus Core | `GROQ_MODEL_CORE` | `openai/gpt-oss-20b` | low | 1024 |
| Nexus Zenith | `GROQ_MODEL_ZENITH` | `openai/gpt-oss-120b` | high | 3072 |

Urutan pemilihan: variabel preset, lalu `GROQ_MODEL_DEFAULT`, lalu `openai/gpt-oss-20b`. Cukup ubah env dan redeploy.
Nama, warna orb, dan tingkat reasoning ada di `src/lib/ai/catalog.ts`.

ID di atas diperiksa pada 29 November 2026. `llama-3.1-8b-instant` dan `llama-3.3-70b-versatile` sudah dihentikan untuk paket free/developer sejak Agustus 2026. Cek [daftar model](https://console.groq.com/docs/models) dan [deprecation](https://console.groq.com/docs/deprecations).

## Kuota gratis

Halaman [rate limits](https://console.groq.com/docs/rate-limits) mencantumkan untuk kedua model GPT-OSS: 30 request/menit, 8.000 token/menit, 200.000 token/hari (angka dasar; lihat batas akunmu di konsol). Kuota dipakai bersama oleh semua pengguna aplikasimu.

Penghematan yang diterapkan:

- Riwayat dibatasi `GROQ_CONTEXT_TOKENS` (perkiraan) dan maksimal 16 pesan; pesan terbaru selalu utuh.
- Isi lampiran hanya dikirim untuk lampiran terbaru; jawaban lama yang panjang dipotong.
- System prompt pendek, judul percakapan dibuat tanpa AI, reasoning `low` kecuali Zenith.
- Tidak ada retry atau fallback otomatis.
- Tombol berhenti membatalkan request ke Groq.
- Batas per pengguna: `CHAT_LIMIT_PER_MINUTE` dan `CHAT_LIMIT_PER_DAY`.

Saat kuota habis, pengguna melihat pemberitahuan dan hitung mundur (jika Groq mengirim waktunya). Aplikasi tidak punya kode pembayaran atau upgrade. Agar tidak pernah ditagih, biarkan akun Groq, Neon, dan Vercel tetap di paket gratis.

Catatan paket gratis: Vercel Hobby hanya untuk pemakaian non-komersial. Neon Free tidur saat menganggur, jadi request pertama bisa lebih lambat. Syarat layanan dapat berubah.

## Struktur

```
prisma/                 schema dan migrasi
src/
  app/                  halaman dan route handler (api/chat, api/conversations, api/auth)
  components/           orb, ambient, motion, ui, chat, landing, auth, settings
  hooks/                useChat (streaming), useMediaQuery
  lib/ai/               preset model, konteks, client Groq, parser SSE, error
  lib/auth/             hash password, sesi
  lib/actions/          server actions (akun dan pengaturan)
  auth.ts, auth.config.ts, middleware.ts
tests/
```

## Keamanan

- `GROQ_API_KEY` hanya dibaca di server.
- Password di-hash dengan scrypt; ganti password menggugurkan semua sesi.
- Setiap query percakapan difilter `userId`.
- Route API mengecek origin; input divalidasi dengan Zod.
- Rate limit login, daftar, password, dan chat disimpan di PostgreSQL.
- Gambar di Markdown tidak dimuat otomatis.

## Batasan

- Lampiran hanya file teks dan kode (maksimal 3 file, total 8.000 karakter). Gambar dan PDF belum didukung karena model bawaan hanya menerima teks.
- Belum ada reset password lewat email atau verifikasi email (butuh layanan email).
- Pindah percakapan saat jawaban mengalir akan menghentikan jawaban; bagian yang sudah dibuat disimpan.
- Satu respons dibatasi sekitar 52 detik agar sempat tersimpan.
