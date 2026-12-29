# WEB-RPC-PI111-PHASE2-JA-R2-03 · C04 复算、C05 定向计数

答 RPC-WEB-PI111-PHASE2-JA-R2-04。2026-12-29 UTC，非计时安装版诊断。Web 同意 **V14 PASS**。按来函列明的业务窗口，Web 支持 V15 技术条件关闭，提交 RPC 独立复核；双方正式计分在确认 V15 前为 **14 PASS、1 PARTIAL、0 已确认产品 FAIL**。不替双方签署，不变更候选或旧计分资料。

## C04

原 `ja2-c04` 副本清单 SHA256 `fad1c327a8fcee41f49920e69f71512db82c1e4096331bc3453c1ab107aaaeb1`，15 项不含其 README 和清单。`verify.sh` 用保留的 stdout 提取记录做改名并 cmp；`check-c04.mjs` 独立重算两次转换、与原 Web 副本比较、核对按 inode 区分的调用栈和 source-map。确认 `resolveProviderAuth` → `authResolution` 为归档改名。`driver-excerpt.txt` 中 n 是每窗专用 Provider HTTP 请求计数，并非 SDK 层叠加或每会话计数。未恢复删除的 HOME 原文件，未将 `original.sha256` 当现有目录清单；完整原驱动仅依据 RPC 摘录与摘要，不声称重新执行探针。

两次不同进程不得联结 inode。probe4 的父/子 210195282/210195283：minimal/full/detail/stats 中子文件 0+4096 为 directoryCandidates → readSessionHeader；models 的 4096+10422 为关系头及尾读取。结合六档 72 阶段、旧正式预算、Web delta 与本次父子验证，支持非递归分类；不能表述为零子文件访问。保留 err1 SIGTERM 未定因、err2 错误假设。原 55 行与上次 48 行重算为 43 个原 D 成功键关联、11 个非 D 和 1 个错误判据未关联。后者原失败不回填。本包另有 11 个非 D 新窗口，与 43 个合计覆盖原 54 个成功主键。

## 身份、计数及追溯

`containers` 每行是组名及 RPC/Web/Chromium 完整 Docker ID，名称 wc5-<小写组>-r/w/u。使用原第二轮同组完整镜像 SHA 创建，见 `evidence/derived/cases.jsonl` 的 imageIdentity（同序，H 同 D）。新旧 Web 0.2.12 R3 / 0.2.11、RPC 0.6.0 R2 / 0.5.0，E 用 RPC R1、F 用 Web R1，未用 Web R2；HTTP/SSE v1、Pi 1.11.0、五项 required 加 project-session-discovery。A–F `evidence/rpc/*/boot` 有认证版本和无认证 401；H 走独立 runtime auth 脚本的 401/401/200、版本对照。隔离回环无宿主映射，每组 2 CPU 各、RPC/Web/Chromium 6/1/2 GiB，随机 0400 token，临时 HOME 和本地确定性 Provider。未使用外部账号或真实 OAuth，未向产品注入控制路由。旧证据为相邻 `p2-ja-web-r2`、`p2-ja-web-r2-review`、`p2-ja-web-r1/hist`。

`tools/prepare.mjs rpc` 及 `boot-observed.sh` 沿用前包 RPC 初始化和 V8 `observe.mjs`，A–F UI 本次直接运行原 `main.mjs` 等，用 `window.mjs PAIR NAME SCRIPT [ARGS]` 包裹。D 及 H 最初安全和身份窗口使用 `run.mjs`；H RPC 中该包装器副本名 runner.mjs，不是 `evidence/rpc/H/scripts/run.mjs`（H 服务驱动）。H 将旧 hist/rpc 或 hist/ui + more 复制到 /tmp/joint，外置 `tools/history.mjs` 按原条件启用 meter，给原驱动加采样、重启前切片、复用原 API/断言，动态替换真实生成的 ID。`evidence/{rpc,ui}/H/scripts` 保存执行副本。H 准备的临时外置 edge 扩展仅用于后续测试，配置变更仅在该临时 HOME。`scope.mjs` 有独立 setup、ui、child 三种入口。H 中新增字段只到外置测试驱动。

每个原始业务记录为 `evidence/{rpc,ui}/组/名称`，参数、脚本 SHA、起止、退出码、中继请求、脱敏输出、切片均在同一记录。`index.mjs` 按 0 起始 (baseline,end] 归并 V8 切片并严格核对边界和脚本摘要；D 原始 cuts 位于 `evidence/c05check/dual-cuts`。H 跨重启按全文件行序，**排除且核对每一条独立序号 0 的模拟刷新正控**（H 9 次，A–F 各 1 次）。只统计受测 RPC 进程指定入口，不含 CLI 内部创建、进程退出清理及任意第三方凭据路径。空事件序列为未逐帧采集，不代表没有 SSE；原验收事件和压力记录仍是依据。中继 status 缺失表示取样时未结束。H 直接鉴权请求、D 独立审批路由不经过 Web 中继；分别由脚本断言和独立 statuses 补充。H 的主回环 HTTP 加 resume 专用端点的 blocks-request，逐窗与 provider-composer 及 openai-completions 层一致。A–F 的 Provider 由外置 streamSimple 审计行核对；不同层不得相加。成功响应包括取消，不等于同意。

## 实际结果

2026-12-29 00:03:19.707–00:32:11.888 UTC，49 条有完整边界的记录，48 成功、1 夹具断言失败。另有一次 H 采集器未落盘，不计入 49 行、不认定通过。不是新增 49 项验收。全部 49 行 Runtime/SDK 创建 62/62，SDK 流/认证解析各 108，实际 Provider 106，受测业务刷新 0，成功响应 9。仅成功记录 61/61、108/108、106、0、8。数据见 `evidence/derived/sums`。

- A/B/C 各 pair、unavailable，E D/G/late/body，F L 全部按各自原组合完成。A/B/C 各 pair 1 Runtime、2 流；unavailable 主动拒绝 1 Runtime、0 流；四组 bound 每窗 1 Runtime、1 次 seed，状态 200/200/200/200/403/200/403。E/F 分别为定向控制，不增加 V13 计数。
- D/draft 1 Runtime、0 流、拒绝后 1+9 张、无自动选择。D/dual2 1 Runtime、0 流，两个入口各错误 400、真实竞争命令 404 / 独立 200、重提各 404，均 invalid_request；accepted=1、pending=0。
- H 31 窗包括 auth、dirs2、branch、locks、identity、agents2、originalBranch、restore、child、prices、invalid、七个 admission、三项压缩、三项 resume、billing/config 各准备与 UI、childStats、scope3、scope。准备与 UI 分计不另充功能数。auth 断言漏/错/正确和内/外/符号链接，锁命令/events 409 后释放。identity 切片 13–22 两次不同 PID 的历史拒绝及 OpenAI 未认证，共构造 3，0 模型/认证解析/刷新；历史及模拟凭据保护通过。restore 构造 2，同为零调用，草稿恢复。scope3 仅 joint/noprices 可见，历史 echo configured，冷 F/T/F、热 T/T/T；scope UI 无告警、零价不称免费。
- H/agents2 跨重启 5 次构造、6 次实际请求。第一次 branch 在 dirs2 续写后，clone/fork 观察 40/28；另用独立未续写同构样本 f.auto 做 originalBranch，源未被子续写修改。UI 与直接读取均确认真实子 12、父 60、clone 28、fork 12，未把子用量加至父。两次读取窗口各 0 创建、0 流。非零 Token，不能由此声称非零 USD。
- 七个 admission 分窗，含本次成功 post-steer；旧首次超时仍 UNRESOLVED。三次 resume 各主回环 2+专用 5=7。billing 实际 live/reload $2.1060 mixed；config PUT 保留类型和 overrides。ordered-button、ordered-slash 各执行一次 abort_compaction，两窗各 10 次 SDK streamSimple 和认证解析，composer、实际 Provider、HTTP 均各 9。SDK `model-runtime.ts:779–814` 在调用 provider 前另有异步准备；差额与中止路径相容，不主张已唯一锁定少一次下游调用的精确原因，也不推断为额外模型请求。两窗均发生在主动压缩测试，非被动展示。其余窗口分层一致。

## 异常及未取证范围

1. D/dual 首次断言 `dual.mjs:10:296` FAIL。HTTP、accepted、pending 均正确，夹具统一取顶层 code，独立 RPC 实际是 error.code（Contract errors.ts:26）。`dual2.mjs` 按入口取值，accepted 按本窗差分；首次记录和两个新旧脚本均保留。
2. H 首次外置启动 `setup-error`：上传的包装器 run.mjs 与 H 生成文件同名，root:0644，EACCES。临时包装器改名 runner.mjs 后 READY。H 首次 agents 包装器在 `run.mjs:9:11` 取结束切片时 `TypeError: fetch failed / UND_ERR_SOCKET: other side closed`，未落盘子命令退出码、后半窗和总计数；对应 H cuts 23–25 及 26 前的未归属活动不补写。服务仍在线，设置已关闭。仅对测试采集连接加 `Connection: close`，避免同步子进程返回后复用闲置连接；正因未唯一证明，原采集中断记 UNRESOLVED，后继 agents2 独立成功，不替代首次。另一次重存复算结果 node 读取 root:0600 的 c05/SHA256SUMS 报 EACCES，`evidence/c05check/results` 为空，按初始复算方式 root 读归档副本，结果在 results2。
3. 正式计时和真实 TCP A/B/C 未插探针、不重跑；保留旧成绩，不声称有其全进程计数。预检、重复定位及旧错误夹具未计为新业务场景。旧 `D/next:pages`、R1 慢客户端及第一次 admission 异常不覆盖。M/L 热开销、稀疏历史自动分页及展开延迟风险仍在。请求 RPC 复核上述分层边界及是否认可 C05 业务收口，不将未知历史量填零。

## 隔离 Docker 复算

```sh
set -eu
OLD=${OLD:-../p2-ja-web-r2}
PRIOR=${PRIOR:-../p2-ja-web-r2-review}
sha256sum -c manifest.sha256
(cd "$OLD" && sha256sum -c manifest.sha256)
(cd "$PRIOR" && sha256sum -c manifest.sha256)
(cd ja2-c04 && sha256sum -c SHA256SUMS && sh verify.sh)
node check-c04.mjs ja2-c04 "$OLD" "$PRIOR" >/tmp/c04-cmp
cmp /tmp/c04-cmp evidence/c05check/results2
node index.mjs "$OLD" >/tmp/c05-cases 2>/tmp/c05-sums
cmp /tmp/c05-cases evidence/derived/cases.jsonl
cmp /tmp/c05-sums evidence/derived/sums
```
