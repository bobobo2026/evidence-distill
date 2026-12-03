<div align="center">

# `evidence-distill`

### Audit-Grade Book &amp; Long-Corpus Distillation Framework for AI Agents

**Provenance Anchors · Prompt-Injection Firewall · Multi-School Conflict Isolation · Zero-Weight Dedup · 9 Release Gates · Incremental Concept Dossiers**

[English](README.md) · [简体中文](README.zh-CN.md)

[![CI](https://github.com/bobobo2026/evidence-distill/actions/workflows/ci.yml/badge.svg)](https://github.com/bobobo2026/evidence-distill/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/evidence-distill.svg?color=9E2F26)](https://www.npmjs.com/package/evidence-distill)
[![License: MIT](https://img.shields.io/badge/License-MIT-2D6A4F.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-B08946.svg)](package.json)
[![Node >= 22](https://img.shields.io/badge/Node-%3E%3D22-1B1917.svg)](package.json)

[**npm Package ↗**](https://www.npmjs.com/package/evidence-distill) · [**Xuanqing MCP ↗**](https://github.com/bobobo2026/xuanqing-mcp) · [**DaoKeDao Web ↗**](https://daokedaoai.com/)

</div>

---

## Why `evidence-distill`?

Book-to-Skill compilers (`book-to-skill`, `cangjie-skill`) proved that compiling books and transcripts into structured `SKILL.md` knowledge packs beats stuffing millions of raw tokens into naive RAG.

**But when you move from casual tutorials to high-stakes or contested domains** — legal codes, clinical guidelines, financial research, distributed-systems RFCs, or classical scholarship — plain summarization breaks in 5 predictable ways:

1. **Silent Quote Fabrication**: Summaries paraphrase aggressively until nobody can tell what the original book actually said.
2. **Flattening Conflicting Schools**: When Source A and Source B disagree, LLMs average them into one misleading consensus.
3. **Fake Corroboration via Duplicates**: A lecture transcript (`.txt`), its subtitle file (`.srt`), and a blog recap get counted as 3 independent witnesses.
4. **Case Over-Generalization**: One illustrative anecdote gets promoted into a universal rule.
5. **Document Prompt Injection**: Malicious or noisy instructions inside OCR/PDF/web corpora hijack extraction prompts.

**`evidence-distill`** (extracted and generalized from production provenance pipelines powering [Xuanqing MCP](https://github.com/bobobo2026/xuanqing-mcp) and [DaoKeDao](https://daokedaoai.com/)) solves all five with **zero runtime dependencies**:

| Capability | Naive RAG | Standard Book-to-Skill | **`evidence-distill`** |
|---|---|---|---|
| Exact line / SRT timecode provenance | Partial chunks | Summary-level | **Immutable SHA-256 snapshot + line/cue anchor** |
| Verbatim quote verification | None | None | **Deterministic substring check against snapshot (Gate G2)** |
| Conflicting schools / perspectives | Often flattened | Often flattened | **Isolated by `school_id`/`tradition_id`, conflicts preserved side by side** |
| Same-source derivatives (`.txt` + `.srt`) | Counted twice | Counted twice | **Zero-weight duplicate detection (`duplicate_weight = 0`)** |
| Case vs Rule separation | Mixed | Mixed | **Hard `generalizable: false` & `executable: false` guard (Gate G4)** |
| Prompt-Injection Firewall | None | None | **Automated untrusted-source & candidate scanner (Gate G9)** |
| Incremental cross-book updates | Re-index everything | Re-compile skill | **"Build Once, Project Many Times" Concept Dossiers (`input_set_hash`)** |
| Ready-to-install `SKILL.md` output | No | Yes | **Yes (`export-skill` compiles provenance-locked `SKILL.md` + `references/`)** |

---

## Architecture: Two-Layer Auditable Pipeline

```text
Immutable Sources (MD / TXT / SRT + SHA-256 Snapshot)
   │  └─ Prompt-Injection Scan + Zero-Weight Dedup (duplicate_weight = 0)
   ▼
Line-Anchored Passages (build/corpus.json)
   │
   ▼
Quarantined Candidate Extraction (candidates/*.json)
   │  └─ Enforced by 9 Deterministic Release Gates (G1..G9)
   ▼
Versioned Concept Dossiers (build/dossiers/*.json, idempotent input_set_hash)
   │  └─ Separates: complementary statements · conflicts · non-generalizable examples
   ▼
Token-Budgeted Agent Skill (build/skill/<name>/SKILL.md + references/*.md)
```

---

## 30-Second Quickstart (Zero Dependencies, Node >= 22)

### Run the 2 Built-In End-to-End Showcases

```bash
# Showcase 1: Engineering RFCs (CP vs AP partition conflict + SRT dedup + prompt-injection alert)
npx -y evidence-distill run-all --dir examples/engineering-rfcs

# Showcase 2: Classical Chinese Scholarship (CC BY-SA 4.0 Sanming Tonghui vs Ditian Sui conflict)
npx -y evidence-distill run-all --dir examples/classical-chinese-texts
```

### Scaffold Your Own Auditable Knowledge Base

```bash
npx -y evidence-distill init         --dir ./my-kb
npx -y evidence-distill ingest       --dir ./my-kb
npx -y evidence-distill validate     --dir ./my-kb
npx -y evidence-distill synthesize   --dir ./my-kb
npx -y evidence-distill export-skill --dir ./my-kb --name my-domain-skill
```

### Install as an Agent Skill (Claude Code / Cursor / OpenClaw)

```bash
npx skills add https://github.com/bobobo2026/evidence-distill --skill evidence-distill
```

---

## The 9 Release Gates

Every candidate package passes through deterministic verification in [`src/gates.mjs`](src/gates.mjs) (documented in [`skills/evidence-distill/references/release-gates.md`](skills/evidence-distill/references/release-gates.md)):

- **G1 Provenance Anchor** · **G2 Verbatim Quote Match** · **G3 School/Tradition Isolation**
- **G4 Case Non-Generalization** · **G5 Explicit Conditions & Uncertainty** · **G6 Zero-Weight Dedup**
- **G7 High-Risk Domain Human Review** · **G8 Rights Scope Gate** · **G9 Quarantine & Prompt-Injection Firewall**

---

## Battle-Tested In Production

`evidence-distill` was extracted from the real-world classical scholarship knowledge base behind the **Xuanqing Open-Source Ecosystem**:

- **[`xuanqing-mcp`](https://github.com/bobobo2026/xuanqing-mcp)** — Verifiable BaZi & Ziwei MCP Server, Agent Skill & Ink Relation Poster Generator.
- **[`xuanqing-tianji-knowledge`](https://github.com/bobobo2026/xuanqing-tianji-knowledge)** — 278 CC BY-SA 4.0 classical excerpts + 60-case `Fate-Hallucination-Bench` v1.0.

## License

[MIT License](LICENSE).
