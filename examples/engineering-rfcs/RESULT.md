# Should a partitioned replica accept writes?

[Ledger sample, line 3](sources/rfc-cp-first.md#L3) · [Cart sample, line 3](sources/rfc-ap-first.md#L3) · [Duplicate subtitles](sources/rfc-cp-copy.srt) · [Candidate](candidates/partition-handling.json)

This is the generated reference from `npm run demo:rfc` on the bundled **fictional** RFCs. The input includes a hand-authored candidate. The build validates it against the source snapshots, then projects the reference below. No model is called. Look for one open conflict and two independent witnesses. The subtitle copy adds no third vote.

---

# Network Partition Handling (CP vs AP) (`dist.partition-behavior`)

- **Evidence Maturity**: `contested`
- **Independent Witnesses**: 2
- **Included Traditions / Schools**: school.eventual-convergence, school.strict-serializability
- **Input Set Hash**: `f6de9a3b49d751af`
- **Review Status**: `unreviewed_candidate_projection`

> System behavior when a network partition prevents synchronous quorum agreement across replicas.

## Source-Scoped Statements
- None.

## Preserved Conflicts (Do Not Flatten)
- **conflict.partition.cp-vs-ap** (`applicability_condition`, status=`open`): Strict-serializability (CP) rejects minority writes during partitions, whereas eventual-convergence (AP) continues accepting writes and reconciles later.
  - **Left [school.strict-serializability]**: Under strict-serializability design for financial ledgers, minority-side nodes must reject writes during partitions. — *"nodes outside the majority quorum must refuse writes to prevent double-spend anomalies"*
  - **Right [school.eventual-convergence]**: Under eventual-convergence design for edge shopping carts, replicas keep accepting writes and merge via CRDTs after healing. — *"edge replicas should continue accepting local cart updates and reconcile via CRDT merge"*

## Non-Generalizable Examples
- (`generalizable=false`) A 2025 staging chaos drill produced 14 duplicate settlement entries during a split-brain test. [`rfc.cp-first.ch.001.p0002`]
