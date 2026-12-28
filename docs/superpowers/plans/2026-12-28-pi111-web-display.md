# Pi 1.11.0 Web 展示增强 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在现有 Web 完成八项只读展示与导航增强，不改变模型、会话或工具的执行行为。

**Architecture:** 复用模型目录、单条消息、工具结果、压缩事件和文件查看器。短时反馈与可回看的压缩结果分开；历史只用实际记录。文件行号是一次定位请求，不属于文件路径或持久视图状态。

**Tech Stack:** Next.js、React、TypeScript、Node 22、node:test、jiti、Chromium/Playwright、Docker。

**Spec:** [已确认的第一阶段设计](../specs/2026-12-28-pi111-web-display-design.md)；[第二阶段提案](../../pi111-rpc-display-request.md)不是依赖。

## 执行状态

八项已本地实现。下方保留原始验收清单，勾选状态、失败归因和未覆盖项见[执行与验证记录](2026-12-28-display-progress.md)。

## Global Constraints

- Web `v0.2.10` (`60a848c`) + RPC `v0.5.0`。不改 RPC、HTTP/SSE、Contract、鉴权、准入、发送顺序或累计口径。不增加依赖、自动调用、轮询、配置写入和历史加载。
- 新文案同步 `lib/i18n/messages/en.ts`、`lib/i18n/messages/zh-CN.ts`、`lib/i18n/messages/zh-TW.ts`。只在需要时补 `app/globals.css` 的局部样式。键盘、触屏、窄屏和深浅主题均可用。
- Native + TDD。执行时隔离开发工作树，保留主目录的设计、索引和未跟踪文件；仅向 Docker 传本次源文件和测试，不带本地会话或凭据。后续专项与全量验证命令均在 Docker 执行，只有 Git 静态检查在本地执行。基线使用锁文件、重建 fs-ext、构建工作区后执行 `npm test`。每项按 RED → 最小实现 → 同命令 GREEN 记录结果。每组核对差异，未经授权不提交、合并、改版本、推送、发布或部署。

## Review Focus

1. 实报为零、参考分项非零，或旧记录缺字段：不得重算总价或伪造零值（W01）。
2. 两家同 ID、仅标点查询和显式 off：不串能力、不误匹配（W02/03）。
3. 旧压缩响应晚于新操作或切分支，分页冒充压缩：不显示错误对比（W04/05）。
4. 并行工具或缺结果：不能把等待、参数失败误报为成功（W08）。
5. 类型未知、链接越界、旧标签页滚动恢复：不改配置、不扩大权限、不重复跳转（W06/07）。

---

## 第一组：消息与选模

### W01 单条助手消息用量

- [ ] 在 `components/MessageView.test.mjs` 渲染真实消息：`[120,100,1170,10]` → `1,400`、`90.0%`；分母零、字段缺失或无效 → 相应值 `—`；实报总额 0、分项 1/2/3/4 → `$0.0000`。无 usage 和流式无详情。
- [ ] Docker：`node --experimental-strip-types --test components/MessageView.test.mjs`，确认旧版缺可展开内容。
- [ ] `components/MessageView.tsx` 在现有用量行使用默认收起的 `details/summary`，保留复制按钮。以该 `AssistantMessage` 的 provider、model 和 `AgentUsage` 为准；四项求和，命中率不含输出。有限总额与参考分项分区，仅 `totalFromProvider === true` 标实报。
- [ ] 重跑专项至全绿，检查非零估算、金额缺失和长模型名。

### W02 共享搜索

- [ ] `components/ChatInput.test.mjs` 用 `assert.deepEqual(filterModelOptions(options, 'opus56'), [opus])` 和 `gpt63` 检查名称、ID；覆盖仅标点、空白、跨字段拼接和 Provider 不匹配。
- [ ] Docker：`node --experimental-strip-types --test components/ChatInput.test.mjs components/AgentsConfig.test.mjs`，确认简写查不到。
- [ ] `components/ModelSelector.tsx` 保持 `filterModelOptions(options: ModelSelectorOption[], query: string): ModelSelectorOption[]`，两字段分别做原始及去空白、点、横线、下划线的非空子串匹配。保留分组排序、选中项和大于 8 项的阈值。
- [ ] 重跑专项至全绿；浏览器核对聊天和子代理两个入口。

### W03 Thinking 能力

- [ ] 在 `scripts/pi111-display-browser-check.mjs` 新建本地 HTTP 夹具：同 ID 的 A 仅 `off`、B 为 `low/high`，C 缺失；打开列表断言各行等级互不混用，无 `auto` 能力和固定预算，无 `set_model`。选择后保留现有映射。
- [ ] Chromium 容器运行 `node scripts/pi111-display-browser-check.mjs`，确认旧列表没有等级。
- [ ] `components/ChatWindow.tsx` → `components/ChatInput.tsx` → `components/ModelSelector.tsx`：传已有 `modelThinkingLevels`，按 `provider:id` 设置可选 `ModelSelectorOption.thinkingLevels?: string[]`。缺失不显示，原选择后菜单不变。
- [ ] 重跑浏览器脚本和 `node --experimental-strip-types --test components/ChatInput*.test.mjs components/AgentsConfig.test.mjs`；同时验 W01 键盘、触屏展开，W02 搜索，不新增请求。核对第一组差异。

## 第二组：压缩与工具

### W04 最近成功压缩

- [ ] `hooks/useAgentSession.fields.test.mjs` 覆盖按钮和 `/compact`、HTTP/SSE 两种到达顺序、取消、失败、迟到响应、分支切换；断言 6 秒后短提示消失，最近成功对比仍在且唯一。`components/ChatInput.test.mjs` 覆盖 100→25 减少 75%、0→10 比例未知、10→12 不称节省。
- [ ] Docker：`node --experimental-strip-types --test hooks/useAgentSession*.test.mjs components/ChatInput.test.mjs`，确认旧结果会被定时清空。
- [ ] `hooks/useAgentSession.ts` 返回 `lastSuccessfulCompact: CompactResultInfo | null`，保留 `compactResult` 的 6 秒语义。统一有效结果写入，校验有限非负值，用现有命令代次防旧写入，处理 SSE 结束、手动与自动压缩、导航和叶切换；换会话或分支清除对比。不猜未知来源。
- [ ] 经 `components/ChatWindow.tsx` 传给 `components/ChatInput.tsx`，短提示结束后可展开，标注后值为估算。重跑上述专项，确保状态恢复和发送保护未回归。

### W05 历史提示

- [ ] `components/MessageView.test.mjs` 和浏览器脚本覆盖真实 `customType: 'compaction'`、仅分页、重开和切分支；有 `details.tokensBefore` 才显示有效前值，不补后值，不自动请求导出。
- [ ] Docker：`node --experimental-strip-types --test components/MessageView.test.mjs components/ChatWindow.process-details.test.mjs`，确认原摘要缺前值；浏览器确认缺历史入口。
- [ ] `components/AppShell.tsx` 将 `handleViewFullHistory` 作为 `onViewFullHistory?: () => void` 传入 `components/ChatWindow.tsx`，只对含压缩摘要的当前历史显示一次提示和手动入口；`components/MessageView.tsx` 展示记录值，不把实时对比绑定到推测的历史条目。
- [ ] 重跑专项和浏览器脚本，核对压缩摘要仍是分组锚点且历史按需打开。

### W08 工具状态

- [ ] `components/MessageView.test.mjs` 断言参数生成、参数错误、执行中、成功、失败及暂无结果；浏览器脚本让两个工具交错结束，验证仅对应行更新。
- [ ] Docker：`node --experimental-strip-types --test components/MessageView.test.mjs`，确认无结果工具缺少明确状态。
- [ ] `components/ChatWindow.tsx` 在 `agentPhase?.kind === 'running_tools'` 时传递 `agentPhase.tools` 中的活动工具 ID；`components/MessageView.tsx` 更新 memo 比较和卡片文字。优先参数错误，其次已配对结果，再看活动 ID、流式参数，否则暂无结果。不按报错文案猜取消，保留原有详情及子代理跳转。
- [ ] 重跑专项和浏览器脚本；核对折叠、耗时、diff、图片及切会话。核对第二组差异。

## 第三组：模型配置与文件链接

### W06 模型类型

- [ ] 在 `components/ModelsConfig.test.mjs` 与浏览器脚本覆盖省略类型但支持图片输入、`classifier`、`image`、未知值，检查顺序、选中行及原配置往返。
- [ ] Docker：`node --experimental-strip-types --test components/ModelsConfig.test.mjs` 和浏览器脚本，确认旧行缺类型标识。
- [ ] `components/ModelsConfig.tsx` 的 `ModelEntry` 增加 `type?: string`，原行按声明类型显示本地化只读标识，缺省为聊天，未知不归类。不重排数组，不改保存逻辑。
- [ ] 重跑专项及 `node scripts/pi111-web-browser-check.mjs`，验证三类 overrides 和显式删除语义不变；只读浏览不产生 PUT。

### W07 Markdown 行号

- [ ] 扩展 `lib/file-links.test.mjs`、`components/file-tab-state.test.mjs`、`components/MarkdownBody.test.mjs` 和浏览器脚本。`src/a.ts:128`、`:128:3`、`#L128` → 文件路径不含行号，定位 128；覆盖 Windows 盘符、编码路径、越界、外链、无效行、重复点击以及切回标签页。
- [ ] Docker：`node --experimental-strip-types --test lib/file-links.test.mjs components/file-tab-state.test.mjs components/MarkdownBody.test.mjs components/FileViewer*.test.mjs components/AppShell.file-viewer-state.test.mjs`，确认旧链接丢失定位。
- [ ] `lib/file-links.ts` 增加 `resolveLocalFileLink(href: string | undefined, baseDir?: string, relativeRoot?: string): { filePath: string; line?: number } | null`，复用 `resolveLocalFileHref` 的路径和边界判断，另取 `line?: number`，只接受正安全整数。`components/MarkdownBody.tsx`、`components/MessageView.tsx`（含压缩摘要）、`components/ChatWindow.tsx`、`components/AppShell.tsx` 传递 `(filePath: string, line?: number) => void`，不改图片及普通路径入口。
- [ ] 在 `components/file-tab-state.ts`、`components/TabBar.tsx`、`components/FileViewer.tsx` 和 AppShell 传一次性定位请求，按原文件身份复用标签，源码行渲染且滚动恢复完成后消费一次；再次点击可再定位，普通切回不重放。无行或不支持的视图按原行为打开，保留远程路由和权限检查。
- [ ] 重跑专项和浏览器脚本；核对聊天与摘要入口、同文件二次定位和拒绝访问。核对第三组差异。

## 交付前验证

- [ ] Docker：依次执行 `npm test`、`node_modules/.bin/tsc --noEmit`、`node_modules/.bin/eslint` 加全部实际改动的 TS/TSX/MJS 文件，记录退出码和失败项。本地静态 `git diff --check` 和文件清单复核。
- [ ] Chromium：运行新增脚本及 `node scripts/session-dashboard-browser-check.mjs`，覆盖简中、繁中、英文、深浅主题、桌面和手机，核对展开/筛选前后请求差异。
- [ ] 隔离真实 RPC `v0.5.0`：核实运行镜像、鉴权版本与能力；用临时 HOME、受限随机令牌及本地确定性模型验证压缩、刷新、切换、旧响应及文件允许/拒绝。保留脱敏结果和首次失败，区分真实与模拟；不调用付费模型、不操作生产环境。
- [ ] 更新 `docs/README.md` 和设计状态，记录完成范围、未验项及风险；只交付本地开发差异，不执行发布操作。
