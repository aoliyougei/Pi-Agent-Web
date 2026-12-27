# Pi 1.11.0 第三轮 Web 本地候选 · 2026-12-26

**双方已核对冻结组合。[第三轮联合验收](joint.md) 11 PASS、1 FAIL（J10）。** [第二轮](../pi111-round2/joint.md) 的 J06 设置入口及 RPC 重放缺陷已关闭，但 Web 有效游标续接时在途文字消失。不是正式发布，继承的 `release-ready` 标签不代表验收状态。

## 冻结身份

| 组件 | 本地标签与固定引用 | 在隔离环境分别启动 |
|---|---|---|
| Web | `pi-agent-web:pi111-df4ed3a-r3-candidate` · `pi-agent-web@sha256:0740eeedaf965855809c895b98b27babd82e7936e3a96d0e84de750324d8a771` | `e15d4aa1ea05`，0.2.8 / upstream 0.8.11，生产 `node server.js`，live 200、healthy |
| RPC | `pi-agent-rpc:pi-1.11.0-r3-candidate` · `pi-agent-rpc@sha256:ba46d040f69547e3b20a1402b1a0fe21872eecc0637ed951ae6baa28dba278f8` | `52e7e91291cb`，0.4.1，`pi --version` 1.11.0，鉴权 ready 和 version 均 200、healthy |

两侧 image inspect 的 Id / RepoDigests / manifest 与运行容器的 Config.Image / Image / ImageManifestDescriptor 核对一致。linux/amd64、Node 22.23.2、1000:1000、Contract 0.1.0。Web 与 Chromium 共享隔离 loopback，RPC 独立 network none、临时 HOME、随机 0400 Token，无挂载或公开端口。RPC 直连 `GET /internal/v1/version` 实际响应：

```json
{"protocolVersion":1,"serverVersion":"0.4.1","piVersion":"1.11.0","piRevision":"968e93846beaa5c881d32ed95dd8b7be072e323f","capabilities":["extension-ui","custom-ui","remote-files","subagents","session-locks","project-session-discovery"]}
```

Web 源码分支 `compat/pi-1.11.0`，基线 `df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 加前两轮和本轮未提交改动，不是完整源码提交号。未混入 Dashboard。双方 R1、R2 候选仍在。未提交、推送、更新正式版本或部署。

## J06 变更与使用

打开项目后进入 **设置 → 子代理**。桌面标签和移动选择器共用 `SettingsPanel`，复用 `AgentsConfig`、按 cwd 重建配置页；`lib/settings-navigation.ts` 恢复上次访问栏目，无项目回到常规。沿用显式重载，不自动修改开关或工具。en、zh-CN、zh-TW 说明全局范围、冲突扩展及费用。

**开关影响当前后端的所有项目**，不是项目级覆盖。历史 `builtInEnabled:true` 升级后会生效，可能增加模型调用和费用，不需要时请提前关闭。当前会话保存后点击“重新加载会话”应用工具变更；无当前会话时不显示重载。详见 [ADR 0003](../../adr/0003-built-in-subagent-toggle.md)。未修改 Web SSE、RPC 产品、SDK 或协议。

## 单端验证

- [Docker 测试摘录](checks.log)：Node 22.24.0 Alpine，锁文件 `npm ci --ignore-scripts`、重建 fs-ext、构建本仓库 contract/server workspace。Web 基线 626/626；替换旧排除断言后 12 通过、2 失败；修复后设置专项 46/46。最终 `npm test` 626/626、Contract 8/8、中继 3/3，零失败、零跳过。`tsc --noEmit`、ESLint（29 个已跟踪改动代码和测试文件 + 浏览器脚本）退出 0，`git diff --check` 通过。
- 独立 Dockerfile 生产构建 `next build --webpack` 17/17。使用 [Playwright 脚本](../../../scripts/pi111-web-browser-check.mjs) 执行 `node pi111-web-browser-check.mjs`，Chromium 159.0.8154.58、Playwright 1.55.0。R2 (`:30152`) 无子代理标签；R3 (`:30141`) 实际点击桌面标签、历史 true 只读打开、PUT 失败保留值、关闭后手动 reload 一次、重开恢复；390×844 视口切换移动选择器、无会话启用不重载。回归配置、路径、费用、模型、压缩三入口 × 三结果。[浏览器摘录](browser.log)。
- 复跑时曾在按钮改名 `Reloading...` 时过早检查请求计数。构建后只修正外部浏览器脚本为等待 HTTP 响应和提示消失，重新 lint、类型检查、全量测试；同一生产 digest 连续三次通过。没有重建或替换产品。Web/RPC 探活容器已停止；导出后开发及浏览器 AutoRemove 容器停止请求返回 404，未再找到容器。
- 浏览器请求由 Playwright 拦截，非真实 RPC 持久化、非移动真机。RPC `/app/Pi-Agent-RPC/docs/pi-1.11-round3-verification.md` 是对方安装版及合成源证据，Web 本次仅独立核验运行身份，未将其算作联合结果。

## 2026-12-27 Web 独立复核 RPC R3（联测前）

固定 `ba46d040…`，实际容器 `25231eda2204` 的 Config.Image、Image 和 manifest 与上方引用一致，network none、无挂载或宿主端口，Node 22.23.2、1000:1000。以下为 Web 在此容器重新执行的结果，不是引用 RPC 单端报告，也未连接生产 Web 或 Chromium。

- **J10-D 原始真实 SDK 直连对照通过**：[实测](transport/real-sdk.log) 对比 [R2](../pi111-round2/results/direct-replay.txt)。保持 `direct-replay.mjs`、`stream-fixture.mjs` 不变，在 `/tmp/joint` 运行 R2 `bootstrap.mjs`，测试副本 `api.mjs` 只将初始化 HTTP 改为携带临时令牌直连 `127.0.0.1:8080/internal/v1/api`，保留 `ctl` 读取夹具元数据。创建空观测文件供 `stream-fixture.mjs` 读取，不启用预加载；启动本地分片 Provider，运行 `node direct-replay.mjs`。初次尝试写入上传的只读 `api.mjs` 遇 EACCES，改在 node 用户自有子目录生成副本，不提升权限。实际鉴权版本与上方一致、无 NODE_OPTIONS、中继请求数 0。184 片输出后最后 ID 191；cursor 31/11/11/31 全部 HTTP 200，分别 160/180/180/160 帧，连续收到 32..191 或 12..191，未发生 resync。旁路对应范围 7,882,652 / 8,867,972 B，与 R2 一致，R2 中间两次均在首帧前断流。额外逐行断言 HTTP 状态、计数及首尾 ID，避免脚本允许的 resync 误计通过。
- **安装版路由 + 合成事件源**：从 `/app/Pi-Agent-RPC/tests/` 复制两个授权夹具到隔离容器，直接运行。`node sse-replay-window.mjs` [结果](transport/window.log)：两次大重放各 90 次 drain，交叠 20 个实时事件后 12..211 共 200 帧、100 次 drain；大单帧 8,388,653 B 与初始化快照 8,388,680 B 完整。`node sse-replay-lifecycle.mjs` [结果](transport/lifecycle.log)：8 MiB 实时边界、断开清理、runtime 替换、channel 关闭、同会话及其他会话正常消费通过，等待 30,000.63 ms 后超时关闭，五种场景关闭后写入均为 0。不能将这些计数套用到 SDK 直连或浏览器链路。

## 双方核对后的重验标准（[已执行](joint.md)）

J01–J12 按新 digest 重新执行。J06 必须点击开关及重载，核对真实工具、子任务、关闭及冲突。J10-A–J 重点检查 B 超限后浏览器按最后 ID 恢复、D 复用[原始直连夹具](../pi111-round2/direct-replay.mjs)与真实 SDK 本地 Provider。除脚本退出码外，逐行验证 cursor 31/11/11/31 **全部 200、160/180/180/160 帧连续有序**，原脚本接受的 resync 不能代替此正例。按 R3 实际调用来源、字节与 drain 判定，不绑定旧行号。区分真实 HTTP 观测与内部队列推导值。
