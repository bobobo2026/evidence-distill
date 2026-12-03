# The 9 Non-Negotiable Release Gates

`evidence-distill validate` rejects publication whenever ANY gate fails:

1. **G1 — Provenance Anchor**: Every item must link to a real `source_id` and existing `evidence_passage_ids` in `build/corpus.json`.
2. **G2 — Verbatim Quote Match**: `supporting_quote` must appear verbatim (normalized whitespace) inside its anchored passage(s).
3. **G3 — School / Tradition Isolation**: Non-canonical interpretations, rules, and claims must declare `school_id` or `tradition_id`.
4. **G4 — Case Non-Generalization**: `example_observation` must set `generalizable: false` and `executable: false`.
5. **G5 — Conditions & Uncertainty**: Every `conditional_rule` and `heuristic_claim` must declare explicit `conditions` and `uncertainty`.
6. **G6 — Zero-Weight Duplicate Guard**: Derivative sources (`duplicate_weight: 0`) cannot set `counts_as_independent_witness: true`.
7. **G7 — High-Risk Domain Gate**: Items tagged `medical`, `health`, `death`, `wealth`, `financial`, `legal`, `marriage`, `fertility`, `disaster`, or `safety` cannot set `included_in_release: true` without `review_status: "human_reviewed"`.
8. **G8 — Rights Scope Gate**: Sources marked `internal_research_only` can never enter public release (`included_in_release: true`).
9. **G9 — Quarantine & Prompt-Injection Firewall**: Unreviewed candidates cannot set `included_in_release: true`; prompt-injection patterns in statements or quotes fail validation immediately.
