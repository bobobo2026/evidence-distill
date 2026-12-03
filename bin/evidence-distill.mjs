#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import {
  ingestWorkspace,
  validateWorkspaceCandidates,
  synthesizeConceptDossiers,
  exportAgentSkill,
} from "../src/index.mjs";

function parseFlags(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith("--")) {
      const k = argv[i].slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) flags[k] = true;
      else {
        flags[k] = next;
        i += 1;
      }
    }
  }
  return flags;
}

function initWorkspace(dir) {
  const root = path.resolve(dir);
  fs.mkdirSync(path.join(root, "sources"), { recursive: true });
  fs.mkdirSync(path.join(root, "candidates"), { recursive: true });
  if (!fs.existsSync(path.join(root, "sources.json"))) {
    fs.writeFileSync(
      path.join(root, "sources.json"),
      JSON.stringify(
        {
          schema_version: "evidence-distill.sources.v1",
          sources: [
            {
              source_id: "src.demo.doc1",
              title: "Example Source Document",
              path: "sources/doc1.md",
              version: "1.0.0",
              tradition_id: "perspective.alpha",
              source_family_id: "family.alpha",
              rights_scope: "public_mit",
              license: "MIT",
            },
          ],
        },
        null,
        2,
      ) + "\n",
      "utf8",
    );
  }
  if (!fs.existsSync(path.join(root, "concepts.json"))) {
    fs.writeFileSync(
      path.join(root, "concepts.json"),
      JSON.stringify({ schema_version: "evidence-distill.concepts.v1", concepts: [] }, null, 2) + "\n",
      "utf8",
    );
  }
  console.log(JSON.stringify({ ok: true, initialized: root }, null, 2));
}

function printHelp() {
  console.log(`evidence-distill v0.1.0 — Audit-Grade Book & Long-Corpus Distillation CLI

Usage:
  evidence-distill init         --dir <workspace>
  evidence-distill ingest       --dir <workspace>
  evidence-distill validate     --dir <workspace>
  evidence-distill synthesize   --dir <workspace>
  evidence-distill export-skill --dir <workspace> [--name <skill-name>]
  evidence-distill run-all      --dir <workspace> [--name <skill-name>]
`);
}

function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || cmd === "--help" || cmd === "-h") {
    printHelp();
    return;
  }
  const flags = parseFlags(rest);
  const dir = flags.dir || ".";

  if (cmd === "init") {
    initWorkspace(dir);
    return;
  }
  if (cmd === "ingest") {
    const corpus = ingestWorkspace(dir);
    console.log(JSON.stringify({ ok: true, corpus_hash: corpus.corpus_hash, counts: corpus.counts, prompt_injection_alerts: corpus.prompt_injection_alerts }, null, 2));
    return;
  }
  if (cmd === "validate") {
    const { report } = validateWorkspaceCandidates(dir);
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
    return;
  }
  if (cmd === "synthesize") {
    const { index } = synthesizeConceptDossiers(dir);
    console.log(JSON.stringify({ ok: true, ...index }, null, 2));
    return;
  }
  if (cmd === "export-skill") {
    const res = exportAgentSkill(dir, { skillName: flags.name });
    console.log(JSON.stringify(res, null, 2));
    return;
  }
  if (cmd === "run-all") {
    const corpus = ingestWorkspace(dir);
    const { report } = validateWorkspaceCandidates(dir);
    if (!report.ok) {
      console.error(JSON.stringify(report, null, 2));
      process.exitCode = 1;
      return;
    }
    const { index } = synthesizeConceptDossiers(dir);
    const skill = exportAgentSkill(dir, { skillName: flags.name });
    console.log(
      JSON.stringify(
        {
          ok: true,
          corpus_hash: corpus.corpus_hash,
          counts: corpus.counts,
          dossiers: index.dossiers,
          skill_md: skill.skill_md,
        },
        null,
        2,
      ),
    );
    return;
  }

  console.error(`Unknown command: ${cmd}`);
  printHelp();
  process.exitCode = 2;
}

try {
  main();
} catch (err) {
  console.error(err?.message ?? err);
  process.exitCode = 1;
}
