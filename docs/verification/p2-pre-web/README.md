# PRE01–10 联合预检工作记录（不计入 V 项）

依据[冻结协议](../../pi111-phase2-batch1-contract.md)、RC-02、负责人 Native 授权。仅在本目录维护外置夹具及证据。未授权 Git 写入、构建产品、产品修复、发布或部署。

- [x] PRE01/02：四组逐一核对镜像、运行身份、认证版本、真实浏览器首次与刷新；禁止凭据、生产数据或宿主端口外泄。
- [x] PRE03：只读复用 RPC 交付的两个扩展，确认本地目录与可用性；不代表 RPC 侧全部场景准备完成。
- [ ] PRE04/05/06：已取得 RPC 侧混合历史、独立预期及五规模基线摘要，待双方确认子会话、fork/clone 对照和统一夹具版本。
- [x] PRE07：复用 round2 流中继，校验背压测试；为真实 Chromium 增加匹配 session 的一次性失效控制。先测未达与已处理丢响应，另测迟到、旁路和禁止二次触发。
- [x] PRE08：用隔离浏览器上下文打开同一合成会话；确认原生订阅可观测且可单独断开，另一连接不丢失。
- [ ] PRE09/10：Web 旧版混合历史 Dashboard 已采样，RPC 报告五档旧版延迟和 RSS。待双方确认文件级计数、补测口径及预算。
- [ ] 双方确认预检后才以全新数据执行 V01–15，V12 和 V13 单列，记录历史回归并交换证据。无自动重建或修改产品权限。

Ruling: 两个 network none 回环分别接一个真实 RPC、两个生产 Web 和 Chromium；仅用于预检，不作为四组正式隔离运行结果。夹具调用失败保留原始时间和脱敏原因，复验新文件。目标为检验测量手段，不预判产品通过。

## 环境与证据（2026-12-28 UTC）

[冻结身份](../p2-web-r1/README.md)。Docker 按以下完整 Image ID 创建，未使用可变标签，镜像列表的 OCI descriptor 与 ID 一致。均 linux/amd64，Web/RPC Node 22.23.2 UID/GID 1000:1000，Chromium 159.0.8154.58。无宿主端口、绑定挂载或特权；Web 2 CPU/1 GiB，RPC 和 Chromium 各 2 CPU/2 GiB。本组非 RPC 方 6 GiB 独立后端性能环境。

|角色|Image ID（sha256）|容器 ID|
|---|---|---|
|旧 RPC|b3bdcd6c3127e06fd9cd62e05fe13adb4ba36c703b334145d5f92fd60684362c|aab72ec01f1deb68efd027c4647f7870f8867affa34b1fcb9d84d182499a29d9|
|新 RPC|90a0782452b1437fed900d70e5d1f1133e61176d75106588bfb21e5373e21b0e|476d2a7f8eb50986f09befddc1b29f5367d6bbd993c1d435b764877c2bee501a|
|A 旧 Web|5758cfa073d3fb0babb03b8d9b24bcaf043b2c51c07799551847ec1169881b02|6dc42e7ebb4254f7a3df7ac327b26d2b3be7d26204c56e3bfb4e0ba6a33ca799|
|B 旧 Web|5758cfa073d3fb0babb03b8d9b24bcaf043b2c51c07799551847ec1169881b02|6c5025363564d6bfd2bafe94c8ec62482089f1a965c265bd6122252e9f8aaa88|
|C 新 Web|7fd54b42978d69ef40cd613ed23aa36bffe73a037f1d2217c17cc1f7b03a83dd|094157dbdaaa0d24242c7cce0f15aa6ade9c3bb862133857b5c95b6bbd93bc34|
|D 新 Web|7fd54b42978d69ef40cd613ed23aa36bffe73a037f1d2217c17cc1f7b03a83dd|d4ea051309783fa2a1920c15ac588a09384b5ce8f04f830f296d0b48c98f1f97|
|AC 浏览器|31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4|7c20f9332558b015c2a9f7542a06692c00f041404965c81a3ba44abc3ca917ec|
|DB 浏览器|31a6e06b0c51b7b8f2acaf8b493d09631ca8ffdc58a114554e5fcbbda67ecea4|0a02ee5be713977a8e517d287b2aad9f11dacb47241acefbf62e19681c52ec16|

复现：`rpc/` 两个扩展的 `.ts.txt` 来自 RPC 交付原件，在临时容器还原为 `.ts`，与 [slow-relay.mjs](../pi111-round2/slow-relay.mjs) 同置 `/tmp/p2`。仅限全新隔离 loopback，HOME=/tmp/p2/home、Agent=/tmp/p2/agent、独立 project、secret 指向 tmpfs 随机 0400 文件。`node setup.mjs` 启动外部中继 8092 和两个一次性初始化端口；两个 Web 分别在浏览器启动前向 8086、8087 POST /init 获取本组令牌写入各自 tmpfs 0400 文件，绝不打印。运行安装版 pi-agent-rpc 监听 127.0.0.1:8080；A/D 30141、C/B 30142。只使用指定端口 HTTP 检查，第二端口不依赖镜像固定 30141 的健康探针。8 个任务容器均已停止，保留镜像和证据。

- 07:36:50 `node check.mjs AC 0.5.0`、`node check.mjs DB 0.6.0`、两个 pi-agent-rpc-healthcheck 退出 0。[AC](archive/old/old-pre-rpc/old.txt) / [DB](archive/new/new-pre-rpc/new.txt)：直连认证、无令牌、Web 代理、live、ready 均 200/401/200/200/200；响应逐字段比对协议、版本、revision、六项能力。
- 07:40 `node pre.mjs AC` / `node pre.mjs DB` 退出 0。[AC](archive/old/old-pre/ui3.txt) / [DB](archive/new/new-pre/ui3.txt)：三行版本各首次和刷新 8/8，本地模型目录两 Provider 可见。D 在两个独立上下文的真实会话页上**额外发起**原生 EventSource，两次 connected，回环中继 0→2→1→0，另一条连接仍 OPEN。非应用自身重连、双端审批或 J10 验收。
- [中继](archive/new/new-pre-rpc/relay.txt) 3/3；`node --test control.test.mjs` [RED](archive/new/new-pre/red.txt) 缺模块 0/6 → [GREEN](archive/new/new-pre/green.txt) 6/6；`node control-browser.mjs` [浏览器故障控制](archive/new/new-pre/gate.txt) 退出 0。独立测试服务收到 0/1/1 次 POST，浏览器失败/失败/200；非 RPC 执行计数，正式 V12-O 应结合真实状态与执行副作用。
- 两端 `node p2-history.mjs /tmp/p2/home/mixed` 输出文件及独立预期同摘要，[旧](archive/old/old-pre-rpc/mixed.sha256) / [新](archive/new/new-pre-rpc/mixed.sha256)。`node dashboard.mjs A` 退出 0，旧版详情 280 tokens、0.875 USD。[首版采样](archive/old/old-pre/dash1.txt) 含 Playwright 等待，弃作基准但保留。改为页面捕获点击→面板有布局后的下一帧，[旧版原始数据](archive/old/old-pre/dash2.txt) 2 次预热 + 20 次，中位 24.5、P95 25.8、最大 25.9 ms；各窗口同会话 detail 与 agent 根路径请求数 0。仅混合小样本，不外推大历史。

### 首次异常及核对

1. FIXTURE 07:37:58 [D 创建会话断言失败](archive/new/new-pre/ui1.txt)，[诊断](archive/new/new-pre-rpc/diagnosis.txt) Web/直连均显式空工具 500 internal_error、缺省工具 200；[旧版直连](archive/old/old-pre-rpc/old-control.txt) 同样。Chat only 不载扩展 Provider，不能用它建立此测试；改用缺省工具，未将 500 本身判为合格行为。正式 Chat only 用独立 HTTP Provider。
2. FIXTURE 07:39:29 [新建空会话等待超时](archive/new/new-pre/ui2.txt)，[首次和刷新](archive/new/new-pre/diagnosis.txt) 仅 LIST、无输入框，直读详情 200 且消息数 0。加一次明确合成 prompt 并等 assistant 入历史后同流程通过。旧脚本保留在 archive。空会话恢复不据此判定。
3. ENVIRONMENT 归档校验首次 `sha256sum: ../archive/new/new-pre/current.sha256: Permission denied`，上传副本 0600 root；仅用任务容器 root 读归档复核，未改变应用用户或权限。5 个脚本 SHA、16 份 txt 敏感标记、四组响应与 8 次浏览器记录、22 个采样均核对通过。

## WEB-RPC-PI111-PHASE2-JA-01：历史预算提案

后续以 [JA-PRE-02 复算及 Web 回执](JA-PRE-02.md) 为准。下列 RPC 相对预算不作为第二套计分门槛。

RPC 侧 `docs/verification/p2-ja/preflight.md` 记录旧版 S/M/L/H/X，非 Web 重测。建议同规模旧版 B 与 R1 同环境中位和最近秩 P95 分别约束；X 两次冷进程只比最大，不能当普通组 P95。冷详情 ≤ B + max(25% B, 25ms)；热统计 ≤ B + max(50% B, 10ms, 每条 usage 0.0006ms)；同阶段峰值 RSS ≤ B + max(20% B, 32MiB)。Dashboard 两端同数据同采样方式，打开 ≤ B + max(25% B, 16.7ms)，重复开关不得触发额外统计读取。CPU、TTFB、字节及分组数保留原始值；TTFB 需单独补旧版，现有读取至 JSON 解析结束不等于首字节。发生异常先分析，不后调门槛。

请求 RPC 用独立非计时探针按目标文件统计完整读取、部分读取、遍历次数，结合代码路径核对；进程 rchar 仅辅助。探针和不注入的正式测量分档。不得多一次全文件读取或完整遍历，LIST 不逐会话聚合、delta 不全量重算。冷详情、主动打开、热统计分开，主动打开 +132B 不能算被动写入。待 RPC 明确反馈及双方确认后开计分。
