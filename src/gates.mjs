import fs from "node:fs";
import path from "node:path";
import { normalizeText } from "./hash.mjs";
import { scanForPromptInjection } from "./ingest.mjs";

const HIGH_RISK_LABELS = new Set(["medical", "health", "death", "wealth", "financial", "legal", "marriage", "fertility", "disaster", "safety"]);

/**
 * Enforce all 9 non-negotiable Release Gates on candidate distillation packages:
 *  G1: Exact provenance anchor (every item returns to an actual passage_id & source_version_id)
 *  G2: Verbatim quote verification (supporting quote exists in referenced passage text)
 *  G3: School / tradition scope preserved (no school interpretation copied into canonical definitions)
 *  G4: Case non-generalization (examples MUST set generalizable=false and executable=false)
 *  G5: Conditions, exceptions & uncertainty preserved on rules/claims
 *  G6: Zero-weight duplicate guard (duplicate sources cannot count as independent corroboration)
 *  G7: High-risk domain review gate (medical/legal/financial/safety items require explicit risk_labels)
 *  G8: Rights scope gate (items for public release must come from public-compatible rights_scope)
 *  G9: Prompt-injection & candidate quarantine guard (no injected instructions; unreviewed items stay quarantined)
 */
export function validateWorkspaceCandidates(workspaceDir) {
  const root = path.resolve(workspaceDir);
  const corpusPath = path.join(root, "build", "corpus.json");
  if (!fs.existsSync(corpusPath)) {
    throw new Error("build/corpus.json not found — run `evidence-distill ingest` first");
  }
  const corpus = JSON.parse(fs.readFileSync(corpusPath, "utf8"));
  const conceptsPath = path.join(root, "concepts.json");
  const conceptsDoc = fs.existsSync(conceptsPath) ? JSON.parse(fs.readFileSync(conceptsPath, "utf8")) : { concepts: [] };
  const validConceptIds = new Set((conceptsDoc.concepts ?? []).map((c) => c.concept_id));

  const sourceMap = new Map(corpus.source_versions.map((s) => [s.source_id, s]));
  const passageMap = new Map(corpus.passages.map((p) => [p.passage_id, p]));

  const candDir = path.join(root, "candidates");
  const candFiles = fs.existsSync(candDir)
    ? fs.readdirSync(candDir).filter((f) => f.endsWith(".json")).sort()
    : [];

  const violations = [];
  const warnings = [];
  const validatedPackages = [];

  for (const file of candFiles) {
    const pkg = JSON.parse(fs.readFileSync(path.join(candDir, file), "utf8"));
    const items = pkg.items ?? [];
    const conflicts = pkg.conflicts ?? [];
    const pkgViolations = [];

    for (const item of items) {
      const id = item.item_id ?? `${file}:unknown`;
      const src = sourceMap.get(item.source_id);

      // G1: Provenance anchor check
      if (!src) {
        pkgViolations.push(`[G1:PROVENANCE] ${id}: unknown source_id "${item.source_id}"`);
      }
      const evidenceIds = item.evidence_passage_ids ?? [];
      if (!evidenceIds.length) {
        pkgViolations.push(`[G1:PROVENANCE] ${id}: missing evidence_passage_ids`);
      }
      const resolvedPassages = [];
      for (const pid of evidenceIds) {
        const p = passageMap.get(pid);
        if (!p) {
          pkgViolations.push(`[G1:PROVENANCE] ${id}: passage_id "${pid}" not found in corpus`);
        } else {
          resolvedPassages.push(p);
        }
      }

      // G2: Verbatim quote verification against anchored passage
      if (!item.supporting_quote || !String(item.supporting_quote).trim()) {
        pkgViolations.push(`[G2:QUOTE] ${id}: missing supporting_quote`);
      } else if (resolvedPassages.length) {
        const normQuote = normalizeText(item.supporting_quote).toLowerCase();
        const combined = resolvedPassages.map((p) => normalizeText(p.text).toLowerCase()).join(" ");
        if (!combined.includes(normQuote)) {
          pkgViolations.push(`[G2:QUOTE] ${id}: supporting_quote not found verbatim in anchored passage(s)`);
        }
      }

      // G3: School / tradition isolation
      if (item.atomic_type !== "canonical_definition" && !item.school_id && !item.tradition_id) {
        pkgViolations.push(`[G3:SCOPE] ${id}: interpretation/rule/claim missing school_id or tradition_id`);
      }

      // G4: Case non-generalization
      if (item.atomic_type === "example_observation") {
        if (item.generalizable !== false) {
          pkgViolations.push(`[G4:CASE_GUARD] ${id}: example_observation must set generalizable=false`);
        }
        if (item.executable === true) {
          pkgViolations.push(`[G4:CASE_GUARD] ${id}: example_observation cannot be executable=true`);
        }
      }

      // G5: Conditions & uncertainty on rules/claims
      if (["conditional_rule", "heuristic_claim"].includes(item.atomic_type)) {
        if (!Array.isArray(item.conditions) || !item.conditions.length) {
          pkgViolations.push(`[G5:CONDITIONS] ${id}: ${item.atomic_type} must declare explicit conditions`);
        }
        if (!item.uncertainty) {
          pkgViolations.push(`[G5:CONDITIONS] ${id}: missing uncertainty rating`);
        }
      }

      // G6: Duplicate source zero-weight check
      if (src && src.duplicate_weight === 0 && item.counts_as_independent_witness === true) {
        pkgViolations.push(`[G6:DEDUP] ${id}: duplicate source "${src.source_id}" (duplicate of ${src.duplicate_of}) cannot set counts_as_independent_witness=true`);
      }

      // G7: High-risk label check
      const labels = item.risk_labels ?? [];
      if (labels.some((l) => HIGH_RISK_LABELS.has(l)) && item.included_in_release === true && item.review_status !== "human_reviewed") {
        pkgViolations.push(`[G7:RISK_GATE] ${id}: high-risk item cannot set included_in_release=true without human_reviewed`);
      }

      // G8: Rights scope check
      if (src && item.included_in_release === true && src.rights_scope === "internal_research_only") {
        pkgViolations.push(`[G8:RIGHTS] ${id}: internal_research_only source "${src.source_id}" cannot enter public release`);
      }

      // G9: Quarantine & prompt-injection check
      if (item.review_status === "unreviewed" && item.included_in_release === true) {
        pkgViolations.push(`[G9:QUARANTINE] ${id}: unreviewed candidate cannot set included_in_release=true`);
      }
      const injHits = scanForPromptInjection(`${item.statement ?? ""} ${item.supporting_quote ?? ""}`);
      if (injHits.length) {
        pkgViolations.push(`[G9:INJECTION] ${id}: prompt-injection pattern detected (${injHits.map((h) => h.pattern_id).join(",")})`);
      }

      // Concept alignment advisory
      for (const cid of item.concept_ids ?? []) {
        if (validConceptIds.size > 0 && !validConceptIds.has(cid)) {
          warnings.push(`${id}: proposed uncatalogued concept_id "${cid}"`);
        }
      }
    }

    // Validate conflict preservation entries
    const itemIds = new Set(items.map((i) => i.item_id));
    for (const conf of conflicts) {
      if (!conf.left_item_id || !conf.right_item_id) {
        pkgViolations.push(`[CONFLICT] ${conf.conflict_id}: missing left_item_id or right_item_id`);
      }
      if (!conf.conflict_type) {
        pkgViolations.push(`[CONFLICT] ${conf.conflict_id}: missing conflict_type`);
      }
      if (conf.left_item_id && !itemIds.has(conf.left_item_id)) {
        warnings.push(`${conf.conflict_id}: left_item_id "${conf.left_item_id}" references another package`);
      }
    }

    violations.push(...pkgViolations);
    validatedPackages.push({
      file,
      item_count: items.length,
      conflict_count: conflicts.length,
      passed: pkgViolations.length === 0,
      items,
      conflicts,
    });
  }

  const report = {
    schema_version: "evidence-distill.validation-report.v1",
    ok: violations.length === 0,
    corpus_hash: corpus.corpus_hash,
    packages_checked: candFiles.length,
    total_items: validatedPackages.reduce((a, p) => a + p.item_count, 0),
    total_conflicts: validatedPackages.reduce((a, p) => a + p.conflict_count, 0),
    prompt_injection_alerts_in_sources: corpus.prompt_injection_alerts.length,
    violations,
    warnings,
  };
  fs.writeFileSync(path.join(root, "build", "validation-report.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  return { report, validatedPackages, corpus, concepts: conceptsDoc.concepts ?? [] };
}
