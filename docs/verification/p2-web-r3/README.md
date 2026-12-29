# WEB-RPC-PI111-PHASE2-R3-01｜P2-Web-R3 单端交付

2026-12-28 UTC，W-R2-07 单端 PASS；第二轮联合 NOT RUN，待 RPC 方确认实际身份、测试条件与证据范围，不重新申请授权。不是发布结论。[计划](../../superpowers/plans/2026-12-28-p2-web-r3.md) · [R2 原始失败](../p2-web-r2/README.md) · [冻结合同](../../pi111-phase2-batch1-contract.md)。

## 身份

- Web 0.2.12，upstream 0.8.11，Contract 0.1.0，linux/amd64，Node 22.23.2，UID:GID 1000:1000。11:23:19 UTC 仅本地 `pi-agent-web:0.2.12-p2-r3-candidate`，Docker ID 与 OCI descriptor 均为 `sha256:c46ba1fe0eab3ffb778cd8a0e179a9d2de48b9bbae982841698ce46e9f854fd7`，Docker list 345268665 B，无 Registry 发布摘要。
- `feat/pi111-phase2-batch1`，HEAD `439e62fd1a7276cd3280f4b6c87615fa67f2f995` + 工作树，非单独提交。R2 703 输入校验、R1 联验 190 项复核成功。R3 [703 文件清单](r3-engineering/input.sha256) SHA256 `66b3430ce7e9920a7444bce18dc337c7ac198872e704810822eb4cb997eb02dc`。工程目录按 R2 路径逐项重算，与生产 COPY 后层独立枚举结果 cmp 一致（排除 node_modules，无源码链接，不覆盖权限、时间或依赖）。仅 lib/pending-extension-ui.ts、lib/pending-extension-ui.test.mjs、scripts/pi111-phase2-browser-check.mjs 三项不同。stats 夹具只等首行挂载，与 R2 stats-ready.mjs 字节一致。
- 工程容器 `fa3f8b123ea41bf19e382592761ab83701a730323cb9eef6eb3c21d57a2fead4` 独立 `/build/p2r3`，仅复制 R2 依赖，重建 workspaces，原始日志 `/tmp/r3-tests`。生产 26 步 classic builder 使用 npm ci 层 ab6ff0aac05c，COPY 后 `80e853946b25a636fba6aed55332d8e2e4defa50eb6315921b058984a51ac5e8`，检查容器 `3bf9ddf5e82880471a00329f0fdb1f8114695d6e8ed753eacb76c4659ef9dac2`，编译完成层 `8920b4e1329d245ca1d83108e157bbb2594a4424fbc1645ab7bea08d6d21c9e4`。首次 TLS 建连中断，原进程 Retry 1/3 后成功，Next 16.3.1 webpack 47s、TS 16.7s、静态页 17/17。
- 按 ID 启动 Web `ddbed5e841a4975e70226543e40341eb01679775bfc5e204daff6a48ffc51cf9` 2CPU/1GiB，Chromium 159.0.8154.58 容器 `a4aed54bb74e978fa4565317e6c4bce20369447a6fae84a9cbcf25af9b8c8934` 2CPU/2GiB，镜像 `31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4`。network none 共享回环，无宿主端口，随机 0400 临时令牌。原 [HTTP 夹具](../p2-web-r1/http-fixture.mjs) SHA256 `f01e432ecca4d93bff2bd01dc89aceb2b940e6c1fcb17a8aa86d83d80731811b`，非实际 RPC。容器停止保留。

## 复现和结果

同 sid 首次无 cursor connected 不打断进行中的 full，正文在最小摘要确认前不启用。首连若晚于核验开始，丢弃旧裁决再读一次摘要，不重取正文；代次变更、终态、新交互、reset 仍使旧票据失效。不修改 Hook、协议、超时、提交或通知策略。非无限挂起保证。

- `node --test docs/verification/p2-web-r2/first-connect.test.mjs` [RED](r3-engineering/original-red.txt) 1/2 → [GREEN](r3-engineering/original-green.txt) 2/2。live 从 full/summary/full/summary 变为 full/summary，ended 不显示。`node --test lib/pending-extension-ui.test.mjs hooks/useAgentSession.pending.test.mjs` 26/28 → 28/28，合并原复现 30/30。覆盖首连两个阶段、有效/已结束、会话 reset、代次、终态、新待办以及既有未知结果和期限保护。
- [工程摘要](r3-engineering/)：npm test 688/688、Contract 8/8、slow-relay 3/3，tsc --noEmit、[28 文件](r3-engineering/lint-files) eslint --max-warnings 0、sh -n build-image.sh 退出 0。安装版 healthy、pi-agent-web-healthcheck 退出 0，[鉴权夹具/代理](r3-http/proxy.txt) 200/200/200/200/401/200，full no-store。
- [浏览器 7 次运行均退出 0](r3-browser/status)，[夹具摘要](r3-browser/sums2)。三行版本首次/刷新 6/6。原 R2 `node r2.mjs dialogs` 3/3，原 `node trace.mjs dialogs` 3/3，[各 1 次 full 开始、1 次完成、0 失败](r3-browser/trace.txt)。第二阶段 15/15（含 10001 组、三语 1440/390/320），第一阶段 3/3，Dashboard 3/3，历史兼容 9/9。未放宽 fullReads === 1。ENVIRONMENT：首次摘要检查 root 0600 副本权限失败，仅 chown 容器内三个夹具副本；另一次从结果目录校验时相对路径错误，切回 /tmp/run 七项均 OK。
- [受控 Chromium](gated.mjs) default/web111、/tmp/fixture，模拟 HTTP + 合成 EventSource。首次 [超时](r3-gate/first) 因通用 POST 提前截获 cwd 校验，[诊断](r3-gate/diag) 尚未进入 state。FIXTURE：仅把 cwd 校验前置，[复验 4/4](r3-gate/second)。分别扣住 full、其后摘要，再触发首连，覆盖有效和已结束；每例仅 1 次 full。DOM 观察窗口至最终响应后两帧加 200ms，有效各出现一次、结束各零次、审批 POST 0、页面异常 0。非真实 SDK/SSE 或系统通知证据。
- [35 项 SHA256 清单](r3-manifest.sha256) 摘要 `2da93a4663804b1af267383369e131c4e2e72eca9a611e64e3206a5d21c1a9cb`，不含本说明及清单本身。Docker 副本本目录 `sha256sum -c r3-manifest.sha256` 全部通过。实现者复查，不替代独立交叉验证。

## 请求 RPC 确认

主组合 D 配冻结 RPC 0.6.0 P2-RPC-R2 `sha256:c0f148d0c2aa952cc8e83c0601f5cc10350d744820efe30c7a4b7c61564c526b`，Pi 1.11.0，HTTP/SSE v1。required extension-ui/custom-ui/remote-files/subagents/session-locks，project-session-discovery 可选。A 旧旧、B 旧 Web+RPC R2、C Web R3+旧 RPC；E Web R3+RPC R1、F Web R1+RPC R2 为定向控制；旧版 Web 0.2.11 / RPC 0.5.0。Web R2 不参与。

按 RPC-WEB-PI111-PHASE2-R2-03，使用隔离回环、独立 HOME/项目、临时鉴权、本地 Provider、p2-history/p2-display/p2-timing/phase2-acceptance-extension、受控中继与原生 EventSource。重新执行 V01–V15、V12-A–R（M/N 增加上述首连两种窗口、L 双入口）、V13 A–D、V14 原五档和 G 观察、历史定向与首轮缺口；逐例 RC07 脱敏证据及独立复核。不得继承单端或历史 PASS。请确认实际身份、条件及证据范围，随后直接开展第二轮。
