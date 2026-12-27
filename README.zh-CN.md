# evidence-distill

**网络分区时，还能不能接受写入？** 示例里的账本要求拒绝写入，购物车允许先写后合并。把两条意见、各自的适用条件和原文出处一起保存在 Agent 能查阅的 Markdown 里。

[看生成结果](examples/engineering-rfcs/RESULT.md) · [看候选数据](examples/engineering-rfcs/candidates/partition-handling.json) · [English](README.md)

## 跑一次示例

使用 Node.js 22 及以上版本和 npm。示例随仓库提供，不需要安装依赖或配置模型。

```sh
git clone --depth 1 https://github.com/bobobo2026/evidence-distill.git
cd evidence-distill
npm run demo:rfc
```

用三份输入验证一个判断。两份示例 RFC 意见相反，第三份是字幕副本。终端应显示 `primary_sources: 2`、`duplicate_sources: 1`，网络分区专题的状态为 `contested`。打开 `examples/engineering-rfcs/build/skill/engineering-rfcs-distilled/SKILL.md` 查看索引。

示例已提供人工整理的候选条目。程序检查出处和冲突，再生成专题。它不会自动替你读完整本书或审核观点。

## 为什么需要 `evidence-distill`？

`book-to-skill` 和 `cangjie-skill` 证明了把书籍与长资料离线蒸馏为结构化 `SKILL.md` 远胜粗糙 RAG。但在**法律法条、医学指南、投研报告、架构 RFC、历史古籍**等高风险或多流派争议领域，直接总结会产生五个致命问题：

1. **原文失真**：模型反复转述后，没人说得清原书到底有没有这句话；
2. **强行和稀泥**：A 学派与 B 学派观点相反时，模型强行揉成一句“中庸废话”；
3. **同源刷票**：同一堂课的 TXT、SRT 字幕、整理笔记被当成 3 份独立证据；
4. **个案变通则**：书里一个特例被泛化为放之四海而皆准的规则；
5. **语料 Prompt 注入**：PDF/OCR/网页正文中夹带的指令污染抽取流程。

**`evidence-distill`** 提炼自[玄清（Xuanqing MCP）](https://github.com/bobobo2026/xuanqing-mcp)与[道可道（daokedaoai.com）](https://daokedaoai.com/)的生产级知识库蒸馏底座，**零第三方依赖**，用 9 道确定性发布门禁把长语料编译为可追溯、可增量重建的概念专题（Concept Dossier）与按需加载的 Agent Skill。

## 再试中文古籍

在同一仓库根目录运行 `npm run demo:classics`，对照《三命通会》和《滴天髓阐微》的示例。示例授权范围见[来源清单](examples/classical-chinese-texts/sources.json)。

详细文档与 9 道发布门禁请参见 [English README](README.md) 与 [`skills/evidence-distill/references/release-gates.md`](skills/evidence-distill/references/release-gates.md)。
