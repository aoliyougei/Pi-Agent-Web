# Web R8：首条消息发送顺序修复及固定候选

2026-12-27 UTC。双方已确认[第八轮 R7 + R4](../pi111-round8/joint.md#admission)未通过，OAuth 14/14，唯一产品阻塞为 J10-E 首条普通消息被后发请求抢先执行。本次是 **Web 主导的工程及真实定向复验，不是第九轮全量联合终审**。A01–A10 全部通过；八组指定乱序和三组快照对照均通过，保留失败尝试。等待 RPC 复核候选，暂停发布。

## 候选

- `pi-agent-web:pi111-df4ed3a-r8-candidate` = `pi-agent-web@sha256:236b028032dc02a79b003645d6ccdc91e5195aa672ea0ca3e012031cfdd48f2c`，0.2.9 / upstream 0.8.11。
- `pi-agent-rpc:pi-1.11.0-r4-candidate` = `pi-agent-rpc@sha256:b3bdcd6c3127e06fd9cd62e05fe13adb4ba36c703b334145d5f92fd60684362c`，0.5.0 / Pi 1.11.0，官方基线 revision `968e93846beaa5c881d32ed95dd8b7be072e323f`，R4 含合规适配。双方 Contract 0.1.0、HTTP/SSE v1。
- `web-j111-chromium@sha256:31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4`，Chromium 159.0.8154.58。按本地共享 daemon digest 创建，产品 Node 22.23.2，linux/amd64，1000:1000。两组各自独立 network none，共享组内 loopback，无宿主端口、挂载、外部账号、生产数据或付费模型。
- 13:30–13:36，发送专项 Web `cafadb847a4b`、RPC `7abb28855e34`、Chromium `9a329a343fa0`，PID [71](r8rpc/identity.json) → [383](r8rpc/restart.json)；OAuth Web `acbb97172518`、RPC `a5aa3d8bbc75`、Chromium `237cfd4a4fa8`，[身份](r8o/identity.json)、[控制器](r8o/controller.log)。上述三个身份检查点鉴权直连与代理深比较一致，live/ready 200。RPC 最终 PID 383 和 193 均 SIGTERM 退出；六只专项容器、两只检查容器已停止 AutoRemove。
- 验证 R8、R7、原发布准备镜像、RPC R4 的 Image ID / RepoDigest / OCI descriptor。**同号不等于同镜像**：原 `pi-agent-web:0.2.9` 仍是 `sha256:8396a22780bef1fdb5e180fbb54ad0b385e43ee7caedf9f603b403eca11428dc`，未覆盖。R8 只打候选标签，继承版本及 release-ready 标签不代表授权或正式发布。

## 变更及工程验证

基于 compat/pi-1.11.0、`df4ed3afea2c1a0752d3a5b5e58b998c50cda2ab` 加工作树改动，非完整适配提交。用 R7 编译前层 `1e2d23c4fec3` 比较[构建文件范围](compare/scope.json)：688→689，无删除；三份版本文件是既有发布准备差异。本轮新增一份 Hook 测试，产品仅三处：

- `hooks/useAgentSession.ts`：以草稿键和已分配 session ID 标记本页普通 prompt 提交中，保存的只是预留图片数量。同步检查正常和 streaming 共用发送路径；切换 A→B→A 仍可看到 A 的未决状态。无本地请求的远端运行不受限。确定拒绝复用恢复和校正；传输不确定复用既有结算等待，不自动重发。未新增轮询、超时、SSE 或 RPC 字段。
- `components/ChatWindow.tsx` 传递提交状态；`components/ChatInput.tsx` 保持可编辑，按钮和键盘提交在清空草稿之前拦截。未确认的第二次操作不会自动发送，确认后须用户再提交。按 10 图既有限制为可能被拒绝的首条附件预留位置。
- [RED](checks/admission-red.log)：已有和新建会话均在 SSE 就绪前实际发出 Steer，预期无 POST。新增 [Hook 测试](../../../hooks/useAgentSession.admission.test.mjs) 另含 SSE 失败、确定拒绝和 HTTP 结果不确定。新建会话 ID 分配前后及网络错误为 Hook 层验证，不冒充真实浏览器网络故障。
- [Docker 结果](checks/tests.log)：基线 631/631，新增测试 5/5，全量 636/636，Contract 8/8，中继 3/3；tsc --noEmit、产品及新增测试 ESLint、三个专项脚本 ESLint 通过。独立 Dockerfile 构建 Next.js 16.3.1 webpack，TLS 连接中断一次自动重试后成功，类型检查及静态页 17/17。未提交、推送或部署。

## A01–A10 实测

[新夹具](admission.mjs) 与 [api.mjs](../pi111/api.mjs) 同目录，沿用 [bootstrap](../pi111-round2/bootstrap.mjs) 和本地 joint HTTP Provider。`node admission.mjs sse|post|remote|switch steer|followUp` 每次选择一种场景及行为，外层 45 秒。SSE 仅暂停首次真实响应头；post 仅暂停真实普通请求响应的浏览器交付。先尝试原生 disabled 点击和 Enter，检查输入、请求数量；**独立放行首条**，不等第二条，不预等 agent_start。普通请求获确认后手动发送并检查真实队列，再释放模型响应。

| 编号 | 结论 | 实际断言与证据 |
|---|---|---|
| A01 | PASS | [SSE 未就绪 Steer](r8ui/sse-steer.log)：阻塞时零 POST，之后 normal 200 → steer 200。 |
| A02 | PASS | [SSE 未就绪 Follow-up](r8ui/sse-followUp.log)：零 POST，之后 normal 200 → followUp 200。 |
| A03 | PASS | 普通请求已到 RPC、浏览器尚未收到确认，[Steer](r8ui/post-steer.log) 和 [Follow-up](r8ui/post-followUp.log) 均无提前提交。 |
| A04 | PASS | 上述四组 Enter 均未清空输入；post-steer 放行后 Enter 正常入队。 |
| A05 | PASS | 用户重新提交才发送；[RPC 收到时间及 JSONL](r8rpc/records.json) 顺序 first→second，各两条用户记录及两次真实回复，最终 Stop 0。 |
| A06 | PASS | [确定拒绝](r8ou/reject.log) 原稿恢复、UI 可见告警、无虚假回复。 |
| A07 | PASS | 下述 O10 正向对照、拒绝、重启、主动恢复，拒绝阶段零调用。 |
| A08 | PASS | [带图拒绝](r8ou/draft.log)：原图 1 + 新图 9，原文与新草稿按顺序合并，Enter 未提交第二条，仅一次 prompt、零替代推理。 |
| A09 | PASS | [A→B→A](r8ui/switch-followUp.log)：A 未确认，B 可独立运行；返回 A 草稿仍在，继续保护至确认，共三次推理（B 一次）。 |
| A10 | PASS | [远端 Steer](r8ui/remote-steer.log)、[远端 Follow-up](r8ui/remote-followUp.log)：API 先启动运行，浏览器恢复后直接允许入队。 |

七组正常路径的中继时间与 JSONL 摘要逐项交叉核对。`postTimes` 包含第一条预热；实际断言排除预热。`guarded.calls` 取自 Provider 完成响应时写入的 meter，不能推断此刻尚未收到推理请求；最终次数以放行并空闲后的差值为准。R7 [早发 Steer](../pi111-round8/ui8/admit-early-steer.log) 和 [早发 Follow-up](../pi111-round8/ui8/admit-early-followUp.log) 均只有第二条落盘，原 RED 夹具未修改。

### O10 回归

沿用 [R4 控制夹具](../pi111-round8/oauth-rpc.mjs)、[页面夹具](../pi111-round8/oauth-ui.mjs)，另加 [拒绝与并行输入](reject-draft.mjs)。历史 `google-ai-ultra/gemini-helium`，可用 `local/echo`。PID 64 正向调用 1 后清零；[80 有默认](r8ou/reject.log)、[159 无可用](r8ou/empty.log)、[174 恢复默认](r8ou/available.log) 均 `prompt_rejected`、`accepted:false`，模型调用 0、set_model 0、JSONL 及模拟凭据字节不变。另测 steer、follow_up、compact 400 和 auto-name 500，均未调用替代模型。[显式选择](r8ou/switch.log) 一次 set_model 后仍 0，主动发送成功后 1；[193 冷恢复](r8ou/restart.log) 无 LIST，保留用户选择、计数不增加。

## 已有保护复验及失败归因

[原八组](../pi111-round7/ordered.mjs)：[按钮](r8ui/button.log)、[斜杠](r8ui/slash.log)、[旧 false](r8ui/empty-compact.log)、[旧空队列](r8ui/empty-queue.log)、[周期校正](r8ui/poll.log)、[agent-end](r8ui/agent-end.log)、[部分消费](r8ui/partial-final.log)、[召回](r8ui/recall.log) 8/8。仅临时 phase2 slow=3000 ms。三组压缩各一条落盘。部分消费未预等 agent_start，旧 1/1 交付时已为 0/1，交付后仍 0/1，最终 0/0。

- [首次 partial](r8ui/partial.log) 失败：夹具等待任意非零队列，已显示 1 即提前读取；[中继](r8rpc/partial-trace.json) 在 1798378286562 收到 get_state，比第二次排队 POST 早 2 ms，稍后 SSE ID 7 与 DOM 均已为 2，JSONL 三条顺序正确。与 R7 缺首条不同。调整临时夹具仅等待目标可见数。[首次生成](r8ui/partial-counted.log) 因 JS replace 特殊替换符语法错误，未运行产品；改为函数替换，[复验脚本](partial.mjs) 通过。两次失败不计通过。
- 临时 meter 启用后真实重启；[自然](resume/natural.log)、[状态后到](resume/state-last.log)、[事件后到](resume/events-last.log) 三次均恢复 Thinking cursor 8、工具 11、执行一次，切换后无游标快照与增量在途正确、最终一次、可续聊。

## 边界及下一步

保护限于同一页面实例，非跨标签页互斥或刷新后的持久发送队列。未验证永久悬挂的 HTTP、全部丢包时序、真实外部模型或移动真机。自审非独立第三方审计。建议固定上述 R8/R4，完整重跑 O01–14、J01–12、J10-A–J、八组乱序及 A01–10；仅按约定复用[同 R4 工程证据](../pi111-round8/reuse.md)。候选、原发布准备镜像和将来的正式镜像分别记录，不能自动继承结论。
