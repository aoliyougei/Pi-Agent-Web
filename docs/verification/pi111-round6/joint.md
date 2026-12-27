# Pi 1.11.0 第六轮联合验收 · 2026-12-27 UTC

**10 PASS、2 FAIL（J09、J10-E）、0 PARTIAL、0 BLOCKED。暂不进入发布准备。** 第五轮已结束的 prompt 被旧状态重新激活的问题关闭。新发现两处 Web 挂载恢复竞争：压缩已经结束却重新出现停止压缩按钮；队列已清空却重新显示两条消息。分别归入 J09 压缩中刷新、J10-E 页面状态恢复，不重复计数。J09 真实错误反馈本身通过。

## 运行身份与证据层级

唯一冻结组合；Web、RPC 均核对实际 Config.Image、Image、manifest、健康检查，linux/amd64、Node 22.23.2、1000:1000、Contract 0.1.0、HTTP/SSE v1。

| 组件 | 新容器 / 同组合前置专项容器 | 固定引用 |
|---|---|---|
| Web R6 0.2.8 / upstream 0.8.11 | `fc6a487765e2` / `5bafdebbd0a4` | `pi-agent-web@sha256:87041293e415ed97f7c2f9e937b22e7b798f32cc9c4c016b9da24f8cecd68e78` |
| RPC R3 0.4.1 / Pi 1.11.0 | `3297a4bc2650` / `016705a7da67` | `pi-agent-rpc@sha256:ba46d040f69547e3b20a1402b1a0fe21872eecc0637ed951ae6baa28dba278f8` |
| Chromium 159.0.8154.58 / Playwright 1.55.0 | `ccedca6ea8d6` / `e4ed36e011e0` | `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4` |

- **新执行 08:13–08:27**。B = [final6-ui/](final6-ui/)，29 文件；R = [final6-rpc/](final6-rpc/)，27 文件；另有 [Web 准入负例](final6-negative.log)。独立临时 HOME、项目 A/B、0400 随机 Token、network none 共享 loopback，无挂载或宿主端口。真实 Chromium → 生产 Web :30141 → 中继 :8092 → RPC :8080 → Pi SDK、本地确定性 HTTP Provider 或临时 phase2 扩展。:8081 仅控夹具。所有压缩与队列迟到响应复现均无 RPC preload。只有 PID 878 的传输专项开启既有只读 HTTP 观测，未改 write、drain、阈值或事件顺序。
- **复用 07:54–08:05**：按双方确认复核 [R6 同组合专项](README.md)。Docker 内重新解析 [r6ui/](r6ui/) 八个切回/结算样本和跨下一轮对照、七组快照、四组聊天页恢复及 [r6rpc/direct.log](r6rpc/direct.log)。上传副本权限 0600，首次普通用户读取 EACCES，改用容器内 root 只读检查历史副本，产品仍为 1000:1000。旧 Web 只作失败对照。
- **同 RPC R3 工程证据**：J10-H 与 J12 按分工复用，不是新环境浏览器结果。Web 分支 `compat/pi-1.11.0`，`df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 是工作树基线，不是候选完整源码提交号。

08:13:26 初始 RPC PID 107，08:13:41 Web 启动。初始 [鉴权](final6-rpc/auth.log) 与 [Web](final6-rpc/web.log)、最终 08:27:22.540 PID 1302 的 [身份](final6-rpc/identity.json) 一致，直连 `/internal/v1/version` 和 Web `/api/agent/version` 深比较通过，live、鉴权均 200：

```json
{"protocolVersion":1,"serverVersion":"0.4.1","piVersion":"1.11.0","piRevision":"968e93846beaa5c881d32ed95dd8b7be072e323f","capabilities":["extension-ui","custom-ui","remote-files","subagents","session-locks","project-session-discovery"]}
```

## J01–J12

| 项目 | 结果 | 范围和证据 |
|---|---|---|
| J01 准入 | PASS | 真实身份如上；同镜像额外 Web 进程负例：基线 200，错误版本、协议、逐项去除五项必需能力 503，仅缺项目发现 200。 |
| J02 模型 | PASS | R/web.log、config.log、check.json，B/thinking.log、config.log。phase2/echo、显式 off 刷新及重启后保持；聊天选择器排除 image/classifier，完整 PUT 保留 local-img、local-dec、三类 overrides 和价格。 |
| J03 发现和恢复 | PASS | R/dirs.log、web.log、[check.json](final6-rpc/check.json)。全局/A/B 2/10/3 含活跃 runtime；fork、clone 后冷态 1/12/2。项目静态文件不泄入其他目录；RPC `routes/sessions.ts:76–90` 合并 live，不能按固定数量判断。真实重启、无 LIST 先取详情/SSE、原 JSONL 续写。错误 cwd 直连和 Web 热 403、冷 404、再开 403，无正文。 |
| J04 分支和锁 | PASS | R/branch.log、check.json、locks.log、duplicate.log。fork/clone 新 ID、独立文件、cwd 继承、原文件不变、空 clone cancelled。CLI/RPC 双向互斥、释放；get_state 和 SSE 锁冲突 409，重复身份详情和 SSE 409。 |
| J05 工具三态 | PASS | R/web.log、lifecycle.log，B/active.log、remaining.json。历史缺省和显式 read 均恢复 read + new_tool，Chat only 空；新建偏好、刷新及被动重连无覆盖。浏览器及 [中继时间线](final6-rpc/timeline.json) 仅一次显式 set_tools。 |
| J06 子代理 | PASS | [普通](final6-ui/ordinary.log) PID 581→742、[冲突](final6-ui/legacy.log) 779→801。Settings → Sub-agents 历史 true 不回写，各组两次 PUT、两次手动 reload 200，原/新会话、三工具、Chat only、真实父子任务及在途关闭、过期拒绝、历史可见。最小旧扩展 Agent/legacy_marker 让位及恢复，保留 new_tool。R/dialogs.log 验证四种 Extension UI、Custom UI 1→2 及关闭（API/SSE）。 |
| J07 非法参数 | PASS | R/tools.log、array.log，B/tools.log。非法 JSON、数组、schema 执行 0，合法 +1；前两类有 argumentsError，浏览器 JSON/schema 实时与刷新诊断转义、续聊；数组为 API 层。 |
| J08 统计 | PASS | R/billing.log、upstream.log、stats.log、history.log，B/billing.log。本地 OpenRouter 分支 0.125、实报 0、BYOK 0.8、显式 null 完整分项 1.0、缺失或非法估算 0.014、上游零值合计 0.1。实时及刷新 $2.1060 mixed，压缩后 2.134 重启保持，独立 usage 与多角色历史 9.75 mixed。 |
| J09 压缩 | **FAIL** | 原三入口、取消、正常刷新、错误反馈、自动压缩均通过；新增刷新时过期 state 跨 compaction_end，停止压缩按钮错误恢复，CDP、Playwright 各复现一次。见下。 |
| J10 SSE 及恢复 | **FAIL** | A–J 中 E 失败：已消费队列被旧状态重新显示。旧的 prompt 假忙、快照消失及 cursor 恢复问题均已关闭。 |
| J11 路径 | PASS | B/paths.log，R/tools.log、history.log。保留 `@types/a.ts`、`会議　メモ.md`、`会議 メモ.md`；四个实际读取标记独立断言，缺宽空格回退 ASCII，缺 @ 原名 ENOENT。 |
| J12 鉴权和凭据 | PASS | R/auth.log、last.log、credential.log、lifecycle.log。无/错 Token 401，正确 200，0400，目录内 200、外部及逃逸链接 403；同端点掩码保留、换端点清除。随机凭据保存、0600、重启 PID 1276、删除、重启 1289。另复核 `/app/Pi-Agent-RPC/docs/pi-1.11-round3-verification.md`（2026-12-26，同 R3 digest）真实 SIGTERM、写入成功/失败、共享父子 runtime 一次写入先于两次 settle 和退出。 |

## J09 真实错误观察：反馈正常，固定文案不等于唯一可见错误

本轮从第一次真实 Provider 400 → HTTP 500 `internal_error` 前就启用 [observe-compact.mjs](observe-compact.mjs)。以 [compact.mjs](../pi111-round2/compact.mjs) 为底稿，真实请求、独立 SSE 见证、页面 EventSource、MutationObserver 同步记录，保存状态与内容匹配布尔值，不保存错误正文。保留原 9 s 精确等待，超时也先读取当时可见告警，500 ms 后复查。`hooks/useAgentSession.ts:1287–1291,1569–1570` 的 SSE 与 HTTP 两条路径均可写入 compactError。

| 组别 | 时序（epoch ms） | 判读 |
|---|---|---|
| [首次自然](final6-ui/compact-first.log) | `1798359462268` 页面收到带错误的 compaction_end 10，`…2271` HTTP 500，`…2281` 可见 SSE 告警，`…2293` 可见 HTTP 告警 | 精确等待成功，记录 0→0。不是复跑替代首次。 |
| [慢读对照](final6-ui/compact-held.log) | 暂停中继两条 SSE，HTTP 500 后约 350 ms 再恢复并开始等待。`1798359489772` HTTP 告警可见，`1798359490118` 带错误结束，`…0122` SSE 告警替换 | 精确等待超时，但当时及 500 ms 后均有一条匹配 SSE 的可见告警。记录 3→3。此组有意推迟等待，不能当作自然复现。 |
| [立即恢复对照](final6-ui/compact-reverse.log) | HTTP 后立即恢复并开始等待；HTTP 告警 `1798359522887`，SSE 告警 `…2907` | 精确等待成功，读取时已换成 SSE 告警，记录 6→6。 |

这说明固定字符串检查能漏报真实告警，**不能倒推前两轮无 DOM 记录的超时原因**。本次未发现真实错误被吞。三组按钮、`/compact`、带指令取消均原请求 200 cancelled、abort 200/null、manual aborted=true，含刷新取消均不新增；不推断已导航页面的原响应。正常三入口每组新增 3 条，续写通过。B/remaining.log 和 remaining.json 证实压缩中刷新、恢复、正常完成一次并续聊；R/auto.log 自动 0→2，R/cancel.log、abort.log 另验取消。

### 新失败 1：已结束的压缩重新显示为进行中

[compact-state.mjs](compact-state.mjs) 与 [api.mjs](../pi111/api.mjs) 同目录。新会话预热后点击压缩，Provider 门闩确认仍在处理，刷新。CDP 在 Response 阶段暂停真实 `/sessions/{id}/state`，不改内容。`node compact-state.mjs early` 先交付再放行；`late` 等 SSE 成功结束且页面已恢复正常按钮后再交付。PID 1045，无观测预载。

- [early](final6-ui/compact-state-early.log) PASS；[late](final6-ui/compact-state-late.log) FAIL。`01a2b699-4822-72f5-a41e-562bf4ba341b`：`1798359832892` 捕获 200、compact=true、streaming/pending=false；`…2976` 收到成功 compaction_end；`…3146` RPC 空闲、停止按钮 0；`…3154` 交付旧状态，仅相隔 262 ms；`…3890` 停止按钮 1、正常压缩按钮 0。16 秒后仍错误，再刷新恢复，续聊通过。
- [独立 route 对照](final6-ui/compact-route-late.log) 使用新会话 `01a2b69a-0beb-72f5-a41e-5631ae7581a1`，临时副本只将 CDP 改为 `route.fetch()`、等待同一门闩、`route.fulfill({response})`，256 ms 交付，结果相同。两组均 `settled compaction must not reactivate: 1 !== 0`。三组 [请求和落盘](final6-rpc/compact-records.json) 各一次，无重复压缩。
- **Web 归属**：`hooks/useAgentSession.ts:1286–1288` 已按 SSE 置 false，`:1921` 在 R6 agent 守卫之外回填旧 `isCompacting`。`:1045` 非 agent 运行时没有 15 秒轮询。`components/ChatInput.tsx:2366,2390–2391` 按此值改变按钮和点击动作。未点击假停止按钮，未证明永久卡死。

## J10-A–J

A/B/C 本次重跑，见 [摘要](final6-ui/transport.json)、`final6-ui/j10-{A,B,C}.{json,log}`。原生 EventSource 为脚本按 cursor 重连，不替代产品聊天页。暂停 Web→RPC 中继读取，非浏览器自然限速；实际 `write(false)` 后按持续消费的旁路帧估算积压，排除阻塞帧，非进程内存读数。三组均核对浏览器事件 ID 及标记与旁路一致。

| 项目 | 结论 | 证据 |
|---|---|---|
| A 低限恢复 | PASS | 新 `878-10`，88 后 98,532 B，542.297 ms drain，90 事件/83 标记。 |
| B 超限恢复 | PASS | 新 `878-12`，88 阻塞，259 跨 8,375,379→8,424,646 B，1,540.761 ms 销毁，71 后重连 189 帧/9,311,435 B，260/253。复用 [聊天页](r6ui/overflow.log) 41→249→254，在途及最终 242/242；[短断流](r6ui/short.log) 2/2。 |
| C 真实超时 | PASS | 新 `878-15`，88 后无新增，30,000.577 ms 销毁，52 续 36 帧/1,773,576 B，88/81。 |
| D SDK 直连 | PASS | 前置 PID 263 无 preload，[31/11/11/31](r6rpc/direct.log) 均 200、code null、first=cursor+1、last=191、160/180/180/160 帧。 |
| E 快照和恢复 | **FAIL** | [新大快照](final6-rpc/overlap.log) 10,027,387 B、204 标记；213..217 共 20,153,010 B。[实时和重放](final6-rpc/replay.log) 均超过 128 KiB。旧文本和运行状态问题关闭；新增陈旧队列回填失败，见下。 |
| F 历史实时交叠 | PASS | 新 `878-4`，历史到 191、旁路到 211，12..211、标记 5..204 连续，9,853,312 B、100 drains。 |
| G 主动断开 | PASS | 新 R/overlap.log，原 Web peer 断开后 RPC 见 close，新连接收到 212。 |
| H 替换和关闭 | PASS（工程复用） | 2026-12-27 已归档 [同 R3 安装版生命周期](../pi111-round3/transport/lifecycle.log)：HTTP/TCP + 合成事件源，替换、channel shutdown 各 1 destroy、lateWrites 0。非真实页面或进程 SIGTERM。 |
| I 409 分流 | PASS | 新 R/cursor.log：过期直连 409 转 Web 200 resync_required，锁及重复身份仍 409 JSON；前置 [聊天页](r6ui/expired.log) cursor 8→无 cursor 快照，生成中及最终 2/2。 |
| J 消费者隔离 | PASS | 新 A/B/C 各有正常旁路、独立会话回答。前置 [三次切换](r6ui/switch.log)、[离开时结束](r6ui/away.log)、[返回取消](r6ui/cancel.log) 无跨会话污染，取消执行工具 0、可续聊。 |

**已关闭**：第二轮 RPC 历史重放、第三轮有效游标、第四轮无游标快照消失、第五轮 prompt 假忙。前置七组 `000→110→111`、inFlight 和 rendered 均为 true；Playwright 和 CDP early/late、[立即续聊](r6ui/cdp-immediate.log) 在结算后均保持空闲，[跨下一轮](r6ui/cdp-next.log) 新生成仍在，第三轮正常完成。新问题不等同于 prompt 再激活。

### 新失败 2：已经消费的队列重新显示

[stages.mjs](stages.mjs) 用真实生产聊天页、真实 SDK，隔离夹具 `phase2.ts` 副本仅将 slow 回复延至 2400 ms，支持一次 `retry-probe` 返回 `stopReason:error`、`errorMessage:overloaded`，以及 `before_agent_start` 识别 `trigger-injection` 后在首次 `agent_end` 调用一次 `pi.sendUserMessage('slow-injected',{deliverAs:'followUp'})`。不改产品、SDK 重试策略或 RPC 阈值。真实点击 Steer 和 Follow-up。PID 969、1130，均无 preload。

- [queue](final6-ui/queue.log)：普通刷新、队列 1/1→0/1→0/0、三条回复有序、继续发送 PASS。[retry](final6-ui/retry.log)：中间 agent_end 6、auto_retry_start 7，可见重试提示，约 2 秒后 agent_start 9、auto_retry_end 15 success=true，最终一次成功回复及续聊 PASS。[injection](final6-ui/injection.log)：中间 agent_end 10、agent_start 11，后续运行可见，agent_settled 21、prompt_done 22，两条回复及续聊 PASS。未声称此样本在注入仍运行时收到原 prompt_done。
- `node stages.mjs queue early` [正常](final6-ui/queue-cdp-early.log)，`queue late` [失败](final6-ui/queue-cdp-late.log)。`01a2b69b-ca8f-7105-b5e1-a937320e5248`：`1798359997478` 暂停已生成的 200 状态，队列 1/1；queue_update 11→19 清空，prompt_done 29；`1798360003917` 服务端 0/0、页面无排队标签；`…3944` 交付旧响应；`…4835` 服务端 0/0，页面却显示 `QUEUED · 2`。此时 stop=0，并非第五轮 prompt 假忙。刷新后恢复，三条回复顺序和数量正确，续聊成功。断言 `settled queue must stay empty` 失败。
- [首个诊断副本](final6-ui/queue-late.log) 独立会话同样失败；该副本字段 `button` 指匹配排队标签的数量，不是停止按钮。未观察到重复模型执行或重新入队。两次均刻意把响应延迟到队列消费后，约 6 秒，未测自然发生率。
- **Web 归属**：`hooks/useAgentSession.ts:1268–1273` 已应用实时队列；`:519` 在 `loadSession` 内写回旧队列，`:1927` 的挂载回调又写一次，均不在 `:1902` 的运行状态保护内。仅修改 reducer、停止按钮或只拦最后一次写入不能覆盖两处。

## 复验建议与边界

请 RPC 复核两处 Web 问题。建议下一步由 Web 按字段核对状态请求之后的更新，避免恢复旧压缩位和队列，同时允许未被更新的真实在途状态正常恢复。保留 early/late、队列未消费时刷新、重新排队、压缩中取消/结束及 R6 全部旧对照。未发现要求 RPC 变更的证据。未在本轮修复或构建后续候选。

辅助执行记录：首次 UI 启动脚本因命令参数无效未执行，修正后才启动；诊断 B 目录在重启后未先 validate 得到 403，重新验证目录后检查。传输汇总曾在 C 结束前读不到文件，未计通过，等三组明确结束后从最终 JSON 重算。脚本失败日志的绝对行号可能来自临时副本；原始消息和工具参数不归档。`timeline.json` 是截到最终冲突测试之前的选定中继请求，不含全部 HTTP body/响应；冲突和凭据以独立日志为准。

未覆盖真实 OAuth、外部模型、旧 Pi 实机、完整第三方旧扩展、生产负载、SIGKILL、永不 settle 或所有并发组合。证据做敏感字段筛查及 JSON 检查。最终 PID 1302 已确认 SIGTERM 退出，三容器均停止 204、AutoRemove。未修改产品、镜像、版本或部署，未提交、推送或发布。
