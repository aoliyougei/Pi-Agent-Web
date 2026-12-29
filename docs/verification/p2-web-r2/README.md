# P2-Web-R2 单端安装验证：FAIL，暂停交付

2026-12-28 UTC。仅 Web 单端。第二轮正式联验 NOT RUN；此处不是 V12-M 正式计分。首次安装版 editor 恢复多发一次 full，保留原产物和失败，不能以单测全绿或后续重跑放行。

## 可复核身份

- `feat/pi111-phase2-batch1`，HEAD `439e62fd1a7276cd3280f4b6c87615fa67f2f995` + 隔离工作树；[执行计划](../../superpowers/plans/2026-12-28-p2-web-r2.md)。Web 0.2.12 / upstream 0.8.11 / Contract 0.1.0。未改版本与协议。
- 10:18:40 UTC 仅本地 `pi-agent-web:0.2.12-p2-r2-candidate`，Docker ID 和 OCI descriptor 均 `sha256:bb775b6e0e1421bd9ff58a5fe0a0f10b7b354964db217b9b449bcabc52de7c5c`。Docker list 345268424 B，inspect Size 85295304 B，口径未核定；无远端发布摘要。
- 工程容器 `fa3f8b123ea41bf19e382592761ab83701a730323cb9eef6eb3c21d57a2fead4` 使用独立 `/build/p2r2`，原 `/build/p2r1` 未覆盖。R1 输入 703 项和首轮正式验收 190 项清单校验成功。仅复制原依赖，fs-ext 加载和 workspace build 通过。R2 [输入](r2-archive/input.sha256) SHA-256 `375e7065fe495d17f3ea15837286b27c3b9787c9125b213960046a4fa9751e7c`，按 R1 路径逐项重新计算，并与生产 COPY 后层 `ad7193fe15d9d8a9961a61a4582d177bbd3aec079ae429a4fd2b020dfe69e7b4` 容器 `adfd0943856e6fd1b68e5ac4fd9adc11365871b56d385a34960168093acba03e` 独立枚举的全部 703 个文件逐字节 cmp 一致（不含 node_modules，无源码链接，不含权限信息）。与 R1 不同 10 个：ChatWindow、SessionInfoPanel 及其测试、useAgentSession 及 pending 测试、pending-extension-ui、三语、pi111-phase2-browser-check。构建后仅增加 docs 证据，排除于生产输入。
- 26 步 classic builder，linux/amd64，npm ci 缓存 ab6ff0aac05c。Next 16.3.1 webpack 首次 TLS 建连中断，原进程自动 Retry 1/3 后成功，编译 49s、TS 16.3s、静态页 17/17，完成层 `e87f51e2c413793596e3b0c79cdef74687f8aeea594816ed2b1c78727470d147`。
- 安装版 `a76e2994925e6b25aea09d6cc38340d4ea9715b0d21b576f4ee22e998ebbef4d` 2 CPU/1 GiB，Node 22.23.2，UID:GID 1000:1000；Chromium 159.0.8154.58 容器 `23072b1c096c2197b663a8e348a09a625b43c615c6d1f2b8be6dd01870fbca01` 2 CPU/2 GiB，镜像 `31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4`。network none 共享回环，不映射端口。临时 HOME、0400 随机令牌，原 [HTTP 夹具](../p2-web-r1/http-fixture.mjs) SHA `f01e432ecca4d93bff2bd01dc89aceb2b940e6c1fcb17a8aa86d83d80731811b`，不是 RPC 候选。

## 工程证据

[r2-tests](r2-tests/) 为脱敏测试摘要，原始输出保留工程容器 `/tmp/r2-evidence`。交互专项 11/17 → 17/17，核验失败阻止提交 17/18 → 18/18，命令无 SSE 终态与矛盾期限 18/20 → 20/20；面板 4/6 → 6/6。Web 首次 678/678，补测后 680/680；Contract 8/8，中继 3/3，tsc --noEmit、[28 文件](r2-tests/lint-files) eslint --max-warnings 0 与 sh -n build-image.sh 退出 0。以上不包含安装版后新增的独立失败复现。

安装版 healthy，pi-agent-web-healthcheck 退出 0。[代理](r2-http/proxy.txt) 200/200/200/200/401/200，full no-store。版本首次与刷新 6/6。其他套件第一阶段 3/3、Dashboard 3/3、历史兼容 9/9。见 [状态](r2-browser/status) 与 [脚本摘要](r2-browser/sums)。第二阶段脚本使用 Web 正式页面 + 模拟 HTTP、合成 EventSource，不是原生 RPC 联验。整套首跑在 dialogs 中断，后续独立场景见 [independent](r2-browser/independent)：模型 3/3、可用性 3/3、10001 组 3/3（1440/390/320，折叠零行、首/次页各 50、末页 1、用途切换、收起，detail 增量 0；不替代 V14 原样本）。

## WEB 阻塞：首连打断进行中的被动正文恢复

- [首次失败](r2-browser/pi111-phase2-browser-check.txt)：`node pi111-phase2-browser-check.mjs`，默认 backend、`/?session=web111`、cwd `/tmp/fixture`，切入 editor 待办再打开页面。断言 line 41：`fullReads` 期望 1，实际 2。独立[诊断脚本](r2-browser/trace.mjs) SHA `790ef34b007b5bd9de2d960c1c5144d182fdf9216385c4f89b92e58c6a11949a` 只补观测，`node trace.mjs dialogs` 同样失败。[网络时序](r2-browser/trace-dialogs.txt)：1798454547411 最小状态完成，7423 connected，7424 首 full 开始，7472 failed，7487–7491 再读最小状态，7503–7508 再次 full，7518–7523 再核验。计数为夹具收到的 GET，不是两次审批，也不能据此断言真实 RPC 处理了两次。
- `PendingDialogs.connect(false,1)` 调用 `reconcile`，有 reader 或 requests 就 `check`；`begin` 使旧票据失效并中止 controller。新摘要仍有同一 ID 且本地缺正文，因而再取 full。独立 [Node 复现](first-connect.test.mjs)：工程根执行 `node --test docs/verification/p2-web-r2/first-connect.test.mjs`，[退出 1](r2-repro/red.txt)。有效请求 `full → summary → full → summary`，失效对照 `full → summary` 且未展示。问题无需 RPC 即可复现。建议后继候选仅合并同会话首次连接与在途正文，仍须连接后最小摘要确认，保留终态、跨会话/代次失效以及手动重查；不可放宽 full 次数。
- FIXTURE：独立 stats [首次读取过早](r2-browser/stats.txt)，刚展开只有摘要和范围文字；观察版通过。仅在原断言前等待首条分组实际挂载的 [stats-ready.mjs](r2-browser/stats-ready.mjs) SHA `9b4df3654e68fd18f7cc92d39ca012156c64e9140095c99105613def6f74a856`，`node stats-ready.mjs stats` [3/3](r2-browser/stats-ready.txt)。未改变候选内容或覆盖旧证据。

R1 Web 7fd54b42978d… 和 RPC 90a0782452b1… 本地标签保留。未写 RPC 仓库、未修改 SDK、未提交合并、推送、发布或部署。后继产品修改按既定规则升 Web R3，不替换 Web R2；新身份及配对须另行确认。
