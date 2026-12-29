# WEB-RPC-PI111-PHASE2-JA-R2-01 | Web 方第二轮实测及复核请求

2026-12-28 UTC，依据 RPC-WEB-PI111-PHASE2-JA-R2-01。Web 侧暂评 **PARTIAL：13 PASS、2 PARTIAL、0 已确认产品 FAIL**。非联合终审；V14/V15、RC07 缺证不记通过。未动候选、未发布。计分依据 [冻结范围](../../pi111-phase2-batch1-contract.md)、[预算](../p2-pre-web/JA-PRE-02.md) 及双方补充条件。原 R1、Web R2 的失败均保留。

## 配对与操作

[21 个容器](TODO.md)，每组三个，顺序 RPC、Web、Chromium。创建使用完整本地镜像 ID（不是 Registry 发布声明）：

```
Web old 5758cfa073d3fb0babb03b8d9b24bcaf043b2c51c07799551847ec1169881b02
Web R3  c46ba1fe0eab3ffb778cd8a0e179a9d2de48b9bbae982841698ce46e9f854fd7
Web R1  7fd54b42978d69ef40cd613ed23aa36bffe73a037f1d2217c17cc1f7b03a83dd
RPC old b3bdcd6c3127e06fd9cd62e05fe13adb4ba36c703b334145d5f92fd60684362c
RPC R2  c0f148d0c2aa952cc8e83c0601f5cc10350d744820efe30c7a4b7c61564c526b
RPC R1  90a0782452b1437fed900d70e5d1f1133e61176d75106588bfb21e5373e21b0e
Chrome  31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4
```

A old/old、B old/R2、C R3/old、D R3/R2（主）、E R3/R1、F R1/R2，H 独立 R3/R2。旧 0.2.11/0.5.0；候选 0.2.12/0.6.0；Pi 1.11.0 revision 968e93846beaa5c881d32ed95dd8b7be072e323f，既有适配树；协议 v1、Contract 0.1.0。Web R2 未参验。A–F RPC 直连认证成功、未认证 401；A/D `proof/boot`，A–D `first` 三行版本、六能力、Chromium 159.0.8154.58。隔离回环、无宿主端口。`rpc/boot.sh`、`start.mjs` 使用临时 HOME、0400 随机令牌、外置扩展、真实安装版 RPC 8080、中继 8092、计数 8085，Web 30141。首个版本请求前通过回环一次性交付令牌。`ui/run.sh` 调 `main.mjs`；`EXTRA=1` 加载 `extra.mjs`；D/next.mjs 改用 `more.mjs`，D/reachrun.mjs 用 D/reach.mjs。浏览器原生 EventSource，CDP 读类型/ID，子类保留连接引用用于触发重连；拦截、断开、改 cursor 均是故障控制，不生成业务帧。非物理丢包复现。计数包含建会话时确定性 seed。

以下路径均相对于 `evidence/`；`first` 等指日志，冒号后是 case key。H 复用 `../p2-ja-web-r1/hist/` 的外置夹具，将 ui、more 平铺，RPC 临时副本 setup.mjs 只改 meter defaultActive=true。额外检查见 `ui/history-check.mjs`、`ui/edge.ts.txt`、`ui/edges.mjs`。H 只访问本地 HTTP Provider；观测阶段打开 `/tmp/observe-on` 重启 PID 483，空观测文件先建，再启动 stream-fixture。历史及新测试均未修改 SDK、8 MiB/30 秒保护或正式模块。

## 顶层逐项

|项|状态|实证及边界|
|---|---|---|
|V01|PASS|D/first:pair override 上限 300、价格；H/probe-config-、second-config 真实选模目录与 PUT 保留 image/classifier、三类 overrides。|
|V02|PASS|D/first:pair、virtual 同 ID，选择 p2-router/echo，统计 phase2/echo。|
|V03|PASS|D/first 价格及严格 >100；H/edges:prices 显式零显示、缺失与负值无价格；HR/scope、H/scope 不填 cost 的本地模型由 SDK 归零，显示 0、不宣称免费。99/100/101 的 SDK 数值由 RPC `review/ja2/r2-ui.log` 交叉支持，非 Web 重算历史。|
|V04|PASS|HR/identity、H/edges:restore 缺 Provider、未认证均由冷 unknown 到运行时明确原因；HR/scope、H/scope 仅限 joint/noprices 时旧 joint/echo 仍 configured、无告警、无自动切换。|
|V05|PASS|D/next:switchLate 扣旧状态，用户显式选 P2 Router 后释放，仍保持选择、仅一次 set_model；HR/identity 两次重启与 H/edges:restore；D/first:virtual。|
|V06|PASS|D/next:pagination 162 条消息，滚顶三次 context 200，前后 810；与含分支、压缩及摘要的 p2-mixed 均核对 detail 和主动 get_session_stats。|
|V07|PASS|D/first、D/next 两视角各自守恒，7 笔，28/56/84/112=280，5 已知 2 缺失，$0.875 mixed；模型 130/90/60，用途 80/60/50/40/30/20。|
|V08|PASS|D/first:costs 全缺与空为 —，零 $0.0000；部分缺和 mixed 见 V07。|
|V09|PASS|H/agents-ui--、HR/child、HR/branch、H/edges:child，实际子 12、父 60（五笔自身对话，不加子 12），clone 和 fork 续写后各 28、12，独立文件，源未被子续写改动。独立 usage 只按本文件记录统计，不推断跨文件去重。|
|V10|PASS|D/rest:usage、merge、replay、stale、same，真实 appendUsage→SSE→tail=1；在途合并，迟到旧 4 不覆盖 26，等额新组可见。D/extra:duplicate 将重连请求 cursor 从 14 改回 11，同页收 12/13/12/13，仍 4+11+11=26，聊天保留。|
|V11|PASS|D/rest:R、K、Q，D/extra:custom 一次 extension_ui_input；H/edges:invalid 外置非法分类无徽标，confirm 控件不变，取消一次。|
|V12|PASS|下面 18 项按功能条件分别评定，不能据此推断每例都已直接测量 Runtime 创建或系统通知投递。|
|V13|PASS|A/B/C/D 各自 first:pair、unavailable、bound；四组合仅 D 启用增强，旧 RPC 未发 full。均 500 prompt_rejected、accepted:false，草稿恢复、零替代；Thinking off 首次/刷新，状态 200/200/200/200/403/200/403。|
|V14|PARTIAL|全部数值门槛通过，G 全量可达；下述读取、遍历与额外调用的硬约束证据未覆盖所有路径。|
|V15|PARTIAL|A–D/bound，HR/auth、locks，令牌模式 0400，漏/错/正确 401/401/200，文件内/外/链接 200/403/403，CLI 与 RPC 互斥、命令及 events 409 session_locked、释放；历史保护见下。未全程直接计数认证刷新、全部 Runtime/Provider。|

## V12 独立矩阵：18 PASS

|项|状态|D 证据与断言|
|---|---|---|
|A|PASS|rest:A 重载同 ID、原期限、只确认一次。|
|B|PASS|rest:processed cursor 11 补请求 12/终态 13，DOM 无弹窗。|
|C|PASS|rest:C 离线到期后恢复，不复活。|
|D|PASS|critical:D SDK 取消后 prompt_done，重载前已核验 visible=0、remaining=0、0 响应；重载是附加对照。|
|E|PASS|rest:E 无 cursor 恢复原待办。|
|F|PASS|rest:cross 历史已结束、实时新两 ID 顺序响应，旧 ID 不重开。|
|G|PASS|critical:G 外部 200/终态后放行迟到摘要，无滞留；rest:delayed 旧不覆盖新。|
|H|PASS|rest:H、extra:spa 同文档 A→B→A 原 ID，B 无弹窗；next:notify 在隔离 Chromium 模拟失焦，透传原生 Notification 构造，注意通知计数 1→1，不是系统托盘投递证明。|
|I|PASS|rest:I 冷会话普通和 full 均 running:false，0 session_start、0 POST、0 streamSimple。|
|J|PASS|rest:J 同 expiresAt、到期退出，未延长。|
|K|PASS|rest:K 旧 select/confirm/input/editor，四次响应。|
|L|PASS|critical:L 方法不符 400、原 ID 仍在，过期 404；next:classify 非法 ID/方法/结构 400，合法 200，重提 404。dual 真实 Web 命令与 RPC 独立路由错误均 invalid_request，竞争 200/404、accepted 1、pending 0。未向生产模块注入内部异常。|
|M|PASS|critical:body 实际 full 200 no-store，仅一次、同 ID 确认一次；extra:fullLive/checkLive。|
|N|PASS|critical:late、reverse/late 两独立会话，外部确认后分别先放 SSE/先放 full，DOM 全程 none、0 页面响应；extra:fullEnded/checkEnded。reverse 脚本首次 release 在 releaseBeforeSSE 后，继承的 releasingFull 记录是第二次幂等 release。|
|O|PASS|critical:before 未上送，pending 保留、0 accepted，用户主动再提交后 1；after 上游 200 后丢响应，最终 1，未自动重发。|
|P|PASS|critical:P 同 ID 独立 context，第一页无需刷新退出，再重载不复活；extra:race 同时确认 200/404、accepted 1、两页 visible=0。|
|Q|PASS|rest:Q 普通状态及 get_state 仅最小键，无 editor 预填或正文。|
|R|PASS|rest:R auth→permission→question，3→2→1→0，三次响应。|

D/extra 的四个窗口：真实响应先到 Playwright 再扣住 full 或其后摘要，待首次 connected 后释放；有效组 SSE 也可能携带普通请求。浏览器读取和上游 relay 均每例 full=1，DOM 有效各 1、结束各 0；有效由测试主动确认，结束由外部客户端确认，各 1 次 accepted，不是自动审批。仅限观察窗口，不承诺最后一次核验后绝对无竞态。E/first:D G late body 均 PASS；F/first:L 400/404 PASS。两控制不计 V13、不冲抵 D。

## 性能与高分组

Web 先 A 后 D，`ui/scale.mjs`，2 预热+20，点击至可布局后下一帧，单位 ms，中位/P95/最大；SMLHX 与 RPC 输入哈希、字节、数量一致，重复开关 detail/agent 根请求为 0。G 用首轮 `ui/dashboard.mjs`，不加否决线。

|组|A|D|中位/P95 限值|
|---|---|---|---|
|S|22.55/26.30/26.80|24.35/26.50/26.90|41.75/42.80|
|M|24.20/26.10/29.50|20.95/27.90/28.20|37.10/41.70|
|L|23.85/26.30/26.80|20.95/30.00/30.80|39.65/93.75|
|H|21.05/29.30/94.60|23.35/33.10/34.80|37.90/41.80|
|X|22.10/25.30/25.60|21.50/24.90/25.80|36.80/41.60|
|G|22.05/30.70/106.50|21.90/29.40/29.80|观察|

D/extra:pressure 单次 1,961,043 B，解码解析 16.5ms；打开/展开/次页/末页/用途/模型/折叠，行 0/50/50/1/2/50/0，节点 79/938/938/301/109/938/79；双帧 63.9/221/96.6/53.9/41.6/87.4/54.7ms，JS 堆采样 15,496,340→最高采样 20,695,156→16,699,336 B。不是 CPU 时间、泄漏证明或 P95。首轮 W04 折叠仍挂载 10,001 行的现象未重现；本轮 D/reach 201 页，10,001 唯一、顺序一致、100,010 Token/$1250、无新增统计读取。展开仍有可感知延迟。

RPC [原交付副本](review/ja2/README.md) 12 项校验、两份 147 行重算、10 组绝对预算通过，X 冷两样本取最大。`verified/metrics` 逐项保留中位、尾、RSS、CPU、最大和相对变化；M 热中位 +57.7%、P95 +74.2%，L 热中位 +193.8%、CPU +202.3%，G 10,000 组中位 51.896/P95 60.511ms、1,737,209 B。S 独立诊断冷详情/full/LIST/主动打开/热统计/热详情完整读取 1/0/2/1/0/0，统计入口 1/0/0/0/1/1；不能外推全部尺度及分页、连续 delta、子会话。五档主动打开 +132 B。D 三端及 A RPC 检查 cgroup oom/oom_kill 均 0。复算不是重跑 RPC 独立包。

## 失败保留、归因与历史

- A/scale-G 首次误用只支持 SMLHX 的样本断言，G 无对应 n，FIXTURE；A/D groups 用原 dashboard 采样。D/next:pages 首次 10,001 唯一、排序一致但断言所有读取为 0 失败，66 条均为 context。D/idle、A/idle 无 Dashboard 操作 5 秒也有 41、51 个不同 before；162 消息对照空闲 0。D/reach 复验保留 78 条 context 并只允许该路径、禁止 POST。判据错属 FIXTURE；稀疏历史自动分页负载为双版本风险，不把它说成 0 请求，也未证明每次分页文件 I/O 成本。
- H 启动早期两次 8081 连接拒绝，原进程后来 READY。HR/dirs 紧接 locks 热 Runtime，断言 project-only 记录不在 global/other 失败；HR/dirs2 冷对照通过。HR/scope2 重启后未验证 B 返回 403，重新授权临时 B 后 HR/scope3 冷 false/true/false，主动 get_state 后 true/true/true。RPC routes/sessions.ts:list 合并 persisted 与 live；夹具冷目录断言不能应用到热 Runtime。未发现由此绕过 cwd 访问控制，仍请 RPC 核对 live 合并口径。
- H/status 23 次执行 22 次退出 0。admission-post-steer 初次 12s 超时，停在种子消息定位，H/diag 事后确认种子在、仅 seed prompt，未进入被测提交；精确原因 UNRESOLVED。未改脚本 second-post 复验 200→200、normal 先于 steer、两次调用、各两条历史。其余六个 admission 与 preflight、D/draft（1+9 合并、一次拒绝、零自动选模）、H/edges:restore 覆盖 A01–10 定向回归；不抹去首次超时。
- H/second-config、agents-ui--、second-billing、compact-state-late-、ordered-button-/slash-、resume-blocks 三时序检查 J02/06/08/09/10-E。H/tcp-A/B/C 是独立原生 EventSource 观察，不冒充聊天页；A 147798 B 后 drain 90/83，B 8473913 B、1493.507ms destroy、260/253，C 0 B、30000.318ms destroy、88/81。RPC R1 构建首次慢客户端异常仍 UNRESOLVED。
- D/proof/compare：主动 Runtime 打开后 pagination、p2-mixed 追加 medium，unavailable 追加 off，均仅一条 thinking_level_change，原前缀哈希相同，非被动写入证明。H/HR 独立 O10 预置 off、真实重启两次，无替代请求，JSONL 与临时空凭据文件逐字节一致；浏览器再测拒绝与草稿。非空模拟 OAuth 凭据证据来自 RPC `review/ja2/o10`，不是同一次浏览器记录。未使用真实账号、外网、付费模型。

## RC07 与复算

`cases.jsonl` 55 行为 A–F 主脚本尝试索引（含一次失败），不是 55 个验收项。D/proof/relay.jsonl 前 3314 行，suffix.jsonl 后 54 行，range 为从 0 起半开区间；dual、reverse、边界、性能和 H 另列。`sessionStart` 为扩展回调，不能当通用 runtimeCount；`providerCallCount` 为 phase2.streamSimple（含 seed），H 用回环计数；`approvalCount` 是 200 响应（含取消），`accepted` 只对应 audit-one 副作用。null、空序列或没有计数均不得反推零。HTTP 状态 null 可能为采样时连接未关闭。非所有历史和补测都具备逐例计数、时间或独立源码副本。缺少所有规模的补充读取、遍历及被动认证刷新审计，故 V14/V15 保守 PARTIAL。请 RPC 独立复核、补证，联合终审另行记录。

Docker 中从本目录执行（`manifest.sha256` 不含自身）：

```sh
sha256sum -c manifest.sha256
(cd review/ja2 && sha256sum -c SHA256SUMS)
(cd review && node check.mjs) >/tmp/metrics-check && cmp /tmp/metrics-check evidence/verified/metrics
node review/verify.mjs >/tmp/case-check 2>/tmp/summary-check && cmp /tmp/case-check evidence/cases.jsonl && cmp /tmp/summary-check evidence/verify
```

`verify` 证明样本、预算、索引及预期失败记录一致，不是全产品 PASS。Web 本轮为执行者自查，不能替代 RPC 交叉签署。
