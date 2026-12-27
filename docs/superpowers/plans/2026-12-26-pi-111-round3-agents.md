# Pi 1.11.0 Round 3 Web J06 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在设置中恢复子代理入口，用户可查看和切换内置功能并手动重载。

**Architecture:** 共用桌面与移动导航，按 cwd 挂载现有 `AgentsConfig`，沿用全局开关及会话刷新回调。测试区分模拟 HTTP 与真实 RPC。

**Tech Stack:** TypeScript、React、Node 22、node:test、Chromium/Playwright。

**Spec:** [已选方案与边界](../specs/2026-12-26-pi-111-round3-agents-design.md)

## Global Constraints

Native + TDD；仅 `compat/pi-1.11.0` 独立工作树。Docker 中执行，隔离临时数据。保留 HTTP/SSE v1、原能力及版本校验；不改 RPC、SDK、历史数据、前两轮候选，不构建新候选、提交、发布或部署。

## Review Focus

1. 无 cwd 时不能恢复空白页。
2. 切换目录不能沿用原项目草稿。
3. 移动选择器和桌面标签行为一致。
4. 历史 true 打开不回写；保存失败不能显示成功。
5. 不自动 reload；无会话不允许重载。

### Task 1: 设置面板与浏览器验证

**Files:** `components/SettingsPanel.tsx`、`lib/settings-navigation.ts`、各自同名 `.test.mjs`、`scripts/pi111-web-browser-check.mjs`、`docs/README.md`。

**Interfaces:** `getLastSettingsSection(cwd, storage)`；`AgentsConfig` 传 `embedded`、`key={cwd}`、`cwd`、`sessionId`、`onClose`、`onReloaded={onSessionReloaded}`。

- [ ] 替换排除断言，验证项目必需、按 cwd 挂载与失去项目回退；保存 agents 后 `assert.equal(getLastSettingsSection('/project', storage), 'agents')`、`assert.equal(getLastSettingsSection(null, storage), 'general')`。
- [ ] Docker 执行 `node --experimental-strip-types --test components/SettingsPanel.test.mjs lib/settings-navigation.test.mjs`，确认缺少入口及导航恢复失败。
- [ ] 在技能与插件间注册 `common.agents` 并接入 `sectionHost`，补 cwd 回退，移除 `getLastSettingsSection` 的 agents 排除。重跑专项并包含 `components/AgentsConfig.test.mjs`、`components/SettingsUi.test.mjs`。
- [ ] 扩展浏览器夹具：桌面点击、移动选择 agents；检查 `aria-checked`、打开无 PUT、保存失败保留原值、切换成功后仅点击 Reload session 才发一次 reload，无会话不展示。使用隔离 Web dev 服务运行 `node scripts/pi111-web-browser-check.mjs`。
- [ ] Docker 执行 `npm test`、`node_modules/.bin/tsc --noEmit`、`node_modules/.bin/eslint` 指定上述改动代码和测试；记录结果，更新文档入口及全局范围与费用提醒，检查 `git diff --check`。真实 J06 留待第三轮固定候选重验。

## Native 执行台账

Pre-flight: no shared interfaces。Task 1: complete，基线 `df4ed3a` 加前两轮工作树内容。

- Ruling: 使用本台账记录，Docker 内运行测试，不在 Pi 本机执行任务脚本；不委派或提交。无独立审查，保留工作树供复核。
- Ruling: 最新交付请求另含 Web 固定 digest，单端检查后单独构建本地 R3 候选，并用该生产镜像而非 dev 复跑 Chromium。绝不覆盖旧镜像；若候选变化需重验。双方核对后再启动真实联合验收。
- [x] 基线 626/626，专项 RED 12 通过、2 失败，R2 浏览器缺标签。
- [x] 恢复导航及按 cwd 挂载，补全三语范围与费用提醒；设置专项 46/46、Web 626/626、Contract 8/8、中继 3/3、类型检查及 30 文件 lint 通过。
- [x] 生产构建、固定镜像核验、浏览器重载同步修正及三次复跑，见[交付报告](../../verification/pi111-round3/README.md)。自审核对无项目回退、cwd key、显式重载、移动选择器及 PUT 失败；未委派独立审查。
- [x] 2026-12-27 双方核对后完成[第三轮 J01–J12 与 J10-A–J](../../verification/pi111-round3/joint.md)。J06 两组真实界面与持久化通过；J10-B 的 RPC 重放和结算通过，Web 在途显示失败。已归档、清理隔离环境，未改冻结候选。
