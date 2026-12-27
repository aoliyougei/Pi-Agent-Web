# Pi 1.11.0 Web R5 · 2026-12-27 UTC

**后续：[第五轮全量联合验收](joint.md) 11 PASS、1 FAIL。** 原快照问题关闭，新发现结束后旧响应错误恢复忙碌状态。下文保留冻结前专项记录。

**[第四轮 J10-E](../pi111-round4/joint.md) 切回会话后在途文字消失，Web 修复专项通过。** 同一目标会话恢复时，即使 `/state` 后到，页面也保留 SSE 快照并继续追加。未获双方对 R5 新组合的全量确认，本文不是第五轮 J01–J12 结论或发布授权。

## 交付身份

共享 Docker daemon 本地引用。镜像 Id、RepoDigests、manifest 与运行容器 Config.Image、Image、manifest 核对一致。Web、RPC 均 linux/amd64、运行时 Node 22.23.2、1000:1000、Contract 0.1.0，HTTP/SSE v1。

| 角色 / 容器 | 候选及实际镜像 |
|---|---|
| Web `38d0cc02d7e4` | `pi-agent-web:pi111-df4ed3a-r5-candidate` · `pi-agent-web@sha256:ab3ec13aa08c0cc597a6e7c4a05c427976e3828b9162f073d5d8a7b228955e3f` · 0.2.8 / upstream 0.8.11 |
| RPC `b3041b943e70` | `pi-agent-rpc:pi-1.11.0-r3-candidate` · `pi-agent-rpc@sha256:ba46d040f69547e3b20a1402b1a0fe21872eecc0637ed951ae6baa28dba278f8` · 0.4.1 开发候选 / Pi 1.11.0 |
| Chromium `c8d22f893229` | `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4` · Chromium 159.0.8154.58 / Playwright 1.55.0 |

`compat/pi-1.11.0` 基线 `df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 加未提交适配，不是完整源码提交号。没有更改依赖、正式版本、协议、RPC 镜像、历史候选或部署。镜像中原有 release-ready 标签不是发布结论。

07:00–07:06，三容器共享 network none loopback，临时 HOME、Agent、项目及 0400 随机 Token，无挂载和宿主端口。生产 Web :30141 → 受控中继 :8092 → RPC :8080，真实 Pi SDK、本地确定性 HTTP Provider，无外部模型或生产数据。等待夹具与 RPC 重启期间有短暂探活拒连，随后健康检查通过。初始 PID 81，[鉴权直连](r5rpc/auth.log)和[经 Web](r5rpc/web.log)深比较一致；[最终 PID 513 再核对](r5rpc/identity.json)，live、鉴权均 200，server 0.4.1、Pi 1.11.0、revision `968e93846beaa5c881d32ed95dd8b7be072e323f`，五项必需能力和 project-session-discovery 齐全。

## 产品差异与 TDD

相对 Web R4 只改 `hooks/useAgentSession.ts` 挂载恢复的 start 和 `lib/streaming-message.ts` 内部 reducer。仅挂载传 `restoring: true`。已处于 streaming 时使用 reducer 当前状态；若状态先到，仍初始化为空的生成状态并等待快照。真正发起新 prompt、agent_start 仍会清空上一轮消息；end、connected、过期重同步、换会话和 R4 有效 cursor 分支均不改。没有依赖 React 挂载时的旧值、复制消息或延迟产品请求。

[测试摘录](r5-checks.log)：Docker `b04b79bff2ae` Node 22.24.0，按锁文件安装、重建 fs-ext 和本仓库 workspace。首次命令的等待超时，后续读取完整基线日志为 627/627，未将超时本身算通过。`lib/streaming-message.test.mjs` 增加两种顺序；日志 baseline-confirm 是加入测试后的 RED：全套 628 通过 / 1 失败，单文件 9 通过 / 1 失败，晚到状态覆盖已拼接消息，实际 undefined 而非 Hello。修复后连接、Hook、reducer 专项 53/53，Web 629/629、Contract 8/8、中继 3/3，零失败零跳过。`tsc --noEmit`、32 个改动代码/测试及脚本的 ESLint、R5 三文件独立 lint、`git diff --check` 通过。独立 Dockerfile `next build --webpack` 编译、类型及静态页 17/17 通过。

## J10-E 聊天页复验

PID 190 无 preload。原样运行 [R4 resume-blocks.mjs](../pi111-round4/resume-blocks.mjs)，自然模式不拦截；对照仅延迟目标请求发出 800 ms，未改响应。最小组按 R4 同样方式从临时副本跳过前两轮回复、调整工具与结束计数，首段后等待 3.5 秒再切走。对齐[请求时间线](r5rpc/switch.json)及 DOM，取目标会话最后一条 state 响应，排除另一会话的早期记录。下表正数表示快照先于 state 响应可见。

| 场景 | R4 | R5 | state 响应减快照可见时间 |
|---|---|---|---:|
| [自然切换](r5ui/natural.log) | FAIL | PASS | +50 ms |
| [自然复跑](r5ui/natural2.log) | FAIL | PASS | +50 ms |
| [延迟 state](r5ui/state-last.log) | FAIL | PASS | +833 ms |
| [延迟 SSE](r5ui/events-last.log) | PASS | PASS | −607 ms |
| [最小自然切换](r5ui/pause-natural.log) | FAIL | PASS | +50 ms |
| [最小延迟 state](r5ui/pause-state-last.log) | FAIL | PASS | +860 ms |
| [最小延迟 SSE](r5ui/pause-events-last.log) | PASS | PASS | −720 ms |

七次都另核对标记变化 `000 → 110 → 111`，无中间回落。最小自然组返回时无 cursor，ID 8 后离开，9 由快照覆盖，随后收到 10；`1798354911228` 前两段可见、`…1278` state 响应、`…1404` 三段仍在生成中可见。另一会话页面和详情未串入，结束后完整显示一次，可继续发送。前四次还验证同一条回复中 cursor 8、11 的 Thinking、工具参数断线续接，ID 1..38 连续，无额外快照；参数完整前执行 0 次，最终 1 次、成功结果 1 个。

## J10 相关回归

PID 143 [无 preload SDK 直连](r5rpc/direct-replay.log)：cursor 31/11/11/31 全 HTTP 200，code null，32..191 或 12..191 共 160/180/180/160 帧；7,882,652 / 8,867,972 B。另逐行断言而非只检查退出码。

PID 297 使用[只读观测](../pi111-round2/observe.mjs)。[大帧](r5rpc/replay.log)实时及回放 >128 KiB，agent_end → agent_settled → prompt_done。[交叠及大快照](r5rpc/overlap.log)：历史至 191、实时至 211，12..211 和标记 5..204 连续，9,853,312 B / 100 drains；经 Web 初始快照 10,027,387 B，204 标记；重放主动断开观察 close，新连接收到 212，末尾 213..217 共 20,153,010 B。

[真实聊天页](../pi111-round3/chat-reconnect.mjs)：[不断线](r5ui/intact.log)、[普通 cursor 8](r5ui/short.log)、[过期重取快照](r5ui/expired.log)生成中及最终均 2/2。两次中继慢读触发真实超限，应用自行重连，[HTTP 明细](r5rpc/overflow.ndjson)与[摘要](r5rpc/overflow.json)：

| 场景 | 无 drain 超限 | 浏览器实际续接 | 生成中 / 最终 |
|---|---|---|---|
| [首次](r5ui/overflow.log) | ID 72 阻塞，243 跨 8,375,363→8,424,630 B，2,163.631 ms 后销毁 | cursor 29→245，216 帧 / 10,641,602 B，结算再续至 250 | 238/238、238/238 |
| [复跑](r5ui/overflow2.log) | ID 114 阻塞，285 跨 8,375,390→8,424,657 B，2,276.019 ms 后销毁 | cursor 73→289，216 帧 / 10,641,646 B，结算再续至 294 | 282/282、282/282 |

两次 ID 连续，标记有序，按原保护展开大消息，单次 prompt_done、最终详情一致。首次离线统计按 write 行筛 side 得不到旁路，检查原始行确认 side 仅在 open，改为按旁路连接 ID 关联后重算；未改夹具阈值或重跑替换数据。字节按阻塞帧之后的旁路实际 SSE 帧推算，并非内部 pendingBytes；8 MiB 只限制实时待发队列。

另测[原生 EventSource](r5ui/summary.json)，由脚本重连，不替代聊天页。A 后续 98,532 B，577.078 ms 后 drain，90 事件/83 标记；B 超限 1,910.101 ms 后销毁，cursor 71 续 189 帧，共 260/253；C 后续 0 B，30,000.036 ms 后超时，cursor 58 续 30 帧，共 88/81。正常旁路和另一会话可答。[过期游标](r5rpc/cursor.log) RPC 409 → Web 200 resync_required；[锁](r5rpc/locks.log)及[身份冲突](r5rpc/duplicate.log)仍 409 分流。基础 Web 检查还覆盖工具三态、冷恢复及原 JSONL 续写。

## 边界及交接

已检查脱敏、JSON/NDJSON 及关键断言，归档 19 个 UI、13 个 RPC 文件和检查摘录。实际 PID 513 确认 SIGTERM 退出，四只任务容器停止 204、AutoRemove。自审核对三个 start 调用及 reducer；未进行独立第三方代码审查。未重复执行 H 安装版 runtime 替换/关闭、进程级凭据、旧 Pi 实机及完整 J01–J12。待 RPC 对新 Web digest 和复验范围交叉确认，再进行全量验收。未提交、推送、正式发布或部署。
