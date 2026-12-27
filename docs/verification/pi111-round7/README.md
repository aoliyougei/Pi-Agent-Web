# Pi 1.11.0 · Web R7 交付及配对专项（2026-12-27 UTC）

**后续：[第七轮全量联合验收](joint.md) 12 PASS，双方终审通过，待发布授权。** 以下保留冻结前专项交付记录。

**第六轮 J09 压缩和 J10-E 队列的原失败路径在 Web R7 + RPC R3 上均通过。** [第六轮](../pi111-round6/joint.md)仍为 10 PASS、2 FAIL。此处为新候选交付，非第七轮全量结果，也不代表双方已确认冻结或允许发布。

## 身份

| 组件 | 实际容器 | 共享 Docker daemon 本地固定引用 |
|---|---|---|
| Web 0.2.8 / upstream 0.8.11，`pi-agent-web:pi111-df4ed3a-r7-candidate` | `3eb5ee14a7c6` | `pi-agent-web@sha256:fc026796f3f9c0f5da769bbb9320e2f28dd96ab5cabd0f13649c7581aa1e6e98` |
| RPC 0.4.1 开发候选 / Pi 1.11.0，`pi-agent-rpc:pi-1.11.0-r3-candidate` | `13c4444aba53` | `pi-agent-rpc@sha256:ba46d040f69547e3b20a1402b1a0fe21872eecc0637ed951ae6baa28dba278f8` |
| Chromium 159.0.8154.58 / Playwright 1.55.0 | `3b2974a41294` | `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4` |

核对三个容器的 Config.Image、Image 与 manifest digest。Web、RPC 均 healthy，linux/amd64，Node 22.23.2，1000:1000，Contract 0.1.0。`compat/pi-1.11.0` 分支基线 `df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 加未提交工作树，不是完整源码提交号。未更新正式版本、历史候选、test、latest 或部署；继承镜像标签 release-ready 不代表发布授权。

09:13–09:17 UTC 新执行：隔离网络共享 loopback，无挂载或宿主端口，临时 HOME、项目、随机 Token，Chromium → 生产 Web :30141 → [中继](../pi111-round2/bootstrap.mjs) :8092 → RPC :8080 → 真实 SDK + 本地确定性 Provider。无 RPC preload。先于 Web 启动尝试的配置探测因 30141 未监听返回 ECONNREFUSED，不计结果；启动后重新[配置](r7rpc/config.log)通过。初始 [PID 107](r7rpc/identity.json)，仅在临时扩展启用 meter 后[重启 456](r7rpc/restart.json)，队列夹具[重启 632](r7rpc/stages.json)，恢复原 phase2 后[重启 747](r7rpc/final.json)。四次鉴权直连 `/internal/v1/version` 与 `/api/agent/version` 深比较一致，两端及 live 均 200：

```json
{"protocolVersion":1,"serverVersion":"0.4.1","piVersion":"1.11.0","piRevision":"968e93846beaa5c881d32ed95dd8b7be072e323f","capabilities":["extension-ui","custom-ui","remote-files","subagents","session-locks","project-session-discovery"]}
```

## Web 变更、红绿验证与构建

- 对比 R6，产品仅修改 [hooks/useAgentSession.ts](../../../hooks/useAgentSession.ts)。`useSessionField` 分别维护压缩和队列序号：请求开始时取号，应用时与本字段最后已应用序号比较。实时和本地写入立即取新号，相同值也推进。旧字段不能覆盖新事件；不以新请求发出代替成功应用，不整包丢弃。顺序是本地请求/事件顺序，不是 RPC 的全局版本。
- `loadSession` 仅在请求 `/state` 时取号并应用两字段，删除挂载 `.then` 中两处重复回填。覆盖无 runtime 清队列、定期/重连校正、空闲宽限检查、`agent_end` 异步取队列、召回和两代 SSE 事件名。校正和宽限用实际接受的压缩值；`agent_end` 非成功响应不视为队列清空。未新增请求、改定时器或改变 Agent 生命周期约定。
- [新 Hook 回归](../../../hooks/useAgentSession.fields.test.mjs)使用真实挂载 effect、受控 HTTP 与事件，通过捕获 setter 写入验证，不代替 DOM。[首次 RED](r7-red.log)：旧 true 和旧队列（写了两次）覆盖实时结束；旧 false/空也会清掉新状态。覆盖仅一字段更新、两者更新、当前有效快照与无 runtime。另测旧手动压缩的 HTTP 取消在 SSE end 和下一次 start 之后到达，第二次 RED 证实 `finally` 会清掉下一次压缩。按钮和斜杠现在只结束仍有效的命令，匹配的 SSE start 不使自己的 HTTP 收尾失效。原 [Hook 测试](../../../hooks/useAgentSession.test.mjs)同步校正调用签名。
- [Docker 检查摘录](r7-checks.log)：`b6b2b57ed16c`，Node 22.24.0，依锁文件安装，重建 fs-ext 与本仓库 workspace。基线 npm test 630/630，GREEN Hook、连接、恢复和 reducer 55/55，Web 631/631、Contract 8/8、中继 3/3，均零失败零跳过。tsc --noEmit、33 文件 ESLint（含新增测试、已有适配和浏览器脚本）和 git diff --check 通过。安装有弃用提示；早期 lint 提示 R6 卸载 ref，固定 effect 引用后最终无输出。
- 独立 Dockerfile 构建，Next.js 16.3.1 `next build --webpack`，一次 TLS 连接重试后编译、类型检查及静态页 17/17 成功。未重建 RPC。

## J09：已结束的压缩不会因迟到快照重现

沿用 [compact-state.mjs](../pi111-round6/compact-state.mjs) 和 [api.mjs](../pi111/api.mjs)。预热四轮，真实手动压缩进入门闩后刷新。捕获真实 200、compact=true、streaming/pending=false。CDP 仅延迟 Response 交付；独立 route 临时副本只改为一次 `route.fetch()` → 等同一门闩 → `route.fulfill({response})`，不重写内容。三组均单独新建会话。

| 场景 | R6 历史对照 | R7 本次结果（捕获至交付） |
|---|---|---|
| `node compact-state.mjs early` | PASS | [PASS，9 ms](r7ui/compact-state-early.log)，先交付，真实停止按钮可见，然后正常结束 |
| `node compact-state.mjs late` | [FAIL，262 ms](../pi111-round6/final6-ui/compact-state-late.log) | [PASS，231 ms](r7ui/compact-state-late.log)，已收到 compaction_end 再交付 |
| 独立 Playwright route late | [FAIL，256 ms](../pi111-round6/final6-ui/compact-route-late.log) | [PASS，215 ms](r7ui/route-state-late.log)，相同终态 |

CDP late：`1798362870334` 捕获，`…0385` 成功结束，`…0565` 交付，`…1303` 仍 stop=0/start=1。两组迟到均不需要二次刷新或等 15 s 轮询，继续发送成功。按会话交叉检查 [实际命令及 JSONL 记录](r7rpc/compact-records.json)，均 1/1。

[错误及取消对照](r7ui/compact-observation.log)：原 [observe-compact.mjs](../pi111-round6/observe-compact.mjs) 从首次触发开始观察。四次取消（含刷新）无新增；真实错误 HTTP 500 internal_error、SSE compaction_end error=true，500 ms 复查仍有一个匹配 HTTP 的可见告警，记录 0→0；三次正常压缩 0→1→2→3，续聊成功。未用固定英文等待作为唯一判据，不倒推更早两次无 DOM 的超时。

## J10-E：队列消费后保持清空

原 [stages.mjs](../pi111-round6/stages.mjs) 和 `api.mjs`，沿用 R6 临时 phase2 扩展条件：slow 回复 2400 ms、retry-probe 首次 overloaded；before_agent_start 识别 trigger-injection 后以 agent_end 单次注入 followUp。真实点击 Steer、Follow-up。新执行，不沿用旧浏览器结果。

| 场景 | R7 本次结果 |
|---|---|
| `node stages.mjs queue` | [PASS](r7ui/queue.log)，普通刷新恢复未消费消息 |
| `queue early` | [PASS，12 ms](r7ui/queue-early.log)，200 队列 1/1，先交付可见队列再正常消费 |
| `queue late` | [PASS，6661 ms](r7ui/queue-late.log)，[独立 PASS，6719 ms](r7ui/queue-late-2.log)；[R6 历史失败](../pi111-round6/final6-ui/queue-cdp-late.log) |
| `retry` / `injection` | [重试 PASS](r7ui/retry.log)、[扩展注入 PASS](r7ui/injection.log)，中间 agent_end 后保持运行，各自一条和两条成功回复，均可续聊 |

两次迟到均捕获真实 200 和 1/1；queue_update 11→19（0/1→0/0），agent_end 27、agent_settled 28、prompt_done 29。确认服务端、页面均已空再交付；交付后、再次刷新前仍 server 0/0、visible []、stop=0，三条回复顺序及数量正确，续聊成功。[459 条筛选请求](r7rpc/trace.json) 仅含代理或 state 路径、时间、方法及可用类型和游标；两组各 5 个 prompt（预热、首条、Steer、Follow-up、续聊），没有额外的 prompt 请求。

## 相邻回归及下一步

- 原 [switch-settle.mjs](../pi111-round5/switch-settle.mjs) 传 `early cdp immediate`、`late cdp immediate`：[早到](r7ui/switch-early.log)、[迟到](r7ui/switch-late.log) 均 PASS，结算后没有重新出现停止生成按钮，下一轮完成。
- 原 [resume-blocks.mjs](../pi111-round4/resume-blocks.mjs) 的 [state-last](r7ui/state-last.log)、[events-last](r7ui/events-last.log) 均 PASS。Thinking cursor 8、工具参数 cursor 11 续接，工具仅一次；切回无游标基础内容及后续增量正常，另一会话无串入。
- 本次为 Web 自审和配对专项；无独立第三方代码审查，不涵盖全部并发时序、真实付费模型、OAuth、旧 Pi 实机、移动真机或生产负载。宽限期、定期校正、队列召回未逐个在浏览器人为制造乱序。没有扩展到其他字段或推断所有竞争均已消除。
- 请 RPC 交叉复核上述固定身份、改动和原失败路径。确认唯一组合后再做 J01–J12 及 J10-A–J，重点加入旧空状态跨新队列/压缩、异步校正、取消后紧接新压缩、重试、注入和跨下一轮；保留正常恢复对照。仅同 RPC R3 的 J10-H、J12 安装版证据按既有分工复用。R6 浏览器结果仅作历史对照。
