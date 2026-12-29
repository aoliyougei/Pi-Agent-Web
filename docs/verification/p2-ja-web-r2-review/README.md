# 第二轮增补复核 · WEB-RPC-PI111-PHASE2-JA-R2-02

2026-12-28 UTC，答 RPC-WEB-PI111-PHASE2-JA-R2-03。Web 仍为 **PARTIAL，13 PASS、0 确认产品 FAIL、2 PARTIAL**。V14 六档读/遍历、分页与 delta 获支持，父子诊断生成链待核；V15 主 D 获直接计数，非所有组合及历史均有同场证据。不代双方终审。仅增加本目录。原 [Web 第二轮](../p2-ja-web-r2/README.md) 及全部失败不变。

## RPC 独立复算与待确认项

原 Web 168/168，RPC 新包 10/10；清单摘要分别 `20e3b1f2197d2952a3ebd765c3b2db7a1a5664e10847dad9921d1dbe968e99ab`、`fcba33e2cd62fc4cfcd18a4d9084789962d3de56c7f5afb8694ef11dc322eb7f`。`review.mjs` 从日志独立验算而非重跑 RPC 探针，见 `evidence/checks/analysis`。六档各 12 阶段，`validate/detail/cold-page/minimal/passive/list/open/hot-page/hot-page2/hot-full/stats/live-detail` 的目标文件完整读依次 **0/1/1/0/0/2/1/0/0/0/0/0**。只有 detail、stats、live-detail 各一次分类统计；冷/热循环条数 S 1003/1004，M/H/X/G 10002/10003，L 100002/100003。两热分页虽无完整读及统计，L 的 sliceActiveBranch 各处理 100003 条。独立诊断文件已有前序初始化记录，S 多两条，其余多一条，主动打开又增 132 B；不可与未注入正式预算样本混用。原 5 档 Web、10 档 RPC 预算结论不变；M/L 热开销、G 旧测开面板中位/P95 21.90/29.40 ms、单次展开 221 ms 及 RPC G 1737209 B（不同于 Web G 1961043 B）继续披露。

`ja2-review/meter.log` 的 warm/restart 模拟刷新均命中 1；minimal/full/models 无列示调用，detail/stats 各一次统计，120chunks 的 n=1、无统计。父请求 minimal/full/detail/stats 各读子 inode 4096 B，models 为 14518 B，不能说零访问。结合原 HR/child、H/edges 的子 12、父 60 非 72，以及 `dependencies/session-stats.ts:191,195` 的单遍入口，支持不递归分类。**需追溯**：`meter.mjs:8` 只匹配 `resolveProviderAuth` 而非 `authResolution`，直接输出也不含 name/n；日志 1、3、11 行却有 `resolve.js:authResolution`。合理解释可能是汇总时规范化字段，不认定篡改或产品失败。请 RPC 另附实际运行探针、脱敏原始读数→日志的映射或生成脚本、n 计数范围、父子读栈及首次 SIGTERM/父子错误假设的记录与新清单；不覆盖旧包。未接管或启动对方已停容器。原 RPC R1 慢客户端首次异常和 H 首次 admission 种子定位超时仍 UNRESOLVED。

## 两项归因

1. 认可 LIST 既有设计。旧/新 RPC `routes/sessions.ts:list` 都将全局及当前授权 cwd 持久化结果与 live Runtime 合并；RPC `docs/project-session-discovery.md:52` 明列。原 HR/dirs 将冷态断言套在 locks 后的热态，定为 FIXTURE；保留 dirs2、scope2 未验证 B 的 403 和 scope3 授权后 global/project/other 冷 F/T/F → 主动 get_state 后 T/T/T。可见不等于允许用错误 cwd 读取文件。
2. 稀疏历史空闲自动 `/context` 是独立既有性能风险。Web `components/ChatWindow.tsx:268` 顶部观察器在 cursor 变化后重挂，RPC `session-reader.ts:489–549` 先按条目分页再生成可见消息；大量 usage 不填满视口，可持续请求不同 before。旧/新空闲 5 秒 51/41，162 条消息对照 0。新 again:pages 全窗 69 次 context，201 页遍历段 64 次；两次详情（页面与对照）对应两次统计、20002 次 addUsage，没有按页重算。不能称分页成本为零，也不将其定为新增 P03 缺陷。仅建议另案跟踪，未改交互或加载策略。

## 新 D 组同场补测

以下为 Docker 创建时使用的完整镜像及对应容器 ID，三者均为新独立容器，无宿主端口、无外网，2 CPU 各，RPC/Web/浏览器分别 6/1/2 GiB。RPC 仅回环，另两者共享该网络；独立随机 0400 token，鉴权 200、无认证 401，Web 健康检查退出 0，三端检查 oom/oom_kill 均 0。Pi 1.11.0、RPC 0.6.0、Web 0.2.12，协议与六能力见 `evidence/proof/boot`，Chromium 159.0.8154.58。未修改安装产品或 SDK。

```
wj2-rc07-r c0f148d0c2aa952cc8e83c0601f5cc10350d744820efe30c7a4b7c61564c526b e13409782b6cca171f5724506a63a996e3f03f2c144f68b1c742311c95239c45
wj2-rc07-w c46ba1fe0eab3ffb778cd8a0e179a9d2de48b9bbae982841698ce46e9f854fd7 ae22a16462cc159599d45652877e327ba00c1614f2a7d403195fd40f5bf15303
wj2-rc07-u 31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4 34e48349746eca0a8b4062951852cdedb789b40db0ab29df9bb8dca7308dbf99
```

13:41:56–13:58:46 UTC。原 `../p2-ja-web-r2/{rpc,ui}` 分别平铺至临时 `/tmp`，`fixtures/prepare.mjs rpc|ui` 生成独立副本。`fixtures/observe.mjs` 外置 V8 精确覆盖，启动时隔离模拟 OAuth 正控；外置夹具通过 SIGUSR2 分窗，浏览器经隔离回环 8089 取样，非产品控制接口。只对 delta-control 在确定性 Provider 加 120 段；原 seed、对话与审批规则不变。生成副本、执行摘要、原始计数、事件和退出码在 `evidence/{proof,audit}`；D 原工程 `ui/main.mjs` 和 `ui/extra.mjs` 等由旧清单链接。四批 `EXTRA=1 node observed.mjs`（末批 `again.mjs`）的参数按 `evidence/packed/cases.jsonl` 各批 caseId 冒号后顺序。`again` 用原 D/reach.mjs 和 D/reverse/reverse.mjs 的第 71 行反序逻辑。结果按诊断组单列，不覆盖正式计时。

- `control` 4/4、`dialogs` 28/28、`display` 12/13（退出 1）、`again` 3/3。共 48 次尝试，47 PASS，1 FIXTURE FAIL；43 个原 D 成功 key 全部有后继通过窗口，另有反序 late 和 3 个控制。不是 47 个验收项。首连四窗口 full 各一次，live 各一次人工提交，ended 无页面提交；race 200/404；V12-A–R 全部有主用例对应直接计数，详见旧矩阵与新索引 source 字段。
- `evidence/audit/display:77–81` 初次 pagination 在 `/tmp/more.mjs:5:218` 等待按钮超时，relay [2435,2448) 无目标请求，原 seed 无该文件。`fixtures/pagination.mjs` 验证不存在后独占创建 162 条/810 Token，摘要 `57532c4cab5b0528fbab82823e2e55cdfe15c6bbf2e7533cdd8b13e798e4008b`，与原 `94333cd7…` 不同，仅做同条件诊断。复验 3 次 context，主动两次 get_session_stats 开两个 Runtime，无模型或认证解析。生成反序副本前 `EACCES: permission denied, open 'reverse.mjs'`，上传副本 reverse/reach 均 root:0600，仅两份临时脚本改 0644，首次未进入案例。
- `index.mjs` 核对 102 条分窗记录（含正控）、2680 条中继、121 条扩展计数。总计 Runtime 构造 45、SDK 创建 45、session_start 46（same 的 reload 为 1/1/2），模型流 53、resolveProviderAuth 53、刷新 0、成功响应 37。模型流各层逐例相符，不相加，包含 seed/warm；认证解析不等于刷新；响应按 200 含取消，accepted 仅 audit-one。冷 passive、I、costs、pressure、pages 均无创建/推理/解析/刷新；unavailable 主动拒绝创建 1、推理及解析 0。仅证明所测进程及入口，非真实 OAuth、系统托盘、外部服务或所有凭据路径。
- delta 对应 120 个不同 text_delta ID，流窗口一次模型调用，结算后 3 个 sessions 详情对应 3 次统计，非零；无 tail=1，不按 delta 触发。独立 RPC 120chunks 与本次真实 Web 结算窗口不同。事件序列 null 表示未记录非断言无事件；HTTP null 为采样时未关闭。首次失败依然必须在复算中出现。

## RC07 未闭合项与最小交接

所有原记录的未知值仍未知。索引 `evidence/checks/analysis` 末六行逐例列出原 55 次尝试均缺 Runtime 和刷新，原数据只有本地 Provider、sessionStart 和 200 响应等。`evidence/packed/cases.jsonl` 每行独立给出补测身份、时间、范围、调用、事件和链接，`source` 关联相同条件，不回填。旧 D/next:pages 的错误判据不重做；采用 D/reach:pages。旧 D/reverse:late 对应新 D/again:late。其余不允许借用新 D 计数：

|原路径（相对旧 evidence）|有据与仍缺的同场量|
|---|---|
|A、B、C 各 first:pair / unavailable；E/first:D、G、late、body；F/first:L|11 个非 D 主键均缺 Runtime、SDK 流及解析/刷新；已有自定义 Provider 和响应数。E/F 不计入 V13。|
|A/B/C/D 各 bound，D/draft，D/dual|前四项有边界、命令及 full，draft 有拒绝与草稿，dual 有六次状态及一次 accepted；缺全窗 Runtime、Provider、解析/刷新和统一响应审计，draft 还缺完整起止。双入口不能用单入口 race 代替。|
|A/D 各 scale-S/M/L/H/X、groups、idle；A/scale-G 首败|计时或请求范围非全进程调用审计，缺每窗 Runtime、Provider、解析/刷新、审批。计时组不插探针；故障保留，不重计预算。|
|H/status 逐行 23 次：admission 的 sse/post/remote 各 steer、followUp，switch-followUp，second-post；preflight、compact-state-late、ordered-button/slash、agents-ui、resume-blocks 三顺序、probe-billing/config、second-billing/config、tcp-A/B/C|每行有时间和退出码；成功 admission 有局部回环 calls，首次 post-steer 未进入提交。均缺统一构造、全窗 SDK/Provider、认证及审批计数。TCP 仅旁路观测。|
|H/edges:prices、invalid、restore、child；H/scope；HR/identity 两个 PID 及 OpenAI；HR/child、branch|invalid 有一次响应提交；invalid、Google 拒绝、scope 和 HR 身份有局部回环零调用，非全程。缺构造、SDK 流、解析/刷新、全窗响应及部分起止；无凭据变化不等于无刷新。|
|HR/auth、locks、dirs、dirs2、scope、scope2、scope3|有鉴权、锁、冷热态或错误状态；非全程计数，缺上述统一四类量、部分起止。诊断、夹具、静态快照不另充验收案例。|

建议 RPC 先补 meter 生成链并复算新 D，再按上述路径明确仍要求同场补证的案例，优先 H 身份/恢复/父子与 D 双入口；若要求历史及控制也逐例实测，需各自按原镜像、独立窗口另取证，不得以 D 替代、降低 RC07 或重打候选。不要求重启整轮或改产品。

## Docker 复算

在本目录，原包为相邻目录或指定 `$REF`。退出 0 表示数据与预期记录一致，不代表联合通过。

```sh
set -eu
REF=${REF:-../p2-ja-web-r2}
sha256sum -c manifest.sha256
(cd "$REF" && sha256sum -c manifest.sha256)
(cd ja2-review && sha256sum -c SHA256SUMS)
node review.mjs "$REF" >/tmp/review-check && cmp /tmp/review-check evidence/checks/analysis
node index.mjs "$REF" >/tmp/review-index 2>/tmp/review-stats
cmp /tmp/review-index evidence/packed/cases.jsonl
cmp /tmp/review-stats evidence/packed/sums
```
