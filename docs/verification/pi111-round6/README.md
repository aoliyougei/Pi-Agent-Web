# Pi 1.11.0 · Web R6 交付及配对专项（2026-12-27 UTC）

**后续：[第六轮全量联合验收](joint.md) 10 PASS、2 FAIL。** prompt 假忙关闭；压缩和队列存在新的旧状态回填问题。下文保留冻结前专项结论。

**第五轮 J10-E 的迟到运行状态问题在新组合专项通过。** [第五轮](../pi111-round5/joint.md)仍为 11 PASS、1 FAIL。本文不是第六轮全量 J01–J12 结论，不代表双方已复核新 digest 或授权发布。

## 身份与环境

| 组件 | 固定引用（共享 Docker daemon 本地） | 实际容器 |
|---|---|---|
| `pi-agent-web:pi111-df4ed3a-r6-candidate` | `pi-agent-web@sha256:87041293e415ed97f7c2f9e937b22e7b798f32cc9c4c016b9da24f8cecd68e78` | `5bafdebbd0a4` |
| `pi-agent-rpc:pi-1.11.0-r3-candidate` | `pi-agent-rpc@sha256:ba46d040f69547e3b20a1402b1a0fe21872eecc0637ed951ae6baa28dba278f8` | `016705a7da67` |
| Chromium 159.0.8154.58 / Playwright 1.55.0 | `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4` | `e4ed36e011e0` |

核对 Web/RPC 镜像 ID、RepoDigests、运行 Config.Image、Image、manifest、健康检查；linux/amd64，Node 22.23.2，1000:1000。Web 0.2.8、upstream 0.8.11，RPC 0.4.1 开发候选，Contract 0.1.0。Web `compat/pi-1.11.0` 基线 `df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 加未提交工作树，基线不是候选完整提交。未重建 RPC；Web R1–R5 及 RPC R1–R3 全保留，未改正式版本、依赖、test、latest 或部署。继承标签 release-ready 不作发布结论。

07:54–08:05 新隔离环境，network none 共享 loopback，无端口发布、宿主挂载、真实凭据、生产数据或外部模型。使用 [bootstrap](../pi111-round2/bootstrap.mjs)、临时 HOME、随机 0400 Token、确定性本地 HTTP Provider，生产 Web :30141 → 受控中继 :8092 → RPC :8080。PID 76→225 冷重启；只调整临时测试扩展 meter 的 defaultActive 后重启 PID 263。07:54:41 [初始身份](r6rpc/identity.json)及 08:05:28 [最终身份](r6rpc/final.json)均确认鉴权 HTTP 200、live 200、直连 `/internal/v1/version` 与 Web `/api/agent/version` 深比较相同：

```json
{"protocolVersion":1,"serverVersion":"0.4.1","piVersion":"1.11.0","piRevision":"968e93846beaa5c881d32ed95dd8b7be072e323f","capabilities":["extension-ui","custom-ui","remote-files","subagents","session-locks","project-session-discovery"]}
```

## 改动与 TDD

- 相对 R5 产品只改 `hooks/useAgentSession.ts:360,925,1084,1117,1134,1326,1898–1912,1933`。本地 promptRunId 无法识别远端 SDK 结算；挂载开始时记录 Hook 生命周期代次。新本地 prompt、agent_start、agent_settled、prompt_done、非流结算及卸载使旧代次失效。只在代次仍匹配时恢复 SDK 活动、RPC pending、agentRunning、phase、reducer 和关联的连接与等待操作。不是只隐藏按钮，也没有丢弃整份配置。不会把普通 connected、delta 或可能继续重试的 agent_end 当成终态。未改原有队列、重试、扩展、压缩、bash、R4 游标、R5 reducer、协议、能力、背压及轮询参数。
- [Docker 检查摘录](r6-checks.log)：`471b17436b4d`，Node 22.24.0，按锁文件 npm ci，重建 fs-ext 和本仓库 workspace。基线 Web 629/629。`hooks/useAgentSession.test.mjs:341` 用真实 Hook 捕获挂载 effect，阻塞模拟状态响应，发出事件后检查是否重新维护连接。初稿拆分测试遇到 jiti 缓存第一次 effect 替身，改为同一测试内分别独立挂载；修正夹具后、产品改前 RED **31 通过 / 1 失败**，四个过期场景均错误恢复 1 次，两组有效对照各 1 次。GREEN Hook 32/32、连接/恢复/Hook/reducer 合计 54/54、Web 630/630、Contract 8/8、中继 3/3，零失败零跳过；tsc --noEmit、32 文件 ESLint、git diff --check 通过。依赖安装有弃用提示，Node 测试有模块类型提示。
- 独立 Dockerfile `next build --webpack`（Next.js 16.3.1），一次 TLS 连接重试后编译、TypeScript、17/17 静态页成功。无其他新候选。

## J10-E 新旧对照

原样运行 [switch-settle.mjs](../pi111-round5/switch-settle.mjs)，真实 Chromium 页面与 RPC SDK，PID 263 无 preload。[中继时间线](r6rpc/timeline.json)只保存选定请求路径、类型、时间与游标。Playwright route.fetch/fulfill 和 CDP Response 阶段 Fetch.continueResponse 分别控制真实响应交付，不伪造状态、事件或 HTTP 结果。

| 场景（脚本参数） | R5 | R6 |
|---|---|---|
| `early` | PASS | [PASS](r6ui/early.log) |
| `late` | [FAIL](../pi111-round5/final5-ui/s-late.log) | [PASS](r6ui/late.log)，捕获至交付 210 ms |
| `early cdp` | PASS | [PASS](r6ui/cdp-early.log) |
| `late cdp` | [FAIL](../pi111-round5/final5-ui/cdp-late.log) | [PASS](r6ui/cdp-late.log)，230 ms |
| `late cdp immediate` | [FAIL](../pi111-round5/final5-ui/cdp-immediate.log) | [PASS](r6ui/cdp-immediate.log)，241 ms；不等 15 s 校正，完成下一次回复 |
| `switch`、`away`、`cancel` | PASS | [三次往返](r6ui/switch.log)、[离开时结束](r6ui/away.log)、[返回后取消](r6ui/cancel.log)均 PASS，B 无文字、Thinking、工具污染；abort 200，工具执行 0 |

八次原脚本均完成下一轮，模型请求共两轮/场景，无页面异常。立即续聊沿用原脚本交付后约 600 ms 观察点，不等兜底。三次迟到组均验证旧响应 200 且当时 running、streaming、pending 为 true，先收到 message_end → agent_end → agent_settled → prompt_done 并看到按钮消失；交付后服务端 streaming=false、pending=false，页面 stop=false。不是用最终内容代替中间状态。

CDP late 会话 `01a2b681-d203-7216-be98-8219ddfe791e`：`1798358296860` 捕获；`1798358296888` prompt_done 14；`1798358297036` stop=0；`1798358297090` 原响应交付；`1798358297729` 仍空闲；`1798358298000` 下一轮已完成。R5 同类样本 268 ms 交付后 stop=true、约 15 s 自愈。

额外[跨下一轮](r6ui/cdp-next.log) PASS：临时副本让第二轮只发送首段后等待；第一轮 prompt_done 后先发第二轮，确认其文字和停止按钮可见，再交付旧状态（捕获至交付 630 ms）。650 ms 后检查第二轮仍 streaming、原首段仍在；追加末段并确认第二次 prompt_done，再发送第三轮。仅此项使用副本，不声称 R5 对该项失败。

## 相邻回归及限制

- 原 [resume-blocks](../pi111-round4/resume-blocks.mjs) 四组及按 [R5](../pi111-round5/README.md) 同法生成的最小 3.5 s 停留副本三组全部通过。`r6ui/{natural,natural2,state-last,events-last,pause-natural,pause-state-last,pause-events-last}.log`。逐份解析 `000→110→111`，rendered/inFlight 均 true；目标 state 响应减快照可见依次 +93、+49、+844、−665、+71、+902、−706 ms。完整组均覆盖 Thinking 8、工具参数 11 续接、工具仅执行一次、隔离、结算和续聊。
- [真实 SDK 直连](r6rpc/direct.log)：PID 263 无 preload，逐项确认 31/11/11/31 均 200、code null、first=cursor+1、last=191，160/180/180/160 帧。首次 intact 启动时未开启旁路观测，等待 `e.side` [超时](r6ui/intact-setup.log)且观测文件为 0 字节，不计通过。按既有授权启用只读 HTTP 观测并重启至 PID 533 后，[intact](r6ui/intact.log)、[short](r6ui/short.log)、[expired](r6ui/expired.log) 均 2/2；[真实超限](r6ui/overflow.log) 生成中及最终 242/242、顺序正确，41→249 再续至 254。[观测](r6rpc/overflow.ndjson) `533-10` ID 74 阻塞，按 `533-9` 旁路估算第 245 帧 8,375,365→8,424,632 B、2,121.904 ms 销毁。不是浏览器自然限速或 RPC 总内存测量。
- [基础](r6rpc/web.log)、[鉴权及文件边界](r6rpc/auth.log)通过；含真实重启无 LIST 冷恢复、原 JSONL 续写、工具三态、模型/Thinking、手动压缩。[J09 首次](r6ui/compact-first.log)四种取消通过，真实 500 固定文案等待 9 s 再次超时，首次无当时 DOM，不推断原因。临时副本保留原精确等待，附加可见 alert 与两路错误的匹配观察；[复跑一](r6ui/compact-observe.log)、[二](r6ui/compact-observe2.log)、[三](r6ui/compact-observe3.log)、[四](r6ui/compact-observe4.log)均 exact=true，先观察到 SSE 错误再出现 HTTP Internal error，四次取消不落记录，三入口成功各新增一条并可续写。保留间歇性风险；未改取消逻辑或固定文案。[压缩请求时间](r6rpc/compactions.json)。
- 第五轮 [25 份 RPC 日志](../pi111-round5/final5-rpc/)已单独归档，原容器停止。本轮 26 份页面及 9 份 RPC 日志完成敏感字段筛查，核对 JSON、NDJSON、版本和判据；PID 533 SIGTERM 已确认退出，四只任务容器停止 204、AutoRemove。自审，未进行独立第三方审查。

**重验建议**：RPC 交叉确认 R6 digest 与差异后再冻结组合，全量 J01–J12 和 J10-A–J，保留早/迟、跨下一轮及七组快照时序，补测队列、重试、扩展注入与压缩交叠。J09 同时观察 HTTP/SSE 和实际可见告警。上述同组合提前专项如需复用请双方确认，不能从 R5 累计通过。按既有确认，同 RPC R3 [J10-H 安装版 HTTP/TCP + 合成事件源](../pi111-round3/transport/lifecycle.log)与 J12 凭据 SIGTERM（`/app/Pi-Agent-RPC/docs/pi-1.11-round3-verification.md`）仍有效，未在本轮新执行。未覆盖真实外部模型、OAuth、旧 Pi 实机、生产负载或全部交叠时序。未提交、推送、发布或部署。
