# C++ 程序设计复习网页（cpp-study-web）

用于系统复习《C++ 程序设计》的互动学习网页项目，采用 **Orca 多 Agent 协作流程** 开发（本地主仓库位于 `D:\Projects\cpp-study-web`，云端同步至私有 GitHub 仓库）。

## 目录说明

- `GEMINI.md`：总指挥（Gemini / Antigravity）的 9 步协作章程
- `AGENTS.md`：后台工程师与终审员（GPT / Codex）的执行规范
- `docs/`：需求清单、架构方案与验收标准（如 `PLAN.md`）
- `materials/`：存放本地 C++ 课件、大纲、重点笔记、习题（默认不上传 GitHub）

## 在 Orca 里的日常 3 步用法

1. **放资料（可选）**：把 C++ 课件、PDF 或重点提纲拖进 `materials/` 文件夹。
2. **提需求 & 拍板**：在 Orca 左侧打开 `cpp-study-web`，开启 **Antigravity（Gemini）** 聊天，直接用大白话描述你的复习网页想法；审阅它整理的 `docs/PLAN.md` 后回复 **「拍板开工」**。
3. **等交付 & 验收**：总指挥会自动分工前端/交互图解并派发 **Codex（GPT）** 完成逻辑与最多 2 轮终审，最后在 Orca 内置浏览器中交付给你验收。
