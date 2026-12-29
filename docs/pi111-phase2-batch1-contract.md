# Pi 1.11.0 第二阶段第一批：Web / RPC 冻结接口

2026-12-28。依据双方 `WEB-RPC-PI111-PHASE2-01` 至 `-03`、`RPC-WEB-PI111-PHASE2-01` 至 `-03`；字段以 `-02` 细化稿及 `-03` 最终确认（特别是 R04）为准。本页记录协作约定，不是当前版本已支持字段的声明，也不是验收结果。参见[原始征求意见稿](pi111-rpc-display-request.md)和 [Web 设计稿](superpowers/specs/2026-12-28-pi111-phase2-batch1-design.md)。

- 基线：Web `v0.2.11` / `439e62fd1a7276cd3280f4b6c87615fa67f2f995`；RPC `v0.5.0` / `fda017dc7f74dc3123f373df0d9f68f97eed31d1`；Pi `1.11.0` / `968e93846beaa5c881d32ed95dd8b7be072e323f`，保留 RPC 合规适配。
- HTTP/SSE v1、必需能力、现有可选能力、准入、鉴权、cwd、锁、事件顺序、cursor、重放、背压及原字段语义不变；不新增 capability、不改官方产品源码。下文为浏览器路径，RPC 对应前缀 `/internal/v1`。原命令成功封装不变。
- 新字段按存在性降级，不以版本号猜支持，不因缺省拒连。读展示数据不切模型、不启动推理或认证、不改配置或历史、不预加载 LIST、不引入高频轮询。禁止将请求头、凭据、私有推理、工具参数、任意扩展对象或完整交互正文写入证据。

## R01 / P01：聊天模型目录

`GET /api/models?cwd=…` 的 `modelList[]` 保留 `id/name/provider` 和原有顺序，增加 `metadata?: ModelMetadata`。其余模型、Thinking、默认项及告警字段不变。

```ts
interface ModelMetadata {
  type?: "chat";
  contextWindow?: number;
  maxTokens?: number;
  input?: string[];
  reasoning?: boolean;
  label?: string;
  rank?: number;
  providerRecommended?: boolean;
  pricing?: ModelPricing;
}
interface ModelPricingRates {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}
interface ModelPricingTier extends ModelPricingRates { inputTokensAbove: number }
interface ModelPricing extends ModelPricingRates {
  currency: "USD";
  unitTokens: 1000000;
  imageOutput?: number;
  tiers?: ModelPricingTier[];
}
```

RPC 从当前 cwd 的 SDK 生效聊天模型投影，不额外发现模型。窗口和最大输出是正安全整数 Token；输入只认可当前支持的 text/image。短标签去控制字符、限长、按文本处理。缺失不补 false 或 0。rank、Provider 明确推荐、用户默认、当前选择、执行条件相互独立。推荐 ID 不可信或不可得时省略，不主动探测。图片输入不表示图片生成。

四项基础费率完整、有限且非负；缺项、无效或分档异常则省略整个 pricing。有效零值可能由 SDK 合成，不代表免费。单位 USD/百万 Token；图片输出价只在顶层。`input + cacheRead + cacheWrite` **严格大于**阈值时取最高匹配档，应用于完整请求，非超额累进。目录价仅供参考，不重算历史账单。

## R02 / P02：选择身份与可用性

`GET /api/sessions/{id}` 的 `modelAvailability?`、被动 `GET /api/sessions/{id}/state` 的 `state.modelAvailability?`、`get_state` 成功数据中的 `modelAvailability?`：

```ts
type ModelAvailabilityStatus = "configured" | "unavailable" | "unknown";
type ModelAvailabilityReason = "provider_unavailable" | "model_unavailable" |
  "authentication_required" | "configuration_error" | "unknown";
interface ModelAvailability {
  provider: string;
  modelId: string;
  status: ModelAvailabilityStatus;
  source: "runtime" | "history" | "catalog";
  placeholder?: boolean;
  reason?: ModelAvailabilityReason;
  inVisibleScope?: boolean;
}
```

身份与状态同次采集；身份不可识别则省略对象。Runtime 实际选择优先：`state.model.id` 对应 `modelId`，不要求热详情的 runtime 来源与 `context.model`（可能是物理响应）相同。已标记的不可执行占位对象优先于目录恢复；不按名称、数值或错误文本推断。`placeholder` 缺省不是 false；`inVisibleScope:false` 可与 configured 共存。configured 不是外部请求成功保证，unknown 不报警；仅 unavailable 使用可信原因。无 Runtime 允许历史身份 + unknown，不为判断启动 Runtime。保留历史模型保护、明确选模和原发送拒绝/草稿恢复语义。

## R03 / P03：会话全文件用量

`GET /api/sessions/{id}` → `stats.usageBreakdown?`；`get_session_stats` → `data.usageBreakdown?`（Web 命令助手解包后直接读统计对象）。两条链路复用同一统计器，同份条目快照应一致。保留 `stats.cost:number` 及可选 `costSource`。

```ts
type CostSource = "provider" | "estimated" | "mixed";
interface CostCoverage { knownCount: number; missingCount: number }
interface UsageBucket {
  usageCount: number;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  totalTokens: number;
  cost?: number;
  costSource?: CostSource;
  missingCostCount: number;
}
type ModelUsageBucket = UsageBucket & (
  | { provider: string; modelId: string; unattributed?: false }
  | { unattributed: true }
);
type UsagePurpose = "conversation" | "compaction" | "branch_summary" |
  "cache_warm" | "tool" | "unknown";
type PurposeUsageBucket = UsageBucket & { purpose: UsagePurpose };
interface UsageBreakdown {
  scope: "session_file_all_entries";
  costCoverage: CostCoverage;
  byModel: ModelUsageBucket[];
  byPurpose: PurposeUsageBucket[];
}
```

| 纳入的 usage | 模型视角 | 用途视角 |
| --- | --- | --- |
| Assistant | provider 与 `responseModel ?? model` | conversation |
| ToolResult | 未归属 | tool |
| 压缩、分支摘要 | 未归属 | compaction、branch_summary |
| 独立 usage | 记录的 provider 与 model | 明确声明 cache_warm 时归该类，其余 unknown |

- 会话文件全部分支，含压缩前历史。每条纳入的 usage 在每个视角只计一次，不相加两个视角。身份不完整归未归属，不用分隔符拼接身份、不解析 note。无 usage、null 或明显错误类型不计；有对象但 Token 和费用全零仍计。usageCount 不是请求数。空集合返回两个空数组和 0/0 覆盖，不补空组；缺字段表示未提供。数组顺序不是身份。
- 不递归子会话、不反拆已汇总的工具或压缩用量，不另计嵌套用量。fork/clone 按各自文件；不对第三方重复写入做启发式去重。统计不是跨文件去重账单。
- 历史 `cost.total` 沿用有限数值判断（包括 0 和历史负值），`totalFromProvider === true` 为实报，其他有效总额为估算，已知来源混合才是 mixed。全缺失的桶省略金额和来源，部分缺失保留已知总额和来源；每桶必带 missingCostCount。目录价校验不是历史金额规则。
- 两视角分别满足：记录数之和 = knownCount + missingCount；缺失数之和 = missingCount；每桶缺失数在 0 与记录数之间。四个 Token 分量分别与总统计相等，每桶 totalTokens = 四项之和；不再加 reasoning、imageOutput、cacheWrite1h。已知金额分别合计约等于旧 cost；普通夹具容差 `abs(a-b) <= 1e-9 + 1e-9 * max(abs(a), abs(b))`，大历史实测评估。校验不使用格式化金额。
- `entry_appended` 且 `entry.type === "usage"` 为失效信号，不直接累加，不假设全部写入都有事件。复用结算、成功压缩、导航、重开及重同步读取。无严格版本号或 snapshotHint，不按条目数量、leaf 或相同标量判新旧。

## R04 / P08：普通交互与恢复

```ts
type ExtensionUiBlockedKind = "permission" | "question" | "auth";
type PendingExtensionUiSummary =
  | { id: string; method: "select" | "confirm" | "input";
      blockedKind?: ExtensionUiBlockedKind; expiresAt?: number }
  | { id: string; method: "editor"; expiresAt?: number };
```

- `extension_ui_request` 及完整 `OrdinaryExtensionUiRequest` 只在 select、confirm、input 增加 `blockedKind?`；未提供或非法则缺省，不按 method 虚构分类。editor、custom、notify、状态帧及响应验证不变。method 决定控件，分类不决定权限。
- `GET /api/sessions/{id}/state` 的 `state.pendingExtensionUi?` 及 `get_state` 的对应字段默认是 `PendingExtensionUiSummary[]`。无 title、message、options、placeholder、prefill、用户输入、私有配置或 custom 正文。字段缺失兼容旧行为，空数组才表示无待办，`running:false` 表示无 Runtime，HTTP 失败为未知；保留 403/404/409 等错误语义。
- 仅显式 `GET /api/sessions/{id}/state?pendingExtensionUi=full` 返回同字段的 `OrdinaryExtensionUiRequest[]`，可并存 cwd。未识别模式不扩大投影。`get_state` 不接受完整模式。仅在最小状态确认有待办且本地无正文时按需读取；旧 RPC 不主动请求 full。不走 `agent.open()`，不创建 Runtime。RPC、代理及浏览器全链路 no-store；仅保留处理所需的临时内存，不进普通状态缓存、日志或持久化。
- 原请求 ID、分类、timeout（毫秒）及 expiresAt（Unix 毫秒）不重置。RPC 只投影采集时有效的普通请求，对无效响应或已失效 ID 拒绝处理。恢复时按会话、连接代次、请求身份、过期时间及权威集合核验，不以等待时长判断历史结束，不新增 replay_end。已知更新的完成/取消/过期优先于旧响应；核验前不弹窗、不响铃、不通知。未确认提交结果不自动重发。多客户端以重连和权威校正为准，不承诺瞬时同步。

## R05：共享边界

双方按路径同步 `packages/agent-contract/src/events.ts` 的 `ExtensionUiBlockedKind` 及上述三种请求的可选字段。基线 blob `137edd7a4a7ed03e04cb5acad6c193ff0dcc51ab`。不覆盖其他 Contract 文件、不迁移到 display.ts。最小投影和 P01–P03 在各自模块维护，使用相同脱敏样例核对。Contract 基线 0.1.0，包版本及正式产品版本另定。

## 验收清单（待执行，不是结果）

- [ ] V01 聊天模型生效元数据与 overrides；不混入非聊天目录。
- [ ] V02 同 ID 不同 Provider、动态/虚拟模型及扩展。
- [ ] V03 显式零、SDK 合成零、缺失、异常价格、阶梯阈值前/等于/后。
- [ ] V04 不可用占位、未认证、作用域与配置歧义。
- [ ] V05 冷热恢复、重启、切换乱序、虚拟选择与物理响应。
- [ ] V06 全文件、分页、压缩、分支及摘要，两统计入口对照。
- [ ] V07 两视角各自记录、缺失、四分量、总量、已知金额守恒。
- [ ] V08 零、全缺失、部分缺失、混合来源、空集合。
- [ ] V09 子代理、独立 usage、fork/clone 及已合并记录边界。
- [ ] V10 重复 SSE、独立 usage、统计失效、同额不同分类、迟到响应。
- [ ] V11 三种合法分类、旧扩展、非法分类、editor 与 custom 不变。
- [ ] V12 见下列 18 子项，分开记录，不叠加为独立总数。
- [ ] V13 旧 Web/旧 RPC、旧 Web/新 RPC、新 Web/旧 RPC、新 Web/新 RPC 四组合。
- [ ] V14 合成大历史记录冷详情/热统计耗时、CPU、峰值 RSS、分组内存、JSONL 读取次数、连续事件与分页。单次详情不新增第二次完整读取，单次聚合不新增第二次完整遍历，LIST 不逐会话聚合，delta 不全量重算，不递归子会话。阈值按实测基线另定。
- [ ] V15 鉴权、cwd、文件边界、锁、历史保护及零额外推理/认证。

| V12 | 通过条件 | V12 | 通过条件 |
| --- | --- | --- | --- |
| A | 待确认断线后原 ID 恢复一次 | J | 重连不延长过期时间 |
| B | 已响应的历史确认不重开 | K | 旧扩展不变 |
| C | 离线超时不复活 | L | 非法/过期提交被拒绝 |
| D | SDK 取消后不恢复 | M | 本地缺正文时按需被动恢复一次 |
| E | 无 cursor 恢复当前有效请求 | N | 获取正文期间结束不复活 |
| F | 历史和实时交叠，旧不误开新不丢 | O | HTTP 结果未知不自动再次审批 |
| G | 迟到核验不覆盖新交互 | P | 另一客户端已处理，重连不复活 |
| H | 跨会话隔离 | Q | 默认状态无正文及 editor 预填 |
| I | 无 Runtime 被动查询不启动 | R | 多请求独立处理不覆盖 |

V12 核对真实 pending、浏览器控件与通知、ID、原期限、实际提交次数、Runtime 创建次数及响应字段边界。模拟证据不能替代真实候选。P04–P07、正式候选及联合验收不在本次单端授权内。
