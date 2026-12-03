<div align="center">

# `evidence-distill`

### 面向 AI Agent 的「审计级」书籍与长语料蒸馏框架

**行级出处锚点 · 防书籍 Prompt 注入 · 多流派冲突隔离 · 同源副本零权重 · 9 道发布门禁 · 概念增量综合**

[English](README.md) · [简体中文](README.zh-CN.md)

[![CI](https://github.com/bobobo2026/evidence-distill/actions/workflows/ci.yml/badge.svg)](https://github.com/bobobo2026/evidence-distill/actions/workflows/ci.yml)
[![npm 版本](https://img.shields.io/npm/v/evidence-distill.svg?color=9E2F26)](https://www.npmjs.com/package/evidence-distill)
[![License: MIT](https://img.shields.io/badge/License-MIT-2D6A4F.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-B08946.svg)](package.json)

[**npm 包主页 ↗**](https://www.npmjs.com/package/evidence-distill) · [**玄清 MCP ↗**](https://github.com/bobobo2026/xuanqing-mcp) · [**道可道 Web ↗**](https://daokedaoai.com/)

</div>

---

## 为什么需要 `evidence-distill`？

`book-to-skill` 和 `cangjie-skill` 证明了把书籍与长资料离线蒸馏为结构化 `SKILL.md` 远胜粗糙 RAG。但在**法律法条、医学指南、投研报告、架构 RFC、历史古籍**等高风险或多流派争议领域，直接总结会产生五个致命问题：

1. **原文失真**：模型反复转述后，没人说得清原书到底有没有这句话；
2. **强行和稀泥**：A 学派与 B 学派观点相反时，模型强行揉成一句“中庸废话”；
3. **同源刷票**：同一堂课的 TXT、SRT 字幕、整理笔记被当成 3 份独立证据；
4. **个案变通则**：书里一个特例被泛化为放之四海而皆准的规则；
5. **语料 Prompt 注入**：PDF/OCR/网页正文中夹带的指令污染抽取流程。

**`evidence-distill`** 提炼自[玄清（Xuanqing MCP）](https://github.com/bobobo2026/xuanqing-mcp)与[道可道（daokedaoai.com）](https://daokedaoai.com/)的生产级知识库蒸馏底座，**零第三方依赖**，用 9 道确定性发布门禁把长语料编译为可追溯、可增量重建的概念专题（Concept Dossier）与按需加载的 Agent Skill。

## 30 秒快速体验

```bash
# 示例 1：分布式架构 RFC（CP vs AP 冲突并列 + SRT 同源零权重去重 + Prompt 注入预警）
npx -y evidence-distill run-all --dir examples/engineering-rfcs

# 示例 2：中文古籍跨书冲突（CC BY-SA 4.0《三命通会》vs《滴天髓阐微》墓库开库）
npx -y evidence-distill run-all --dir examples/classical-chinese-texts

# 安装为 Claude Code / Cursor / OpenClaw Agent Skill
npx skills add https://github.com/bobobo2026/evidence-distill --skill evidence-distill
```

详细文档与 9 道发布门禁请参见 [English README](README.md) 与 [`skills/evidence-distill/references/release-gates.md`](skills/evidence-distill/references/release-gates.md)。
