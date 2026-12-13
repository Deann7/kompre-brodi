# KomDef

Simulasi ujian lisan kedokteran berbasis AI untuk pemakaian pribadi di komputer sendiri (tanpa login). Penguji menampilkan pertanyaan sebagai teks, Anda menjawab dengan mengetik atau mendikte lewat mikrofon, materi diambil dari PDF Anda, dan hasil disimpan di Supabase.

## Setup

1. `npm install`
2. Salin `.env.example` menjadi `.env.local` dan isi (lihat di bawah).
3. Di Supabase, buka SQL Editor lalu jalankan berurutan `supabase/migrations/0001_init.sql`, `0002_anon_policies.sql`, dan `0003_cases.sql`.
4. Taruh PDF di `materials/original/`, lalu `npm run ingest` (otomatis dilanjutkan `npm run cases` untuk membangun indeks kasus).
5. `npm run dev`, buka http://localhost:3000 (Chrome atau Edge).

| Variabel | Fungsi |
| --- | --- |
| `GEMINI_API_KEY` | key dari https://aistudio.google.com/apikey |
| `GEMINI_TEXT_MODEL` | model utama dan evaluasi (default `gemini-flash-latest`) |
| `GEMINI_TURN_MODEL` | model giliran penguji, dipilih yang cepat (`gemini-flash-lite-latest`). Kosong berarti sama dengan model utama |
| `GEMINI_MAX_OUTPUT_TOKENS` | batas token keluaran (default 2048; token berpikir ikut dihitung) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | project Supabase |

Semua panggilan Gemini dan Supabase dilakukan dari server (`src/app/api`); browser tidak pernah memegang key Gemini. SDK `@google/genai` dipaksa memakai API `v1beta` (versi default `v1` tidak mengenal alias `-latest`). Kuota habis menghasilkan pesan 429 yang jelas dan tidak pindah ke model berbayar; error 503 "model sibuk" dicoba ulang otomatis.

## Keamanan data

Tanpa login, jadi tabel dibuka untuk role `anon` lewat `0002_anon_policies.sql`. Artinya siapa pun yang memegang URL dan publishable key project Anda bisa membaca dan menulis tabel itu. Pakai hanya secara lokal, jangan membagikan key, dan jangan men-deploy aplikasi ini ke internet tanpa menambah autentikasi dan membatasi policy. Jangan memasukkan data pasien yang dapat diidentifikasi.

## Fitur

- **Ujian lisan** (`/`): satu pertanyaan per giliran dengan follow-up dari jawaban Anda, bersumber dari potongan PDF yang relevan (bukan seluruh PDF). Hasil akhir berupa skor per kategori (akurasi 30%, penalaran 25%, kelengkapan 20%, komunikasi 15%, lanjutan 10%) dengan sitasi `dokumen hal.N`. Ini estimasi AI, bukan nilai akademik resmi.
- **Koreksi transkrip**: sebelum evaluasi, jawaban hasil pengenalan suara bisa diperbaiki (misalnya istilah medis yang salah dengar).
- **Riwayat**: semua sesi tersimpan di Supabase, bisa dibuka ulang atau dihapus dari beranda.
- **Kasus** (`/cases`): katalog kasus dari materi, dikelompokkan per kategori (Anak, Obstetri-Ginekologi, Mata, Neurologi, Respirasi, dan seterusnya) dengan filter Bedah dan pencarian judul. Tombol "Ujikan" memulai ujian yang dibatasi ke halaman kasus itu: penguji menyajikan skenario bertahap dan kutipan hanya diambil dari kasus tersebut. Tombol "Materi" membuka PDF di halaman awal kasus.
- **Materi** (`/materials`): lihat PDF, lompat ke halaman, cari teks (full-text search Postgres), bookmark dan catatan per halaman.
- **Kemajuan** (`/progress`): rata-rata per kategori, skor per topik, jadwal ulang sederhana (topik dengan skor rendah muncul lebih cepat: <60 → 1 hari, <75 → 3, <90 → 7, selebihnya 14), dan topik revisi yang paling sering muncul.

## Indeks kasus

`npm run cases` membaca potongan teks di database dan membuat tabel `cases`. Untuk materi yang punya header kasus (mis. `Kompre FKUI · Anak · C1 …`, Bahan Belajar Kompre), nomor, judul, kategori, dan rentang halaman diambil langsung dari materi. Untuk materi tanpa header (KOMPILASI BANIFIDI), kasus dikenali dari vignette "Kasus …" dan kategorinya ditentukan otomatis oleh Gemini dari isi kasus (bayi dan anak selalu masuk Anak). Materi tidak punya kategori Bedah, jadi penanda Bedah berasal dari label "Bedah" di materi atau ditentukan otomatis oleh Gemini; keduanya ditandai di UI dan bisa meleset. `npm run cases -- --dry` hanya menampilkan hasil tanpa menulis ke database.

## Materi PDF

`npm run ingest` mengekstrak teks per halaman, memecahnya menjadi potongan, dan menyimpannya ke tabel `documents` dan `document_chunks`. File yang sama (hash identik) dilewati. PDF sampai 50 MB diunggah ke bucket privat `materials`; yang lebih besar (batas gratis Supabase) dibuka langsung dari `materials/original/` di komputer ini. Halaman tanpa teks (hasil scan) ditandai dan tidak terindeks; perlu OCR terpisah. Tanpa kredensial Supabase, ingest menulis `materials/processed/chunks.json` dan pencarian berjalan lokal, tetapi riwayat, materi, dan kemajuan tidak aktif.

## Jawaban dan dikte

Penguji tidak bersuara; pertanyaan tampil sebagai teks dan kolom jawaban langsung bisa diketik (Enter kirim, Shift+Enter baris baru). Tombol mikrofon di kolom jawaban memakai Web Speech API browser (`id-ID`) untuk mendikte ke kolom teks, yang bisa diedit sebelum dikirim. Mikrofon hanya aktif selama tombol ditekan dan berhenti sendiri setelah diam beberapa detik (atur di Pengaturan dikte). Rekaman tidak disimpan oleh KomDef; di Chrome audio diproses layanan pengenalan suara milik browser. Bila browser tidak mendukung dikte, ketik saja.

## Karakter 3D

React Three Fiber dengan state IDLE, LISTENING, THINKING, PAUSED, ERROR, kedip, napas, dan gerak kepala. Karakter bawaan prosedural. Untuk model VRM sendiri, taruh `amanda.vrm` atau `adrian.vrm` di `public/avatars/` (periksa lisensinya).

## Struktur

| Path | Fungsi |
| --- | --- |
| `src/app/exam`, `results` | ruang ujian, koreksi transkrip, hasil |
| `src/app/materials`, `progress`, `cases` | pembaca materi, kemajuan belajar, katalog kasus |
| `src/app/api` | exam, evaluate, sessions, materials, marks, progress, cases |
| `src/hooks/useDictation.ts` | dikte suara (Web Speech API) |
| `src/lib` | Gemini, Supabase, retrieval, prompt, skema, agregasi kemajuan |
| `supabase/migrations` | skema database dan policy |
| `scripts/ingest.mjs`, `scripts/cases.mjs` | ekstraksi PDF dan pembangun indeks kasus |

## Batasan

Belum ada mode tutor, kasus klinis, pasien virtual, dan rapid fire. Pembaca PDF memakai penampil bawaan browser, jadi lompat halaman bergantung pada dukungan `#page=` di browser. Rate limit disimpan di memori. Ini simulasi edukasi, bukan konsultasi klinis.

## Perintah

`npm run dev | build | lint | typecheck | ingest | cases`
