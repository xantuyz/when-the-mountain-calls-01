# BUILD-REPORT — when-the-mountain-calls-01

**BUKAN bagian entri repo.** Laporan kerja builder untuk koordinator.
Kompetisi: When the Mountain Calls (slug `u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890`), $8, gratis.
Sesi builder dimulai setelah jam buka (2026-12-10T16:06:33Z). Semua kode game
ditulis fresh di sesi ini; tidak ada submit, tidak ada repo GitHub dibuat.

## File entri (di direktori ini)

| File | Ukuran | Keterangan |
| --- | --- | --- |
| `game/index.html` | 906 B | Canvas 1280x720 + status aria-live, tanpa network ref |
| `game/src/rng.js` | 1.645 B | mulberry32 + helper (int/range/pick/shuffle) |
| `game/src/config.js` | 3.659 B | Konstanta, 9 region + landmark, palet, glyph |
| `game/src/world.js` | ~21 KB | Mapgen seeded, quest, clue, gear, pass berubah |
| `game/src/encounter.js` | ~12 KB | Combat bump-attack + AI wolf/mite/crow/boss + taktik |
| `game/src/render.js` | ~13 KB | Canvas ASCII + HUD + layar judul/akhir |
| `game/src/input.js` | ~2,4 KB | Antrean aksi keyboard (panah/JKL+YUB/WASD, E/G/H/F/D/./R/N) |
| `game/src/shots.js` | ~4,7 KB | Staging 4 shot dari state legal (seed 7) |
| `game/src/main.js` | ~4,1 KB | Loop 1 keypress = 1 turn + state machine + ?shot= |
| `main.ts` | 9.595 B | Ditulis fresh di sesi ini (pola starter, refusal report) |
| `vendor/makefun-game.ts` | 56.282 B | Copy verbatim dari starter (kit lib; sha256 cocok) |
| `LICENSE` | 1.095 B | MIT, copy verbatim dari starter |
| `serve.ts` | 2.612 B | Copy verbatim dari starter (helper dev) |
| `shots.json` | 207 B | 4 shot (cover/quest/return/end, seed 7) |
| `README.md` | 3.842 B | Ditulis sendiri, 3 badge make.fun (owner xantuyz) |
| `screenshots/1-cover.jpg` | 167.088 B | 1280x720 JPEG |
| `screenshots/2-quest.jpg` | 161.578 B | 1280x720 JPEG |
| `screenshots/3-return.jpg` | 168.595 B | 1280x720 JPEG |
| `screenshots/4-end.jpg` | 63.788 B | 1280x720 JPEG |

Total source game + main.ts: **75.019 byte** (cap dossier 163.840).
Total game/: 65.424 byte. Tidak ada symlink di game/.

## Validasi lokal

- `node main.ts` (MAKEFUN_OUTPUT_DIR=out-test): **exit 0**; menghasilkan
  `dossier.json` + `game/` + `screenshots/`. Dijalankan 2x: **dossier.json
  byte-identik** antar run (deterministik).
- `dossier.json`: **816.703 byte** (cap 1,5 MiB), JSON valid, text 66.087 byte.
- Screenshot: 4 file, 1280x720, masing-masing ≤ 256 KiB, pertama `1-cover.jpg`.
- `grep` game/: **bersih** — tanpa `http://`, `https://`, `eval`, `new Function`,
  `localStorage`, `cookie`, `serviceWorker`; semua import relatif di dalam game/.
- Determinisme worldgen (Node): seed 7 dua kali → summary identik; seed beda →
  dunia beda. Seed 7: quest curse, target Old Shrine region 7.
- Mapgen (13 seed diuji, BFS): glyph gate sesuai jenisnya; tiap dinding border
  tepat 1 lubang (gate); dengan semua gear semua region + gear tercapai; tanpa
  gear region 4+ tidak tercapai (gating bekerja); dengan picks saja region 4–6
  tercapai, 7–9 tidak.
- Combat (Node): bump bunuh mite HP 1; defend: hit 1 → 0 + riposte 1 (wolf HP
  3→2); flare dorong wolf jarak 1→3; wolf takut torch (tidak menyerang dalam
  2 tile); boss seed 8: HP 12 dmg 2, ada di target region.
- Playtest browser (puppeteer + headless Chrome 158): tanpa JS error (hanya
  404 favicon, tidak berbahaya). Title → Space → gerak → E → . → H: 6 turn,
  posisi benar, log benar.

## Baca-ulang screenshot (visual, dibaca kembali satu per satu)

1. **1-cover.jpg** — Region 4/9 Wolf Crag, TURN 23. Player `@` dengan wolf `w`
   bersebelahan; panel TACTICS terbuka: [A] Attack / [D] Defend / [.] Wait /
   [F] Torch flare, masing-masing dengan trade-off. HUD lengkap: SEED 7,
   QUEST "Break the curse at the shrine" IN PROGRESS, CLUE hijau (TRUE CLUE,
   nama region + landmark persis), GEAR (! Torch, P Climbing Picks,
   E Rations x1), HP 10/10, TURNS 23, SLAIN 3, minimap 3x3 (region 4 aktif,
   `!` di region 7), LOG 3 baris. Footer kontrol + legenda + credits.
2. **2-quest.jpg** — Region 2/9 Pine Stair, TURN 8. Player di samping standing
   stone `S`; CLUE sudah terungkap (hijau); LOG menampilkan isi stone;
   region berbeda dari cover. TACTICS "pass is quiet" (tidak ada musuh dekat).
3. **3-return.jpg** — Region 7/9 Old Shrine, TURN 41, STORM. Banner kuning
   "THE PASS HAS CHANGED — THE OLD GATE IS SHUT" di atas map; header
   "!! STORM — THE PASS HAS CHANGED !!"; QUEST Status DONE, terbungkus 2 baris
   ("return to the Trailhead Cairn (region 1)"); GEAR lengkap (Torch, Picks,
   Rope, Ward Charm, Rations); minimap "PASS: CHANGED", region 1–7 visited;
   LOG: "THE MOUNTAIN STIRS! …", "You raise the Ward Charm. The curse
   shatters…"; gate lama `X` terlihat di border; player `@` di samping
   landmark `M`.
4. **4-end.jpg** — Layar VICTORY: "The curse is broken and the mountain lets
   you go — you came down from the pass." Statistik: Quest DONE, Turns 58,
   Foes slain 6, Farthest region 7/9, Regions visited 7/9, Seed 7;
   "Press R to climb again · N for a new mountain"; baris credits.

## Revisi yang dilakukan (setelah versi lengkap pertama + uji)

1. **Koridor menembus dinding border (bug mapgen, kritis)** — `carveCorridor`
   semula menggambar L horizontal-dulu sehingga kakinya berjalan di sepanjang
   garis dinding dan membuka lubang ekstra di sebelah tiap gate, plus
   menimpa glyph hazard gate (`%`/`=` jadi `.`). Perbaikan: urutan kaki-L
   dipilih per orientasi gate + guard jangan menimpa hazard/stone/landmark.
   Diverifikasi ulang dengan BFS di 13 seed (semua cek lolos).
2. **Tombol H dobel (bug input)** — `KeyH` terdaftar sebagai gerak vi-kiri
   sehingga menelan perintah makan ration (H menggerakkan player, bukan makan).
   Perbaikan: H = eat ration; gerak vi jadi JKL + YUB (A menutup kiri).
   Footer/title/README diperbarui. Diverifikasi via playtest browser.
3. **Import salah** — `main.js` mengimpor `adjacentEnemies` dari
   `encounter.js` padahal fungsinya di `world.js` (shot tidak jalan,
   `__shotReady` tak pernah true). Diperbaiki; shot lalu jalan.
4. **Teks victory generik** — semula selalu menyebut relic walau quest-nya
   curse/beast. Kini teks outcome mengikuti jenis quest.
5. **Status quest terpotong** — baris "Status: DONE — return to the Trailhead
   Cairn (regi…" terpotong di tepi panel. Kini dibungkus 2 baris.
6. **Minimap staging** — shot cover/return/end semula hanya menandai region
   yang dikunjungi via teleport (end: "Regions visited: 2/9"). Kini staging
   menandai region yang dilewati pendakian sungguhan (cover 1–4, return/end
   1–7).

## Catatan untuk koordinator

- `BUILD-REPORT.md` ini dan `COMPETITION.md` JANGAN masuk repo entri.
- Chrome 158 sempat hilang kena pergantian VM; diinstal ulang dari
  `~/workspace/chrome/google-chrome-stable_current_amd64.deb` (`dpkg -i`).
- Skrip uji/playtest (bukan bagian entri): `/tmp/test-world.mjs`,
  `/tmp/test-combat.mjs`, `/tmp/test-map.mjs`, `/tmp/mtc-shots.mjs`,
  `/tmp/mtc-debug.mjs`, `/tmp/mtc-debug2.mjs`.
- Satu-satunya error konsol saat playtest: 404 favicon (browser meminta
  /favicon.ico; serve.ts menjawab 404). Tidak memengaruhi game; bila mau,
  bisa ditambah favicon data-URI di lain waktu — bukan blocker.
- Perlu diperhatikan saat bundle: `main.ts` + game dihitung authored;
  `vendor/makefun-game.ts`, `LICENSE`, `serve.ts` adalah copy kit verbatim.
