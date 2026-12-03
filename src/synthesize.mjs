import fs from "node:fs";
import path from "node:path";
import { sha256Json } from "./hash.mjs";
import { validateWorkspaceCandidates } from "./gates.mjs";

/**
 * Incrementally synthesize versioned Concept Dossiers ("Build Once, Project Many Times").
 * Never flattens conflicting traditions into one voice; never counts duplicate_weight=0 sources
 * as independent corroboration; records input_set_hash so identical inputs are idempotent.
 */
export function synthesizeConceptDossiers(workspaceDir) {
  const root = path.resolve(workspaceDir);
  const { report, validatedPackages, corpus, concepts } = validateWorkspaceCandidates(root);
  if (!report.ok) {
    throw new Error(`Validation failed with ${report.violations.length} violation(s):\n${report.violations.join("\n")}`);
  }

  const sourceMap = new Map(corpus.source_versions.map((s) => [s.source_id, s]));
  const conceptMap = new Map(concepts.map((c) => [c.concept_id, c]));
  const allItems = validatedPackages.flatMap((p) => p.items);
  const allConflicts = validatedPackages.flatMap((p) => p.conflicts);
  const itemById = new Map(allItems.map((i) => [i.item_id, i]));

  const dossiersDir = path.join(root, "build", "dossiers");
  fs.mkdirSync(dossiersDir, { recursive: true });

  // Group items by concept_id
  const byConcept = new Map();
  for (const item of allItems) {
    for (const cid of item.concept_ids ?? []) {
      if (!byConcept.has(cid)) byConcept.set(cid, []);
      byConcept.get(cid).push(item);
    }
  }

  const dossiers = [];
  for (const [conceptId, items] of [...byConcept.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const conceptMeta = conceptMap.get(conceptId) ?? {
      concept_id: conceptId,
      canonical_name: conceptId,
      stable_summary: "",
    };

    const itemIds = items.map((i) => i.item_id).sort();
    const itemIdSet = new Set(itemIds);
    const relevantConflicts = allConflicts.filter(
      (cf) => itemIdSet.has(cf.left_item_id) || itemIdSet.has(cf.right_item_id),
    );

    // Distinct independent witnesses (excluding duplicate_weight === 0!)
    const independentSources = new Set();
    const traditions = new Set();
    for (const item of items) {
      const src = sourceMap.get(item.source_id);
      if (src && src.duplicate_weight > 0) independentSources.add(src.source_family_id ?? src.source_id);
      const scope = item.school_id || item.tradition_id;
      if (scope) traditions.add(scope);
    }

    let evidenceMaturity = "single_source";
    if (relevantConflicts.length > 0) {
      evidenceMaturity = "contested";
    } else if (traditions.size >= 2 && independentSources.size >= 2) {
      evidenceMaturity = "cross_tradition_corroborated";
    } else if (independentSources.size >= 2) {
      evidenceMaturity = "same_tradition_corroborated";
    }

    const examples = items.filter((i) => i.atomic_type === "example_observation");
    const nonExamples = items.filter((i) => i.atomic_type !== "example_observation");
    const conflictItemIds = new Set(relevantConflicts.flatMap((c) => [c.left_item_id, c.right_item_id]));
    const consensusOrComplementary = nonExamples.filter((i) => !conflictItemIds.has(i.item_id));

    const inputFingerprint = {
      concept_id: conceptId,
      corpus_hash: corpus.corpus_hash,
      item_ids: itemIds,
      conflict_ids: relevantConflicts.map((c) => c.conflict_id).sort(),
    };
    const inputSetHash = sha256Json(inputFingerprint);

    const dossier = {
      schema_version: "evidence-distill.concept-dossier.v1",
      concept_id: conceptId,
      canonical_name: conceptMeta.canonical_name,
      stable_summary: conceptMeta.stable_summary ?? "",
      input_set_hash: inputSetHash,
      evidence_maturity: evidenceMaturity,
      independent_witness_count: independentSources.size,
      included_traditions: [...traditions].sort(),
      review_status: items.every((i) => i.review_status === "human_reviewed") ? "human_reviewed" : "unreviewed_candidate_projection",
      complementary_statements: consensusOrComplementary.map((i) => ({
        item_id: i.item_id,
        scope: i.school_id || i.tradition_id || "canonical",
        atomic_type: i.atomic_type,
        statement: i.statement,
        conditions: i.conditions ?? [],
        exceptions: i.exceptions ?? [],
        evidence_passage_ids: i.evidence_passage_ids,
        supporting_quote: i.supporting_quote,
      })),
      conflicts: relevantConflicts.map((cf) => ({
        conflict_id: cf.conflict_id,
        conflict_type: cf.conflict_type,
        description: cf.description,
        resolution_status: cf.resolution_status ?? "open",
        left: itemById.get(cf.left_item_id)
          ? {
              item_id: cf.left_item_id,
              scope: itemById.get(cf.left_item_id).school_id || itemById.get(cf.left_item_id).tradition_id,
              statement: itemById.get(cf.left_item_id).statement,
              supporting_quote: itemById.get(cf.left_item_id).supporting_quote,
            }
          : { item_id: cf.left_item_id },
        right: itemById.get(cf.right_item_id)
          ? {
              item_id: cf.right_item_id,
              scope: itemById.get(cf.right_item_id).school_id || itemById.get(cf.right_item_id).tradition_id,
              statement: itemById.get(cf.right_item_id).statement,
              supporting_quote: itemById.get(cf.right_item_id).supporting_quote,
            }
          : { item_id: cf.right_item_id },
      })),
      examples: examples.map((ex) => ({
        item_id: ex.item_id,
        generalizable: false,
        statement: ex.statement,
        evidence_passage_ids: ex.evidence_passage_ids,
      })),
      note: "Derived projection only — never cite a dossier as an independent source; always trace back to anchored evidence_passage_ids.",
    };

    const safeName = conceptId.replace(/[^A-Za-z0-9._-]+/gu, "_");
    fs.writeFileSync(path.join(dossiersDir, `${safeName}.json`), `${JSON.stringify(dossier, null, 2)}\n`, "utf8");
    dossiers.push(dossier);
  }

  const indexOut = {
    schema_version: "evidence-distill.dossiers-index.v1",
    corpus_hash: corpus.corpus_hash,
    dossier_count: dossiers.length,
    dossiers: dossiers.map((d) => ({
      concept_id: d.concept_id,
      canonical_name: d.canonical_name,
      evidence_maturity: d.evidence_maturity,
      independent_witness_count: d.independent_witness_count,
      conflict_count: d.conflicts.length,
      input_set_hash: d.input_set_hash,
    })),
  };
  fs.writeFileSync(path.join(root, "build", "dossiers-index.json"), `${JSON.stringify(indexOut, null, 2)}\n`, "utf8");
  return { index: indexOut, dossiers };
}
