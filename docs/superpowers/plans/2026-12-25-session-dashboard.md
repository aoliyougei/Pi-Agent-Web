# Session Dashboard B Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 通过现有右上角入口展示单会话用量、容量与可复制详情。

**Architecture:** AppShell 保留开关、定位、统计来源。SessionInfoPanel 仅负责展示和局部交互，按会话 ID 重置状态。

**Tech Stack:** React、TypeScript、CSS、Node test、Chromium。

**Spec:** [会话信息仪表板 B](../specs/2026-12-25-session-dashboard-design.md)

## Global Constraints

- 无额外请求、轮询、历史加载、RPC 变更或图表依赖。保留主题、简中、繁中、英文。
- 桌面最多占可用聊天高度 45%，手机 60%；面板内滚动。
- Docker 内验证，禁止提交、推送、部署，除非另行授权。

## Review Focus

- 实时上下文未知或刚压缩时不沿用旧值。
- 零费用和缺失费用不混淆；空分母不产生 NaN。
- 切换会话不保留旧路径、复制反馈或展开状态。
- 极长 cwd 和小屏不遮住聊天输入框。
- 展开面板不加载完整会话或建立新事件流。

### Task 1: 统计展示

**Files:** `components/SessionInfoPanel.tsx`、`components/SessionInfoPanel.test.mjs`、`lib/i18n/messages/{en,zh-CN,zh-TW}.ts`。

**Interface:** `SessionInfoPanel({stats, contextUsage, session})` 消费 `SessionStatsInfo | null`、`ContextUsage | null`、`SessionInfo | null`，沿用现有国际化上下文。

- [ ] 先写渲染测试：`assert.match(html, /90\.0%/)` 对应输入 120k、读取 1170k、写入 10k、输出 100k；`assert.match(html, /\$0\.0000/)`；缺失费用、零分母为 —。实时用量 130400/200000 剩余 69600，超限为 0，未知不退回旧值。覆盖 60/80/90% 提示边界。
- [ ] Docker 执行 `node --test components/SessionInfoPanel.test.mjs`，确认缺少面板而失败。
- [ ] 实现五卡、实时优先的上下文条、累计四分段、命中率与独立消息总数、可访问精确值、原生折叠详情和三语文案。复用现有复制行为，无文件时不复制占位符。
- [ ] 重跑上述测试，预期全部通过。

### Task 2: 接入与浏览器验收

**Files:** `components/AppShell.tsx`、`app/globals.css`、`scripts/session-dashboard-browser-check.mjs`、`docs/README.md`。

**Interface:** Task 1 组件接收原 `sessionStats`、`contextUsage`、`selectedSession`，保留 `activeTopPanel === "session"`。

- [ ] 先写 Chromium 检查，模拟短会话、超长路径、切换会话、压缩后用量变化。用 `node scripts/session-dashboard-browser-check.mjs` 对 Docker 内开发服务运行，确认旧界面没有新卡片。
- [ ] 替换原内联面板，移除重复逻辑；宽屏五卡双栏、手机两卡一行及单栏分析，按实际可用高度限高。更新文档索引指向已确认的设计。
- [ ] 重跑 Chromium，核验深浅色、三语、键盘和触屏展开、原值复制、会话隔离、限高与聊天可用；对比请求，断言无额外历史、统计和 SSE 请求。保存桌面和手机预览。
- [ ] Docker 运行 `npm test`、`node_modules/.bin/tsc --noEmit` 和 `node_modules/.bin/eslint`（仅变更源码及测试），检查结果并报告未覆盖项。
