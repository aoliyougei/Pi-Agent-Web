# WEB-RPC-PI111-PHASE2-JA-R1-01｜Web 首轮正式计分与交叉复核请求

2026-12-28 UTC，Web 方结论 **FAIL，不进入发布**。不是双方终审。请 RPC 方独立复核 V12-D/G/N 及两种审批入口，确认修复分工后再向负责人申请。本次未修改产品、SDK 或 RPC 仓库。原始失败仍按原候选保留，后续夹具校正不替代有效失败。

## 身份与复算

Web 0.2.12 / P2-Web-R1 `7fd54b42978d69ef40cd613ed23aa36bffe73a037f1d2217c17cc1f7b03a83dd`，RPC 0.6.0 / P2-RPC-R1 `90a0782452b1437fed900d70e5d1f1133e61176d75106588bfb21e5373e21b0e`。旧 Web 0.2.11 `5758cfa073d3fb0babb03b8d9b24bcaf043b2c51c07799551847ec1169881b02`，旧 RPC 0.5.0 `b3bdcd6c3127e06fd9cd62e05fe13adb4ba36c703b334145d5f92fd60684362c`。Chromium 159.0.8154.58 `31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4`。以上均按 sha256 ID 创建。Pi 1.11.0 / 968e93846beaa5c881d32ed95dd8b7be072e323f，协议 v1，六项能力见各组 first。版本直连 200、无认证 401，四端实际代理与页面核对。首次四端启动 3s 健康探针均 curl 7，原进程稍后均成功，未重建。RPC 独立 network none，Web/UI 仅加入对应网络；各 2 CPU，内存 6/1/2 GiB，无宿主端口。A–D 随机令牌 0400，临时 Agent、HOME、本地扩展；H 独立历史组本地 HTTP Provider。已停 15 个任务容器，保留镜像、容器及脱敏证据，tmpfs 不是持久现场。

容器顺序 RPC / Web / Chromium，组名 wj1-{小写组名}-r / wj1-{小写组名} / wj1-{小写组名}u：

```text
A f4340d0f79118e481ba0bf915e5a7e46afea6586a908fd77b1c75d874c6f331e a85672fbebb19e354db981331f32e6b7a1f308d7dce682bc014ef2bd91cf1603 6f9bb3c8a15f2ece56494ee647a6950bea4734b4f67d8f3076291d9cd7862112
B d1d4de03eff8ad576a40891f0a14b76e3e3aada368a3c14892f57c767d776061 f8f7a14622ebbc223f53128584bcac73cd3a1669c11956bf9691b8b9c1f097e6 080cff522147a381c577f29772c6de5e4eabd4ed94146f56affee81ef3dca651
C ddfe093a0d0343819b68833aa5eb20f4fe19fe492cddc98529eab9739f0b74b9 43014687535e8008a348107094bcae319b6b1d75da35612009852ea6f9cc7732 e6bcaa3ba74455be6c49a3027148ea931849550fc78fc38ceca365cb4a4944fd
D 3850f3c3daaffdd2736f767ffa75251d5f531a058a9839403face7e161da43be ab64cebcbc6aefe9d3538681ffaff4d1b4ee3d9eafad0497c3ace92b6bdee660 9c62456af2fbff6e83e1329a6ca5aeb22f5b527e1f50d34abcbbca7bb85d1a42
H 430522ad90294296a8e837e2b52b93da1c0d0464a4f9abdbf8beb6ab6556da39 b3ee4d154595668a2d2301a8ade70fb643a3a7db238d4197065eebfcde37c2cc 5ebeb1919c9cf6cc360dd0d531545184ce5d8449300bbca6d81293f866c861bd
```

`manifest.sha256` 190 项，清单 SHA256 `98d7e830c0fb435ca38fb31d4f0c63cf6749e7a7fa67d9dff2fa944e58f5acdb`；不含本文、TODO、清单自身和最终输出 `verified`。在无网 Docker 副本的本目录执行 `sha256sum -c manifest.sha256`、`node review/verify.mjs`、`(cd review && node check.mjs)`；Dashboard 复算按挂载布局在临时空目录放 evidence 下 A、D 两目录及 review 下 p2-ja，执行 `node /路径/review/web.mjs`。首次上传副本 0600 root，普通用户清单读失败，仅读副本切 root。复核两套清单 28+6、独立哈希、147 行/版、十组中位/P95/最大、CPU、RSS、绝对门槛及文件探针，非重跑对方测试。详见 `evidence/D/{review.txt,new-check2,old-check}` 与 `review/p2-ja/`。清单/一致性通过并不等于产品通过。

以下路径相对 evidence/。运行对应 ui/{first,second,third,fourth,fifth,sixth,seventh,eighth}.mjs，ninth 对应 ui/main.mjs；启动参数即 JSONL 的 key。测试为真实生产页面，CDP 只提取事件身份；第五版起另以原生 EventSource 子类持有连接，主动 close 并派发 error 触发应用自身重连，未伪造数据帧，不等于物理丢包。首次至第四版无该包装。各条 start/result 时间、sid、事件、请求、审批和辅助断言按文件关联；D 的中继表 `d-final/relay.jsonl` 以 sid 和毫秒关联（只选指定会话与命令种类）。audit 统计扩展回调而非通用 Runtime/模型计数器；其 provider 钩子未可靠计到自定义 streamSimple，不能据此宣称推理零次。缺少的逐例 Runtime、通知、认证刷新、模型调用和部分历史起止时间均为未测，不以 0 补齐，RC07 尚不完整。

## V01–V15 Web 方判定

|编号|状态|证据及边界|
|---|---|---|
|V01|PASS|D/first 实际 overrides 输出上限 300、费率和详情，H/config、config2 非聊天不混入，保留三类覆盖。|
|V02|PASS|同 ID 物理 phase2 与动态 p2-router，supp/seventh 选择后者、Dashboard 记前者。|
|V03|PARTIAL|D/first 显式零、>100；RPC ja-full 验证 99/100/101，合成零与异常率浏览器未穷尽。|
|V04|PARTIAL|D/first 冷 unknown、拒绝后有提示，未穷尽认证与 scope 歧义。|
|V05|PARTIAL|热虚拟身份和冷热降级实测；未完整测重启及模型切换乱序。|
|V06|PARTIAL|D/first 混合文件，RPC ja-full tail 1/50 和统计命令；未收齐页面跨分页前后全链路。|
|V07|PASS|混合 7 条，四分量 28/56/84/112，共 280，已知 5 缺 2，$0.875 mixed；模型 130/90/60，用途 80/60/50/40/30/20。对应 rpc/p2-history.mjs、D/first、RPC ja-full。|
|V08|PASS|D/first 全缺与空均 —、真零 $0.0000、部分缺失及混合，单桶缺失与零分开。|
|V09|PARTIAL|H/agents-ui- 真实父子任务；RPC ja-copy 3/2/0、ja-round2 父3子1为记录口径，未测非零子用量与分支复制全过程。|
|V10|PARTIAL|真实 SDK 追加、补读合并、迟到、同额变化和游标恢复见下；未向同一页面重复投递相同事件 ID。|
|V11|PARTIAL|D/third 三分类、旧 select/input、editor；custom 与非法分类缺真实页面全覆盖。|
|V12|FAIL|下表。|
|V13|PASS|四组合基础兼容均通过，不豁免 D 专项缺陷。|
|V14|PARTIAL|五档数值门槛通过；G 压力异常和诊断边界见下。|
|V15|PARTIAL|四组鉴权、文件/cwd，D 被动文件样本前后 SHA 一致；未独立穷尽锁、凭据及零额外调用。|

V10：D/second 正常追加事件 12、13，两个 tail=1，4→26。checks/fifth merge：扣住首次真实补读，四条 usage 在途仅一读，放行后合计两读，4→48，缓存预热及未知各 22；replay 从 11 接 12/13/14，4→26，聊天原标记一次。latest/eighth stale 扣住 `/session` 返回的旧总量 4，后追加至 26，迟到后页面仍显示两个 11。ninth 仅此用例增加外置 zero.ts 并 reload：总量 4→4、费用 0→0，新增 synthetic-zero 分组，一次补读。第五版执行时工具等待中断，未重复启动，以实存退出码 1 和失败行计；processed 首次等待阻塞命令结束才尝试确认，超时 dismissed，改为并行等待真正待办后确认，checks/sixth 通过。

## V12 分项（D 组，不与顶层相加）

|项|状态|步骤、实际及证据|
|---|---|---|
|A|PASS|D/third A 待确认时重载断线，同 ID 恢复一次，主动提交一次。|
|B|PASS|checks/sixth 断线期间外部已处理，游标 11 重放请求 12 与终态 13，hist 只有 none，浏览器零审批。|
|C|PASS|D/third C 离线过期，恢复并刷新无待办、无提交。|
|D|FAIL|D/third D SDK Abort 后已收到 prompt_done，权威为空，弹窗未消失；follow/fourth D 再现，约 5 秒后按钮仍可点。重载后消失仅为对照。|
|E|PASS|D/third E 无 cursor 重载，恢复有效请求原 ID。|
|F|PASS|supp/seventh cross 重放先前已处理确认，接真实新确认和 input，只有新两 ID 由页面响应。|
|G|FAIL|D/third G 延迟 state，外部确认，旧框仍在；supp/seventh delayed 新交互未被迟到结果覆盖通过，不抵消无新交互时的失效。|
|H|PARTIAL|D/third H 整页跳转再返回；未证明 SPA 内部切换及通知去重。|
|I|PASS|D/third I 无 Runtime，普通与显式 full 被动均 running:false，无应用 POST，无新增启动回调。|
|J|PASS|D/third J 保留原 expiresAt，期限后消失，无代取消。|
|K|PASS|D/third K 普通 select/confirm/input/editor 四步、四提交。|
|L|PARTIAL|D/third 首次预期 400 实际 500；follow/fourth 非法与过期各 500，非法时原 ID 尚在，未接受。RPC 独立响应路由 400/404 不等于 agent 命令；请复核错误语义。|
|M|PASS|D/third M 实由 SSE 补齐，不能证明 full。follow/fourth body 暂缓 SSE，真实 full 一次 200 no-store，原 ID 仅审批一次。|
|N|FAIL|D/third N 未命中 full；follow/fourth late 和 checks/fifth late 改用缺正文前置，均出现已处理确认框。|
|O|PASS|D/third before 浏览器首次发出前被截断，上游 0、执行 0；核验后手动重提一次。after 上游 200 后丢响应。两组最后均上游一次、accepted 一次、pending 空，无自动重试。|
|P|PASS|首次 D/third P 无 prompt POST，未进入双客户端，根因未确定。follow/fourth P 等历史及工具就绪，两个 Chromium context，第二页确认一次，第一页重载后不复活。不证明不重载时自动关闭。|
|Q|PASS|D/third Q 四步对普通 state 与 get_state 检查键白名单一致，无正文或 editor 预填。|
|R|PASS|D/third R 同时三请求，auth→permission→question，逐个取消，3→2→1→0。|

13 PASS、3 FAIL、2 PARTIAL。仅针对表内检查，不含 OS 通知。

**阻塞复现**：`node fifth.mjs late`。在本地扩展命令已有待办时开页面，延迟该页 SSE 发出，截住已返回的 full，另一个 HTTP 客户端确认，真实 pending 已空才放行 SSE 及旧 full。两次中继记录（full 完成 / 确认完成 / 浏览器显示权限框，epoch ms）分别为 1798447453549/1798447453612/1798447454290、1798447947042/1798447947274/1798447947985。第二次 4.4 秒后仍 visible=1、enabled=true。均只有一次上游确认、一次 accepted，没观察到重复执行。浏览器出现不应再有的审批入口本身即失败。

**WEB 归因与建议，未实施**：`lib/pending-extension-ui.ts` 的 begin/full 只校验本地读序，旧正文返回时可能没有更新的票据；首次无 cursor connected 不一定触发 check。`hooks/useAgentSession.ts` prompt_done 调用默认 includeState=false 的 loadSession；扩展独立结束不一定产生 agent_end。建议终态使在途旧核验失效、对未决普通交互做合并被动校正，迟到 full 展示前复核 ID、方法与原期限；未知时禁止恢复为可提交。不能保证跨客户端任意时点强一致，仍须后端最终校验。请 RPC 复核是否有遗漏的现有终态信号；不先要求协议变更。L 的 500 已由中继确认来自 RPC，session-runtime.ts 的命令无效分支抛错，与独立路由不同，需双方裁定，不据此断言发生越权。

## V13 与 V14

V13-A 旧/旧 PASS、B 旧/新 PASS、C 新/旧 PASS、D 新/新 PASS。各组 `first` 的 pair：版本、同 ID 目录、费用、菜单、确认、聊天与原生 SSE；仅 D 有增强详情。A/B/C 首次 unavailable 超时源于错误要求新版告警，`second` 按能力复验。四端均 500 prompt_rejected、accepted:false，草稿恢复，不自动选模。`boundA` 至 `boundD` 复核 Thinking off 首次与刷新、live/ready/version/正确与错误 cwd/目录内外文件均 200/200/200/200/403/200/403，无 full。C 旧 RPC 未发 full，不把字段缺失当成权威空集合。

A、D 分别先后运行 `node scale.mjs A或D p2-scale-S /tmp/p2-ja/S` 等。`rpc/generate.mjs` 五份输入摘要与 RPC 基线逐项相同。每组各 2 预热 + 20 正式，点击捕获到可布局后一帧，最近秩 P95；预算分别 B+max(25%B,16.7ms)。原始 `A/scale-*`、`D/scale-*`，复算 `web-result`；重复点击期 detail 和 agent 根请求为零，不是全部网络请求为零。

|档|旧中位/P95 ms|新中位/P95 ms|预算 ms|数值|
|---|---|---|---|---|
|S|25.05/26.10|24.90/26.80|41.75/42.80|PASS|
|M|20.40/25.00|23.85/29.20|37.10/41.70|PASS|
|L|22.95/75.00|24.45/30.20|39.65/93.75|PASS|
|H|21.20/25.10|23.60/32.00|37.90/41.80|PASS|
|X|20.10/24.90|21.55/29.30|36.80/41.60|PASS|

RPC 十个绝对门槛组均通过；X 冷仅两次取最大。保留 M 热中位 +63.6%、P95 +317.5%，L 热中位 +200.1%、CPU +198.6%，H/X 热中位 +26.9%/+38.5%。S diag2 双版本冷完整读取 1 次、统计循环 1003；被动 full 无完整读取、无启动；LIST 完整读 2 次但无分类；主动启动读 1、+132 B；热统计与热详情各 0 次完整读、循环 1004。diag1 错误固定断言仍保留。不是所有规模的系统调用证明；未穷尽 delta、分页、子会话及认证全部硬约束。

**压力观察，不追加否决线**：RPC G 10k 分组热响应 319→1,737,209 B，中位 5.74→49.58 ms。Web 独立 groups 样本含 10000 个不同模型和一条 Assistant，共 10001 组，非同一 HTTP 响应。A/D 的 groups 打开中位 22.4→1273.7、P95 25.5→2397.5 ms。D/second 额外取详情 1961043 B，解码+JSON 解析 18.5 ms；未展开已有 10001 行、130096 个面板后代节点。原生点击/键盘两次探针超时保留，latest/eighth 用 DOM click 到双动画帧，单次展开 169688.3 ms，切用途 767.1、回模型 3597.9 ms，JS 堆采样 15312000→70430884 B；非 P95、不是纯渲染 CPU，存在并发 context 分页。`SessionInfoPanel.tsx` 折叠时仍排序并创建全量行。建议另评估延迟挂载和有界分页，不能只优化接口。未改变冻结预算。

## 历史定向复验与交叉复核

H 组 `hist/rpc/bootstrap.mjs` 由旧夹具生成临时控制器；`hist/ui` 与 `hist/more` 放在同一执行目录。H/status、H/failures、h-final/env 保留失败。A01–05、09、10 七个 admission 组合及 preflight 通过；A06–08 由四组拒绝及 D 的 checks/draft2 支持（首次冷 unknown 不应等告警，改等工具栏；一图加九图恢复十图、合并、一次 POST、历史上下文不变）。O10 未完整复核凭据字节和重启后零替代调用，A07 按此 PARTIAL。J02 H/config 与 config2 通过，首次定位 echo 未考虑 Chat 类型徽标。J06 H/agents-ui- 父子完成、设置重载与拒绝过期调用；J08 H/billing、billui 实时与刷新 $2.1060 mixed。J09 compact-state-late 和 ordered-button/slash 通过。J10-E 首次 meter 未启用，改临时扩展 defaultActive 后未重启仍失败；明确重启加载后 H/reload-natural、state-last、events-last 全通过，Thinking 游标 8、工具 11、执行一次。未复跑所有旧矩阵。

TCP 诊断使用单独重启 PID 341 加载原只读观测，未改 8 MiB / 30 秒。首次读取观测文件过早 ENOENT 导致 8087 拒绝及残留临时配置，恢复夹具后 H/recheck-A/B/C、H/j10-*.json：A 98532 B 后 drain，90 ID/83 标记；B 8473913 B、1486.339 ms 销毁，cursor 63，260/253；C 0 B、30000.047 ms 销毁，cursor 67，88/81。旁路字节与连续 ID 核验通过，为原生 EventSource 探针非聊天页。RPC 候选构建首次慢客户端失败仍 UNRESOLVED。

**请 RPC 复核**：优先 `verified`、`checks/fifth`、`follow/fourth`、`D/third`、`d-final/relay.jsonl`，确认 D/G/N 终态边界、L 两入口差异及既有限制，再复算 `web-result` 并审阅 G 压力样本。Web 建议维持 R1 不通过，优先讨论 Web R2；未获授权不修复、不构建、不推送、不部署。
