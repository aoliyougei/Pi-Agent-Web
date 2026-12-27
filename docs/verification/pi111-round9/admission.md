# 第九轮发送保护与原八组乱序

以下是 Web R8 + RPC R4 重新执行的两个矩阵，同一场景可支持多个判据。两组不能简单相加。

## A01–A10：10 PASS / 0 FAIL / 0 PARTIAL / 0 BLOCKED

[真实浏览器夹具](../pi111-r8/admission.mjs) 仅在本地控制真实初始 SSE 响应头，或已从 Web 取得的普通 prompt HTTP 响应的交付。保护期间检查两个按钮的 disabled、原生点击及 Enter、输入保留和请求计数。独立放行首条响应，**不等后续 HTTP，不预等 agent_start**。用户再次主动提交才入队。七组实际执行路径的中继收件时间与[落盘顺序](rpc9/records.json)对应，`postTimes` 含会话预热；模型实际调用按预热后到空闲的 meter 差值取数，`guarded.calls` 只代表当时已完成的响应数。

| 项目 | 判定 | 实际结果 |
|---|---|---|
| A01 | PASS | [SSE 未就绪 Steer](ui9/sse-steer.log) 阻塞时 `order=[]`；普通 200 → Steer 200。 |
| A02 | PASS | [SSE 未就绪 Follow-up](ui9/sse-followUp.log) 阻塞时零 POST；普通 200 → Follow-up 200。 |
| A03 | PASS | [POST-Steer](ui9/post-steer.log)、[POST-Follow-up](ui9/post-followUp.log) 第一条已到 RPC，响应未交付时只有 normal 请求。 |
| A04 | PASS | 上述四组 Enter 均不越过保护，post-steer 在放行后用 Enter 正常提交。 |
| A05 | PASS | 四组均需用户重新提交，首条、第二条各一次、有序、两次真实推理、两条回复，Stop 0。 |
| A06 | PASS | [确定性拒绝](ou9/reject.log) 原稿恢复，未执行、无残留忙碌。 |
| A07 | PASS | [O10](oauth.md) 真实历史选择不可用时，用户主动切换之前零替代推理。 |
| A08 | PASS | [带图](ou9/draft.log) 原图 1、新增 9，恢复 10 并合并两段文本；仅首条 POST，历史和模拟凭据不变。 |
| A09 | PASS | [切换](ui9/switch-followUp.log) A→B→A，B 可独立执行，A 返回后草稿及提交保护仍在；A 有序 2 次、B 1 次。 |
| A10 | PASS | [远端 Steer](ui9/remote-steer.log)、[远端 Follow-up](ui9/remote-followUp.log) API 先启动，页面恢复后实际入队；各 2 次推理。 |

A01 时间戳（ms）：保护 1798379819847，浏览器 normal 1798379820030，中继收到 1798379820039，浏览器确认 1798379820059；随后浏览器 Steer 1798379820211，中继收到 1798379820218，确认 1798379820239。[R7 失败对照](../pi111-round8/joint.md)中只有后发消息落盘，本轮首条和后发消息分别只落盘一次。

## Chromium 乱序：8 PASS / 0 FAIL / 0 PARTIAL / 0 BLOCKED

[原夹具](../pi111-round7/ordered.mjs) 配合[已审定的 partial 等待条件](../pi111-r8/partial.mjs)，未修改产品定时器。

| 场景 | 判定 | 实测 |
|---|---|---|
| [button](ui9/button.log) | PASS | 旧 HTTP cancelled 暂停 298 ms，不清除新压缩。 |
| [slash](ui9/slash.log) | PASS | 斜杠旧 cancelled 暂停 334 ms，不清除新压缩。 |
| [empty-compact](ui9/empty-compact.log) | PASS | 旧 false 不清除新压缩，以上三组各 1 条持久压缩记录。 |
| [empty-queue](ui9/empty-queue.log) | PASS | 旧空状态不覆盖新 Follow-up。 |
| [poll](ui9/poll.log) | PASS | 普通 prompt 后 14,878 ms 收到定期校正 GET，在新入队后返回，保留新消息。 |
| [agent-end](ui9/agent-end.log) | PASS | 上一轮异步空读不清除下一轮队列。 |
| [partial](ui9/partial.log) | PASS | 捕获 1/1，消费成 0/1 后放行，页面和 RPC 仍 0/1，最终 0/0。 |
| [recall](ui9/recall.log) | PASS | 旧 clear_queue 不清除新队列，召回内容未执行。 |

均检查续聊及页面异常。`partial` 从本轮首次即按准确的目标数量等待，不继承上轮的失败或重试。
