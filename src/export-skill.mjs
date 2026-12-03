import fs from "node:fs";
import path from "node:path";

/**
 * Compile synthesized Concept Dossiers into a token-budget-optimized,
 * provenance-locked Agent Skill (`SKILL.md` + `references/*.md`).
 */
export function exportAgentSkill(workspaceDir, { skillName, description } = {}) {
  const root = path.resolve(workspaceDir);
  const indexPath = path.join(root, "build", "dossiers-index.json");
  if (!fs.existsSync(indexPath)) {
    throw new Error("build/dossiers-index.json not found — run `evidence-distill synthesize` first");
  }
  const index = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const dossiersDir = path.join(root, "build", "dossiers");
  const name = skillName || `${path.basename(root)}-distilled`;
  const outDir = path.join(root, "build", "skill", name);
  const refsDir = path.join(outDir, "references");
  fs.mkdirSync(refsDir, { recursive: true });

  const tocLines = [];
  for (const meta of index.dossiers) {
    const safeName = meta.concept_id.replace(/[^A-Za-z0-9._-]+/gu, "_");
    const dossier = JSON.parse(fs.readFileSync(path.join(dossiersDir, `${safeName}.json`), "utf8"));
    const refFile = `${safeName}.md`;

    const md = [
      `# ${dossier.canonical_name} (\`${dossier.concept_id}\`)`,
      ``,
      `- **Evidence Maturity**: \`${dossier.evidence_maturity}\``,
      `- **Independent Witnesses**: ${dossier.independent_witness_count}`,
      `- **Included Traditions / Schools**: ${dossier.included_traditions.join(", ") || "none"}`,
      `- **Input Set Hash**: \`${dossier.input_set_hash.slice(0, 16)}\``,
      `- **Review Status**: \`${dossier.review_status}\``,
      ``,
      dossier.stable_summary ? `> ${dossier.stable_summary}\n` : "",
      `## Source-Scoped Statements`,
      ...(dossier.complementary_statements.length
        ? dossier.complementary_statements.map(
            (s) =>
              `- **[${s.scope} · ${s.atomic_type}]** ${s.statement}\n  - Quote: "${s.supporting_quote}" (\`${s.evidence_passage_ids.join(", ")}\`)${s.conditions.length ? `\n  - Conditions: ${s.conditions.join("; ")}` : ""}`,
          )
        : ["- None."]),
      ``,
      `## Preserved Conflicts (Do Not Flatten)`,
      ...(dossier.conflicts.length
        ? dossier.conflicts.map(
            (cf) =>
              `- **${cf.conflict_id}** (\`${cf.conflict_type}\`, status=\`${cf.resolution_status}\`): ${cf.description}\n  - **Left [${cf.left.scope ?? "?"}]**: ${cf.left.statement ?? cf.left.item_id} — *"${cf.left.supporting_quote ?? ""}"*\n  - **Right [${cf.right.scope ?? "?"}]**: ${cf.right.statement ?? cf.right.item_id} — *"${cf.right.supporting_quote ?? ""}"*`,
          )
        : ["- None recorded."]),
      ``,
      `## Non-Generalizable Examples`,
      ...(dossier.examples.length
        ? dossier.examples.map((ex) => `- (\`generalizable=false\`) ${ex.statement} [\`${ex.evidence_passage_ids.join(", ")}\`]`)
        : ["- None."]),
      ``,
    ].join("\n");

    fs.writeFileSync(path.join(refsDir, refFile), md, "utf8");
    tocLines.push(
      `| \`${dossier.concept_id}\` | ${dossier.canonical_name} | \`${dossier.evidence_maturity}\` | ${dossier.conflicts.length} | [references/${refFile}](references/${refFile}) |`,
    );
  }

  const skillMd = [
    `---`,
    `name: ${name}`,
    `description: ${description || `Provenance-audited distilled knowledge skill generated from ${path.basename(root)} (corpus_hash=${index.corpus_hash.slice(0, 12)}).`}`,
    `---`,
    ``,
    `# ${name}`,
    ``,
    `> Compiled by [\`evidence-distill\`](https://github.com/bobobo2026/evidence-distill) · \`corpus_hash=${index.corpus_hash}\``,
    ``,
    `## Operating Guardrails`,
    ``,
    `1. Load only the specific concept reference file needed from the table below — keep context lean.`,
    `2. Always preserve the \`school\` / \`tradition\` scope and cite \`evidence_passage_ids\` verbatim.`,
    `3. When a concept is marked \`contested\`, present **both sides** of the conflict — never pick a winner silently.`,
    `4. Never generalize \`generalizable=false\` examples into universal rules.`,
    `5. If a question is not covered in \`references/\`, state explicitly that the distilled corpus cannot verify it.`,
    ``,
    `## Concept Dossiers`,
    ``,
    `| Concept ID | Name | Maturity | Conflicts | Reference |`,
    `|---|---|---|---:|---|`,
    ...tocLines,
    ``,
  ].join("\n");

  fs.writeFileSync(path.join(outDir, "SKILL.md"), skillMd, "utf8");
  return { ok: true, skill_dir: outDir, skill_md: path.join(outDir, "SKILL.md"), concepts_exported: index.dossiers.length };
}
