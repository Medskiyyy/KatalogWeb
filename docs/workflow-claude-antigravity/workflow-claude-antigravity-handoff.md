---
name: workflow-claude-antigravity-handoff
description: cara Claude Code & Antigravity kerja bareng - Claude orchestrator, default nyuruh Antigravity langsung via MCP antigravity (delegate/follow_up); HANDOFF-ASET.md cuma kalau diminta manual
metadata:
  type: feedback
  updated: 2026-11-28
---

Pola kerja bareng: Claude Code sebagai **orchestrator** (revisi kode, keputusan desain, verifikasi, commit); Antigravity sebagai **kacung** (generate aset visual via `image-generator` subagent, riset/audit repo besar, refactor paralel, browser/second-opinion).

**Mode otomatis (aktif sejak 2026-11-28):**
Claude Code langsung nyuruh Antigravity lewat MCP `antigravity` (`@pymodel/antigravity-mcp` → `agy` CLI di `~/.local/bin/agy`), tanpa Ahmad perlu oper manual lewat file `HANDOFF-ASET.md`:
- Pakai `delegate(write: true, ...)` untuk bikin aset (instruksikan `invoke_subagent` `TypeName="image-generator"` + pipeline magenta `#FF00FF` → PIL despill/composite) atau kerjaan edit file terisolasi.
- Pakai `follow_up(session_id=..., write: true)` untuk revisi langsung kalau hasilnya jelek/cacat (menggantikan ping-pong `## REVISI` manual).
- Aturan `HANDOFF-ASET.md` lama tetap berlaku kalau sengaja diminta handoff manual lewat file.

**Why:** Ahmad mau Claude Code (orchestrator) dan Antigravity (eksekutor/aset visual) jalan seamless tanpa perantara manual Ahmad buat ngoper handoff.
Ahmad (2026-11-21): kalau hasil Antigravity jelek, Claude boleh roasting terang-terangan dan minta revisi konkret (sebut masalah + minta apa, timpa path yang sama). Pola aman: aset pas-pasan bisa dipasang sementara dalam mode yang nutup kekurangannya sambil nunggu revisi.

Ahmad (2026-11-22): brief ke Antigravity harus RESEP, Claude yang mutusin desainnya, Antigravity jangan disuruh mikir. Tiap aset wajib ada: prompt image-gen siap tempel (Inggris) + gaya global & negative, koordinat bbox di kanvas acuan, warna hex, jenis/jumlah objek, pipeline (generate terisolasi di latar magenta #FF00FF -> key + despill -> tempel pakai PIL di bbox), dan cara cek/preview.

Kuota image-gen Antigravity (2026-11-28): jendela bergulir per beberapa jam, bukan mingguan. Abis 2 gambar tes langsung 429 "reset after 1h36m". Jangan bakar kuota buat tes; kalau mau batch gede, langsung jalanin job aslinya. Jalanin AG lewat MCP `delegate` (dari subagent background kalau lama); `agy -p --dangerously-skip-permissions` di-detach ditolak classifier.

Ahmad (2026-11-28): prompt Antigravity harus hemat kuota image-gen. Subagent `image-generator` diam-diam bikin 3 varian (v1/v2/v3) per panggilan + retry 3x, RC1 Rumah Bolon doang makan 9 gambar dan akun langsung 429. Resep hemat yang terbukti (2 gambar = 2 panggilan): suruh AG CUMA generate gambar mentah ("panggil generate_image TEPAT SEKALI, satu gambar, tanpa varian v2/v3", retry maks 1x cuma kalau objek salah total, 429 = berhenti), simpan mentah ke `_raw-*/`, lalu Claude sendiri yang key magenta/despill/crop/sambung/potong pakai PIL (latar AG sering pink kusam / ada pendar, pakai key jarak-warna + flood fill dari tepi). Pakai ulang bagian aset lama yang udah bagus, jangan generate ulang utuh (bunga: cuma tengahnya ditambal 1 gambar groundcover; tandok: 1 gambar tertutup lalu dipotong jadi badan + tutup).

**How to apply:** Gunakan skill `antigravity-aset`, `antigravity-mcp`, dan `antigravity-mcp-routing` di `~/.claude/skills/`. Sebelum aset/kode hasil Antigravity dipasang atau di-commit, Claude wajib verifikasi file beneran ada, format/dimensi bener, dan cek diff/tes. Terkait [[katalogweb-shopee-project]], [[agent-setup]].

Model AG (2026-12-09): rantai default tool MCP `delegate` (gemini-flash/pro@latest) udah nggak ada di agy, jadi error version-skew. Pass `model: "Gemini 4 Neon (Medium)"` manual (dipakai buat image-gen hordeng Ballroom, 1 generate, sukses).
Kuota image-gen AG terpisah dari kuota model di `/quota` (2026-12-09): akun mamaratnaningsih247 Gemini 65% tapi `generate_image` tetap 429. Model yang tersedia beda per akun: akun ahmaddsonggojati cuma punya `gemini-4-hydrogen-*` (pass `model: "gemini-4-hydrogen-medium"`), jadi cek `agy_status` setelah ganti akun.
