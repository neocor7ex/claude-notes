# claude-notes

Notebook riset berbasis sumber, ditenagai Claude. Unggah PDF atau teks, ajukan
pertanyaan, dan dapatkan jawaban dengan **sitasi yang bisa diklik** ke kutipan
aslinya. Panel Studio membuat ringkasan, panduan belajar, FAQ, briefing, dan
linimasa dari sumber Anda.

## Fitur

- **Notebook**: kumpulan sumber, chat, dan catatan per topik
- **Sumber**: PDF (maks. 30 MB), TXT, MD, CSV, HTML, JSON, atau tempel teks; bisa dinonaktifkan per sumber
- **Chat dengan sitasi**: jawaban di-stream, setiap klaim menunjuk ke kutipan dan halaman sumber
- **Studio**: Ringkasan, Panduan belajar, FAQ, Briefing, Linimasa, disimpan sebagai catatan
- **Skill**: bisa dipakai dari Claude Code (desktop dan CLI) dan agen lain yang mendukung `SKILL.md`, misalnya Hermes

## Privasi

Semua data (notebook, file sumber, riwayat chat) disimpan **lokal** di folder
`data/`, yang masuk `.gitignore`. API key ada di `.env.local`, yang juga tidak
ter-commit. Isi sumber hanya dikirim ke API Anthropic saat Anda bertanya atau
memakai Studio.

## Menjalankan

Butuh Node.js 22 atau lebih baru.

```bash
git clone <url-repo> claude-notes
cd claude-notes
npm install
cp .env.example .env.local   # lalu isi ANTHROPIC_API_KEY
npm run dev
```

Buka http://localhost:3000.

Alternatif tanpa API key: jalankan `ant auth login` (login Claude Console lewat
browser), lalu kosongkan `ANTHROPIC_API_KEY`.

## Skill untuk Claude Code / Hermes

Folder `skills/claude-notes/` berisi skill berformat `SKILL.md` dan CLI tanpa
dependensi (`scripts/cn.mjs`) yang memanggil API app ini. App harus sedang
berjalan.

**Claude Code (CLI dan desktop)**: salin atau symlink folder skill ke folder skill
pribadi Anda:

```bash
ln -s "$(pwd)/skills/claude-notes" ~/.claude/skills/claude-notes
```

Repo ini juga punya `.claude-plugin/`, jadi setelah ada di GitHub bisa dipasang sebagai plugin:
`/plugin marketplace add <owner>/claude-notes`, lalu `/plugin install claude-notes@claude-notes`.

**Hermes**: salin folder `skills/claude-notes` ke direktori skill Hermes
(lihat dokumentasi Hermes untuk lokasinya, biasanya `~/.hermes/skills/`).

Contoh pemakaian CLI secara langsung:

```bash
node skills/claude-notes/scripts/cn.mjs create "Riset energi"
node skills/claude-notes/scripts/cn.mjs add <id> laporan.pdf
node skills/claude-notes/scripts/cn.mjs ask <id> "Apa temuan utamanya?"
node skills/claude-notes/scripts/cn.mjs studio <id> summary
```

## Struktur

```
src/app/                 Halaman dan API route (Next.js App Router)
src/components/          UI notebook (Sumber · Chat · Studio)
src/lib/claude.ts        Integrasi Claude API (sitasi, streaming, caching)
src/lib/store.ts         Penyimpanan lokal berbasis file di ./data
skills/claude-notes/     Skill SKILL.md + CLI
.claude-plugin/          Manifest plugin Claude Code
```

## Lisensi

Dilisensikan di bawah [Apache License 2.0](LICENSE). Lihat juga [NOTICE](NOTICE).

claude-notes adalah proyek independen dan tidak berafiliasi dengan, didukung,
atau disponsori oleh Anthropic. "Claude" adalah merek dagang Anthropic, PBC.
