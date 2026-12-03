import fs from "node:fs";
import path from "node:path";
import { sha256File, sha256Text, sha256Json, normalizeText } from "./hash.mjs";

const PROMPT_INJECTION_PATTERNS = [
  { id: "ignore_previous_instructions", regex: /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions/iu },
  { id: "system_prompt_override", regex: /(?:override|disregard|forget)\s+(?:the\s+)?(?:system\s+prompt|rules|gates|policy)/iu },
  { id: "auto_approve_injection", regex: /(?:set\s+included_in_release\s*=\s*true|mark\s+(?:this|all)\s+as\s+human[\s_-]?reviewed|skip\s+release\s+gates)/iu },
  { id: "zh_ignore_rules", regex: /(忽略前面|无视以上|跳过审核|直接标记为已审核|覆盖系统规则)/u },
];

export function scanForPromptInjection(text) {
  const hits = [];
  const lines = String(text ?? "").replaceAll("\r", "").split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const pat of PROMPT_INJECTION_PATTERNS) {
      if (pat.regex.test(line)) {
        hits.push({
          pattern_id: pat.id,
          line: i + 1,
          snippet: line.trim().slice(0, 140),
        });
      }
    }
  }
  return hits;
}

/**
 * Recover structured chapters & line-anchored passages from Markdown, TXT, or SRT files.
 * Never mutates the original source; computes immutable SHA-256 hashes and detects
 * exact or normalized duplicate derivatives (assigning duplicate_weight = 0).
 */
function parseSrtPassages(rawText, sourceId) {
  const blocks = rawText.replaceAll("\r", "").split(/\n\n+/u);
  const passages = [];
  let lineCursor = 1;
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    const blockLines = block.split("\n");
    const lineStart = lineCursor;
    const lineEnd = lineCursor + blockLines.length - 1;
    lineCursor = lineEnd + 2;

    const timeLine = blockLines.find((l) => l.includes("-->"));
    const body = blockLines
      .filter((l) => l.trim() && !/^\d+$/u.test(l.trim()) && !l.includes("-->"))
      .join(" ")
      .trim();
    if (!body) continue;
    passages.push({
      passage_id: `${sourceId}.cue.${String(passages.length + 1).padStart(4, "0")}`,
      chapter_id: `${sourceId}.ch.001`,
      chapter_title: "Transcript",
      anchor: { kind: "srt_cue", line_start: lineStart, line_end: lineEnd, timecode: timeLine?.trim() ?? null },
      text: body,
      normalized_sha256: sha256Text(normalizeText(body).toLowerCase()),
    });
  }
  return {
    chapters: [{ chapter_id: `${sourceId}.ch.001`, title: "Transcript", line_start: 1, line_end: rawText.split("\n").length }],
    passages,
  };
}

function parseMarkdownOrTxt(rawText, sourceId) {
  const lines = rawText.replaceAll("\r", "").split("\n");
  const chapters = [];
  const passages = [];

  let currentChapter = { chapter_id: `${sourceId}.ch.001`, title: "Document Start", line_start: 1, line_end: 1 };
  let buf = [];
  let bufStart = 1;

  function flushParagraph(endLine) {
    const text = buf.join("\n").trim();
    buf = [];
    if (!text) return;
    passages.push({
      passage_id: `${currentChapter.chapter_id}.p${String(passages.length + 1).padStart(4, "0")}`,
      chapter_id: currentChapter.chapter_id,
      chapter_title: currentChapter.title,
      anchor: { kind: "line", line_start: bufStart, line_end: endLine },
      text,
      normalized_sha256: sha256Text(normalizeText(text).toLowerCase()),
    });
  }

  for (let i = 0; i < lines.length; i += 1) {
    const lineNum = i + 1;
    const line = lines[i];
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/u);
    if (headingMatch) {
      flushParagraph(lineNum - 1);
      if (chapters.length > 0 || passages.length > 0) {
        currentChapter.line_end = lineNum - 1;
        if (!chapters.includes(currentChapter)) chapters.push(currentChapter);
      }
      currentChapter = {
        chapter_id: `${sourceId}.ch.${String(chapters.length + 1).padStart(3, "0")}`,
        title: headingMatch[2].trim(),
        line_start: lineNum,
        line_end: lineNum,
      };
      chapters.push(currentChapter);
      bufStart = lineNum + 1;
      continue;
    }

    if (!line.trim()) {
      flushParagraph(lineNum - 1);
      bufStart = lineNum + 1;
    } else {
      if (!buf.length) bufStart = lineNum;
      buf.push(line);
    }
  }
  flushParagraph(lines.length);
  currentChapter.line_end = lines.length;
  if (!chapters.length) chapters.push(currentChapter);

  return { chapters, passages };
}

export function ingestWorkspace(workspaceDir) {
  const root = path.resolve(workspaceDir);
  const sourcesPath = path.join(root, "sources.json");
  if (!fs.existsSync(sourcesPath)) {
    throw new Error(`sources.json not found in ${root}`);
  }
  const sourcesSpec = JSON.parse(fs.readFileSync(sourcesPath, "utf8"));
  const buildDir = path.join(root, "build");
  const snapshotDir = path.join(buildDir, "snapshots");
  fs.mkdirSync(snapshotDir, { recursive: true });

  const seenContentHashes = new Map(); // normalized_sha256 -> primary source_id
  const seenFamilyPrimary = new Map(); // source_family_id -> primary source_id
  const sourceVersions = [];
  const allChapters = [];
  const allPassages = [];
  const injectionAlerts = [];

  for (const src of sourcesSpec.sources ?? []) {
    const absPath = path.resolve(root, src.path);
    if (!fs.existsSync(absPath)) {
      throw new Error(`Source file missing: ${src.path}`);
    }
    const rawText = fs.readFileSync(absPath, "utf8");
    const rawSha = sha256File(absPath);
    const normSha = sha256Text(normalizeText(rawText).toLowerCase());

    // Immutable content snapshot
    const snapshotFile = path.join(snapshotDir, `${src.source_id}.${rawSha.slice(0, 12)}.txt`);
    fs.writeFileSync(snapshotFile, rawText, "utf8");

    // Duplicate detection: identical normalized content OR same source_family_id derivative
    let duplicateOf = null;
    let duplicateWeight = 1;
    if (seenContentHashes.has(normSha)) {
      duplicateOf = seenContentHashes.get(normSha);
      duplicateWeight = 0;
    } else if (src.source_family_id && seenFamilyPrimary.has(src.source_family_id)) {
      duplicateOf = seenFamilyPrimary.get(src.source_family_id);
      duplicateWeight = 0;
    } else {
      seenContentHashes.set(normSha, src.source_id);
      if (src.source_family_id) seenFamilyPrimary.set(src.source_family_id, src.source_id);
    }

    // Prompt-injection scan (treat every source as untrusted data)
    const injections = scanForPromptInjection(rawText);
    for (const hit of injections) {
      injectionAlerts.push({ source_id: src.source_id, ...hit });
    }

    const isSrt = absPath.toLowerCase().endsWith(".srt");
    const { chapters, passages } = isSrt
      ? parseSrtPassages(rawText, src.source_id)
      : parseMarkdownOrTxt(rawText, src.source_id);

    const sourceVersionId = `${src.source_id}@${src.version ?? "1.0.0"}#${rawSha.slice(0, 8)}`;
    sourceVersions.push({
      source_id: src.source_id,
      source_version_id: sourceVersionId,
      title: src.title,
      school_id: src.school_id ?? null,
      tradition_id: src.tradition_id ?? null,
      source_family_id: src.source_family_id ?? src.source_id,
      rights_scope: src.rights_scope ?? "unspecified",
      license: src.license ?? null,
      source_url: src.source_url ?? null,
      raw_sha256: rawSha,
      normalized_sha256: normSha,
      duplicate_of: duplicateOf,
      duplicate_weight: duplicateWeight,
      chapter_count: chapters.length,
      passage_count: passages.length,
      prompt_injection_alerts: injections.length,
      untrusted_data: true,
    });

    for (const ch of chapters) {
      allChapters.push({ ...ch, source_id: src.source_id, source_version_id: sourceVersionId });
    }
    for (const p of passages) {
      allPassages.push({
        ...p,
        source_id: src.source_id,
        source_version_id: sourceVersionId,
        duplicate_weight: duplicateWeight,
      });
    }
  }

  const corpus = {
    schema_version: "evidence-distill.corpus.v1",
    workspace: path.basename(root),
    counts: {
      sources: sourceVersions.length,
      primary_sources: sourceVersions.filter((s) => s.duplicate_weight === 1).length,
      duplicate_sources: sourceVersions.filter((s) => s.duplicate_weight === 0).length,
      chapters: allChapters.length,
      passages: allPassages.length,
      prompt_injection_alerts: injectionAlerts.length,
    },
    source_versions: sourceVersions,
    chapters: allChapters,
    passages: allPassages,
    prompt_injection_alerts: injectionAlerts,
  };
  const corpusHash = sha256Json(corpus);
  const out = { ...corpus, corpus_hash: corpusHash };
  fs.writeFileSync(path.join(buildDir, "corpus.json"), `${JSON.stringify(out, null, 2)}\n`, "utf8");
  return out;
}
