# evidence-distill

**Should a replica accept writes during a network partition?** The ledger says no. The shopping cart says yes. Keep both answers in an agent-readable Markdown file, each with its source and the conditions where it applies.

[Read the generated result](examples/engineering-rfcs/RESULT.md) · [Inspect the candidate](examples/engineering-rfcs/candidates/partition-handling.json) · [简体中文](README.zh-CN.md)

## Try it on two conflicting RFCs

Use Node.js 22+ and npm. The example ships in the repository. It needs no package install or model key.

```sh
git clone --depth 1 https://github.com/bobobo2026/evidence-distill.git
cd evidence-distill
npm run demo:rfc
```

| Input | What to check in the result |
| --- | --- |
| [A ledger](examples/engineering-rfcs/sources/rfc-cp-first.md#L3) and [a cart](examples/engineering-rfcs/sources/rfc-ap-first.md#L3) | Two independent witnesses. Partition behavior remains `contested`. |
| [A subtitle copy](examples/engineering-rfcs/sources/rfc-cp-copy.srt) | One duplicate. It adds no weight to the ledger's position. |

Open `examples/engineering-rfcs/build/skill/engineering-rfcs-distilled/SKILL.md` for the index. The supplied candidates are hand-authored. The pipeline validates their source anchors and builds references. Extraction and final review are separate steps.

## Why `evidence-distill`?

When summarizing a long corpus, look for five common errors.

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

## A second example

Run `npm run demo:classics` from the same checkout to compare two classical Chinese texts. See [the source list](examples/classical-chinese-texts/sources.json) for attribution and reuse terms.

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

## Related projects

`evidence-distill` was extracted from the real-world classical scholarship knowledge base behind the **Xuanqing Open-Source Ecosystem**:

- **[`xuanqing-mcp`](https://github.com/bobobo2026/xuanqing-mcp)** — Verifiable BaZi & Ziwei MCP Server, Agent Skill & Ink Relation Poster Generator.
- **[`xuanqing-tianji-knowledge`](https://github.com/bobobo2026/xuanqing-tianji-knowledge)** — Classical excerpts and the `Fate-Hallucination-Bench` evaluation set.

## License

[MIT License](LICENSE).
