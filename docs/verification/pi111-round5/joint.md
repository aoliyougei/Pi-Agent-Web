# Pi 1.11.0 第五轮最终联合验收 · 2026-12-27 UTC

**11 PASS、1 FAIL（J10）、0 PARTIAL、0 BLOCKED。暂不建议进入发布准备。** R4 的 J10-E 快照消失已关闭，J10-B 保持关闭。本次按 RPC 建议补测时发现不同的 Web 问题：生成已结束，迟到的挂载状态响应会让停止按钮重新出现约 15 秒。服务端没有重新开始生成。按 J10-E 恢复后的结束状态判失败，不新增大类。

## 身份及证据层级

双方确认唯一组合。核对 daemon 镜像 ID、RepoDigests、manifest 和实际容器 Config.Image、Image、manifest。Web/RPC linux/amd64、Node 22.23.2、1000:1000、Contract 0.1.0、HTTP/SSE v1。Web `compat/pi-1.11.0` 的 `df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 仅为基线，加未提交适配，不是完整候选提交号。

| 组件 | 本次 / 早期专项容器 | 固定引用 |
|---|---|---|
| Web 0.2.8 / upstream 0.8.11 | `e71190755622` / `38d0cc02d7e4` | `pi-agent-web:pi111-df4ed3a-r5-candidate` · `pi-agent-web@sha256:ab3ec13aa08c0cc597a6e7c4a05c427976e3828b9162f073d5d8a7b228955e3f` |
| RPC 0.4.1 开发候选 / Pi 1.11.0 | `68d27fc5f8a8` / `b3041b943e70` | `pi-agent-rpc:pi-1.11.0-r3-candidate` · `pi-agent-rpc@sha256:ba46d040f69547e3b20a1402b1a0fe21872eecc0637ed951ae6baa28dba278f8` |
| Chromium 159.0.8154.58 / Playwright 1.55.0 | `229e5c1debf7` / `c8d22f893229` | `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4` |

1. **新执行 07:16–07:27**：全新 network none 共享 loopback，临时 HOME、Agent、目录、随机 0400 Token，无挂载或发布端口。生产 Web :30141 → 中继 :8092 → RPC :8080，:8081 控制端，真实 SDK + 确定性本地 HTTP Provider。B = [final5-ui/](final5-ui/)，21 文件。R = [final5-rpc/](final5-rpc/)，含经 Web 的请求记录。首次下载取消；RPC 复核后重新核对并归档全部 25 份脱敏文件（未覆盖旧文件），含 [时间线](final5-rpc/late.json) 和 [身份](final5-rpc/identity.json)。RPC PID 934 已确认 SIGTERM 退出，三个容器均已停止 204、AutoRemove。
2. **同组合前置专项 07:00–07:06**：[R5 专项](README.md) 的 [r5ui/](r5ui/) 与 [r5rpc/](r5rpc/)。按双方约定复用，不计为重复执行。本次在 Docker 内重新解析七组 DOM 顺序、四组恢复计数、A/B/C 事件连续性和 D 的四次响应，复核 E/F/G 及 I 记录。
3. **同 RPC R3 安装版**：J10-H、J12 关停按认可的工程证据复用，不视作真实页面测试。**旧 Web** 仅作[第三轮](../pi111-round3/joint.md)和[第四轮](../pi111-round4/joint.md)失败对照。

07:16:19 初始 PID 79；07:16:30 Web 启动。RPC 等待夹具时早期一次拒连，随后双方 healthy。初始和最后直连带鉴权 `/internal/v1/version` 与 Web `/api/agent/version` 深比较一致，07:27:12.956 PID 934，Web live、鉴权均 HTTP 200（R/auth.log、web.log、last.log、identity.json）：

```json
{"protocolVersion":1,"serverVersion":"0.4.1","piVersion":"1.11.0","piRevision":"968e93846beaa5c881d32ed95dd8b7be072e323f","capabilities":["extension-ui","custom-ui","remote-files","subagents","session-locks","project-session-discovery"]}
```

## J01–J12

| 项目 | 结果 | 观察与证据 |
|---|---|---|
| J01 身份及能力 | PASS | 见上。[同镜像独立 Web 负例](final5-negative.log)基线 200，错误版本、协议或分别缺五项必需能力均 503，缺可选项目发现 200。 |
| J02 模型及 Thinking | PASS | R/web.log、config.log、check.json，B/thinking.log、config.log。切换模型，phase2/echo 显式 off 刷新及重启保持，聊天列表排除 image/classifier；实际完整 PUT 保留非聊天模型、费用及三类 overrides。 |
| J03 发现及冷恢复 | PASS | R/dirs.log、web.log、check.json。全局/A/B 1/10/2；真实重启后 LIST 前详情、SSE、prompt 及原 JSONL 续写。错误 cwd 在 PID 257→289 直连及 Web 均热 403、冷 404、再打开 403，不返回正文。 |
| J04 分支及互斥 | PASS | R/branch.log、check.json、locks.log、duplicate.log。fork/clone 独立文件、继承 cwd、源未改，空 clone cancelled。CLI/RPC 双向锁及释放，get_state、SSE 409 session_locked；重复身份详情、SSE 409 session_id_conflict。 |
| J05 工具三态 | PASS | R/web.log、lifecycle.log、timeline.json，B/active.log、remaining.json。缺省与显式 read 恢复 read + new_tool，空为 []；新建偏好、被动重连、刷新无覆盖，显式操作一次 set_tools，Chat only 重启保持。 |
| J06 子代理 | PASS | [普通](final5-ui/ordinary.log)、[冲突](final5-ui/legacy.log)，R/dialogs.log、lifecycle.log。真实 Settings → Sub-agents，历史 true 打开不回写；各组开关两次 PUT 200、仅手动两次 reload 200。原/新会话、重启 614→714、505→527 后三工具正确，Chat only 空。在途关闭不打断，父子 ID、过期调用拒绝、历史可读。最小旧扩展 Agent/legacy_marker 让位及恢复，无关工具保留。四种 Extension UI 与 Custom UI 1→2 及关闭经 API/SSE 验证。 |
| J07 参数 | PASS | R/tools.log、array.log，B/tools.log。非法 JSON、数组、schema 不符执行 0，合法 +1；前两类有 argumentsError；非法 JSON/schema 浏览器实时、刷新转义及续聊，数组为 API 验证。 |
| J08 计费 | PASS | R/billing.log、upstream.log、stats.log、history.log，[浏览器](final5-ui/billing.log)。本地 OpenRouter SDK 分支实报 0.125、0，BYOK 0.8，显式 null 完整分项 1.0，缺失或非法估算 0.014，上游零值合计 0.1。实时、刷新 $2.1060 mixed；压缩后 2.134 重启保持；独立 usage、多角色历史汇总 9.75 mixed。 |
| J09 压缩 | PASS（复跑） | [完整复跑](final5-ui/compact.log)、B/remaining.json，R/abort.log、cancel.log、auto.log。按钮、`/compact`、带指令原请求均 200 cancelled，abort 200/null，manual compaction_end.aborted=true；含刷新取消四次记录 0→0，无误报。正常入口 0→1→2→3，刷新正常完成 0→1，自动 0→2，可续写。首次错误提示等待超时另述。 |
| J10 SSE 和恢复 | **FAIL** | 已知快照及有效游标缺陷均关闭；新测返回时旧 `/state` 在结束事件之后送达，会错误恢复为忙碌。 |
| J11 文件 | PASS | B/paths.log，R/tools.log、history.log。保留 `@types/a.ts`、`会議　メモ.md`、`会議 メモ.md`，四种真实读取断言独立标记；宽空格原名缺失回退 ASCII，缺 @ 原名 ENOENT。 |
| J12 鉴权及凭据 | PASS | R/auth.log、last.log、credential.log、lifecycle.log。无/错 Token 401、正确 200、0400；目录内 200，外部、逃逸链接 403；同端点保留掩码，换端点清除。随机 key 保存/0600/重启 PID 908/删除/重启 921。另核对 RPC 2026-12-26 `/app/Pi-Agent-RPC/docs/pi-1.11-round3-verification.md` 相同 digest 安装版 SIGTERM、凭据修改成功/失败及共享父子 runtime 一次写入先于两次 settle 和退出，未在本环境重做进程专项。 |

**J09 观察边界**：[首次](final5-ui/compact-first.log)四次取消成功后，真实 HTTP 500 internal_error，等待固定 `Internal error` 文案 9 s 超时；无当时 DOM，原因未定，不计为通过。保留 R/cancel-first.json。临时 [compact.mjs](../pi111-round2/compact.mjs) 副本增加实际 role=alert 和 SSE 错误比较；完整复跑及[额外五次](final5-ui/compact-alert.log)全部实际显示原文 `Internal error`，额外五次均未新增压缩记录（3→3）。没有把首次超时推断为文案不同，也不排除间歇性风险。刷新中取消不推断已导航页面的原响应。诊断副本首次生成时语法检查失败，修正副本后才执行，未改产品。

## J10-A–J

下表除新增切换测试外均注明复用层级。A/B/C 为原生 EventSource 脚本重连，受控暂停 Web → RPC 中继上游读取，非浏览器自然限速。只读观测，按阻塞帧之后的旁路字节估算实时队列，不是内存或历史重放上限。B 的聊天页为应用自动重连，单独判定。

| 项目 | 结果 | 证据 |
|---|---|---|
| A 低于上限 | PASS | [前置摘要](r5ui/summary.json)，07:04:31，ID 88 后 98,532 B、577.078 ms drain，90 事件/83 标记。 |
| B 有效游标 | PASS | 07:04:34，88 阻塞，259 跨 8,375,379→8,424,646 B，1,910.101 ms 销毁，cursor 71 续 189 帧，共 260/253。真实页面[第一次](r5ui/overflow.log) 29→245、216 帧/10,641,602 B，生成中及最终 238/238；[复跑](r5ui/overflow2.log) 73→289、216 帧/10,641,646 B，两阶段 282/282。短续接 2/2。各一次 prompt_done。 |
| C 超时 | PASS | 07:04:40，88 后无新增、无 drain，30,000.036 ms 超时，cursor 58 续 30 帧，88/81。 |
| D 真实 SDK 直连 | PASS | [PID 143 无 preload](r5rpc/direct-replay.log)，31/11/11/31 均 HTTP 200、code null、32..191 或 12..191，160/180/180/160 帧，无 resync。 |
| E 快照及返回恢复 | **FAIL（新时序）** | [传输](r5rpc/overlap.log)快照 10,027,387 B、204 标记，末尾 213..217 共 20,153,010 B。原七组快照覆盖问题全部通过；新增结束后陈旧响应失败，见下。 |
| F 历史实时交叠 | PASS | 同 E，PID 297 真实 SDK，历史 191、旁路 211，12..211 连续，9,853,312 B，100 drains。 |
| G 重放中断 | PASS | 同 E，经 Web 主动断开，RPC 观察 close，新连接收到 212。 |
| H 替换及关闭 | PASS（安装版） | 同 RPC R3 [生命周期](../pi111-round3/transport/lifecycle.log)，2026-12-27 已归档，真实 HTTP/TCP、合成事件源；替换和 channel shutdown 各 destroy 1、lateWrites 0。不是浏览器或带载进程 SIGTERM。 |
| I 过期及 409 | PASS | [过期](r5ui/expired.log) 8→resync_required→清游标快照→1014，生成中及最终 2/2。直连 409 转 Web 200 控制事件；锁和身份 409 分流另在本轮重测。 |
| J 多消费者 | PASS | r5ui/j10-{A,B,C}.log 与 JSON，同会话旁路正常、另一会话可答。新增同页切换无文字、Thinking 或工具状态串入。 |

**旧问题关闭**：仅用旧版作对照。R3 有效游标在途 0/2、0/242，R5 见 B。R4 切回生成中会话出现 `000→110→000`，R5 [七组](README.md)全部 `000→110→111`，state 响应相对快照可见 +50、+50、+833、−607、+50、+860、−720 ms；完整组含 Thinking 和工具参数 cursor 8/11、仅一次执行。该验证的前提是状态返回时仍在生成。

## 新增时序：旧的运行中响应晚于结束事件

[可执行脚本](switch-settle.mjs)：同一隔离 Chromium 环境，放置 [api.mjs](../pi111/api.mjs)，已启用测试 meter，使用临时本地流式 Provider。`node switch-settle.mjs <mode> [cdp] [immediate]`。早期/迟到组只控制单个真实 `/sessions/<A>/state` 响应交付时间，不造状态、不改事件、不改变 RPC 阈值。默认 Playwright route.fetch/fulfill，独立 CDP 对照在 Response 阶段暂停并原样 `Fetch.continueResponse`。日志只保留状态、ID、事件类型和时间；脚本加 CDP 前的日志行号与当前版本略有不同。

| 测试 | 结果 |
|---|---|
| [switch](final5-ui/s-switch.log) | PASS，3 次 A→B→A 连续往返，最终只有一轮生成，正常结束及续聊。 |
| [away](final5-ui/s-away.log) | PASS，A 在 B 页面期间结束，返回 A 正文完整、空闲、可续聊。 |
| [cancel](final5-ui/s-cancel.log) | PASS，在 Thinking 与工具参数生成中切换，B 页面和详情无串入，切回点击 Stop agent，abort 200、工具执行 0、空闲，可发下一轮。 |
| [early](final5-ui/s-early.log)、[early cdp](final5-ui/cdp-early.log) | PASS，原状态在结束前交付，结束后按钮消失且保持空闲。 |
| [late](final5-ui/s-late.log)、[late cdp](final5-ui/cdp-late.log) | **FAIL**，原响应跨过 prompt_done，已隐藏的 Stop agent 重新出现，而 get_state 两个忙碌标志均 false。约 15 s 后重新变闲，可续聊。 |
| [late cdp immediate](final5-ui/cdp-immediate.log) | **FAIL**，同样出现假忙；不等待轮询直接输入下一条，仍收到新回复，总模型请求 2。没有证据表明旧生成真的重启、重复计费或丢消息。 |

### CDP 交叉验证时间线

会话 `01a2b664-5271-77b1-8a36-ca73150e2f10`，R/late.json、[浏览器日志](final5-ui/cdp-late.log)。时间为 epoch ms。

| 时间 | 事实 |
|---|---|
| 1798356364214 / 1798356364385 | 中继看到返回 A 的 SSE、随后 state 请求。 |
| 1798356364413 | 捕获真实 HTTP 200，running、isStreaming、isPromptRunning 均 true，此时正确。 |
| 1798356364452–4457 | message_end → agent_end → agent_settled → prompt_done，ID 11..14。 |
| 1798356364653 | 已见最终文字，Stop agent 数量为 0，服务端 idle。 |
| 1798356364681 | 原状态响应交付，距捕获 268 ms。 |
| 1798356365350 | 再次 get_state：streaming=false、pending=false；浏览器 Stop agent 却可见，无页面异常。 |
| 1798356379795 / 1798356380330 | Web 重新 GET agent，随后确认按钮隐藏。直到 1798356380433 才发下一轮 prompt。 |

**归属 Web**：`hooks/useAgentSession.ts:1887–1903` 挂载请求没有传入运行代次，返回后直接写回 sdkAgentActiveRef、rpcPromptPendingRef、agentRunning 和 phase，并 dispatch restoring。`:840–847` 及 `:1112–1144` 已经按 SSE 结算，旧结果仍可反向激活。`lib/streaming-message.ts:125–128` 只保护仍在生成的消息；此时已 end。`:989–1060` 和 15,000 ms 的状态校正负责兜底，符合观察。没有证据要求 RPC 重发事件或改协议。未测自然网络发生率；这是可控制复现的短暂状态错误，不是永久卡死。

**建议**：单独复核此 Web 问题。挂载恢复应识别请求开始后已经发生的终态或更新一轮，避免旧结果覆盖更新的运行状态和界面；不能只改 reducer 或缩短轮询。保留原七组和新增早/晚对照。未获授权不改冻结代码或构建下一候选。

未覆盖真实付费模型、真实 OAuth、永不 settle、SIGKILL、完整第三方旧扩展、旧 Pi 实机、移动真机及生产负载；未针对所有网络时序或文件创建瞬间竞争做穷举。未进行独立第三方代码审查。本轮只新增验收脚本和记录，无产品、协议、版本、提交、推送或部署变更。
