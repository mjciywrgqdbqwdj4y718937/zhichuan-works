# 目录与模块说明

本文档说明脱敏包每个部分的职责、输入输出、依赖关系和建议修改入口。

> 当前目录为本地演示部署版（2026-12-21）：已接入 `personas/xiaoshanshan.md`、`data/` 合成演示数据与 `.env`；原始脱敏包没有这些内容。下文保留原始模块说明，与本地部署相关的变化见各节备注和 `README.md`。

## 顶层文件

### package.json

定义 Node.js ES Modules 项目、最低运行版本、启动命令和测试命令。项目没有第三方运行依赖。

### .env.example

列出运行时可能需要的环境变量，所有值均为占位符。真实凭据只能在部署环境中注入。

### config.example.json

提供非敏感配置结构。复制到 `data/config.json` 后才能成为本地运行配置；默认人设字段为空。

### README.md

面向接收者的启动、测试、隐私边界和开发顺序说明；当前版本另外记录了 B 状态核实结果、已验证项与已知缺口。

### SANITIZATION.md

记录本包保留、移除、替换和未验证的内容，便于外发前复查。

## server

### server/web.js

网页服务的主入口，也是目前最大的单体文件。它负责：

- HTTP 服务、静态页面和接口路由。
- 访问令牌登录、安全 Cookie、会话签名和写请求来源校验。
- 聊天、历史、重置、图片识别、搜索和记忆巩固接口。
- 陪伴设置、主动消息、签到、日记和已读接口。
- 接口限流、请求体限制、安全响应头和错误映射。
- 每日记忆巩固和主动消息调度。

优化时建议先拆成 `auth`、`routes`、`chat-service`、`companion-service`、`static` 和 `scheduler`，但保持现有 API 路径兼容。

### server/public/index.html

手机优先的聊天页面，包含页面结构、样式和浏览器端交互。负责登录、发送消息、展示气泡、历史恢复、识图和搜索入口。目前为单文件实现，后续可拆分 CSS 和 JavaScript。

### server/public/companion.html

陪伴管理页面，负责主动消息列表、已读、频率档位、暂停、免打扰、签到和日记。

### 两个 webmanifest 文件

分别定义聊天页和陪伴页的 PWA 安装元数据。它们不代表已经具备完整离线能力。

## src

### src/config.js

合并默认配置、`data/config.json` 和环境变量。脱敏包把 `defaultPersona` 设为空；当前本地部署在 `data/config.json` 中设为 `xiaoshanshan`。读取 JSON 时会剥掉 UTF-8 BOM（Windows 编辑器/PowerShell 常见），避免整份配置静默回退默认值。这个文件仍包含较多历史通道配置，优化时可以按网页服务实际使用字段拆分。

### src/persona.js

人设接入接口。读取 `personas/<id>.md`，解析可选 front matter（同样容忍 UTF-8 BOM），并把私有提示词注入聊天消息。脱敏包只保留加载器；当前本地部署已接入 `xiaoshanshan.md`。

### src/chat.js

调用 OpenAI 兼容聊天接口，读取模型凭据，构造 system、动态上下文、历史和当前用户消息，并记录通用用量信息。

### src/memory.js

管理短期对话历史和归档。包含历史窗口、压缩摘要、追加轮次和清空短期上下文；运行数据写入 `data`。

### src/engram.js

长期记忆的底层存储与评分实现，负责条目读写、原子保存、强度和状态数据。

### src/memoryblock.js

从长期记忆中选择常驻内容和本轮相关内容，生成注入模型的记忆块，并在对话后进行在线强化。

### src/consolidate.js

把对话归档抽取为候选长期记忆，执行合并、强化、冲突和遗忘处理，并维护巩固游标。该任务可能调用模型。

### src/output.js

处理模型输出，包括动作括号清理、气泡拆分、数量调整、表情标记提取和通用符号兜底。

### src/companion.js

主动消息状态机和陪伴数据存储。负责轻中高频率、冷却、每日上限、免打扰、暂停、去重、并发预留、推送状态、签到和日记。

### src/vision.js

将图片提交给视觉模型并返回客观描述。网页服务负责限制请求大小和清理临时文件。

### src/websearch.js

生成搜索查询、调用搜索能力、过滤和格式化来源，再把搜索结果作为聊天上下文。

### src/searchbudget.js

记录搜索次数并执行小时与每日预算限制，防止无界模型和搜索成本。

## personas

当前包含接入说明 `README.md` 与本地演示人设 `xiaoshanshan.md`。该人设由原 410B 占位、陪伴页主动消息文案与合成记忆线索扩写而来，不含真实用户隐私；磁盘上未找到负责人原始完整人设，正式版提供后应整份替换。部署方也可继续添加 `personas/<id>.md`，并通过 `defaultPersona` 或 `webPersona` 选择。

## data

原始脱敏包只包含说明和空目录标记；当前本地部署包含合成演示数据：`companion.json`（27 条主动消息、3 条签到/日记）、`config.json`、`memory/`（10 条长期记忆、1 轮短期历史、归档）、`archive/`、`metrics/`。这些数据由 `scripts/seed-demo.mjs` 与 2026-12-21 的清理生成，不含真实用户隐私，但仍不应进入共享仓库。

## test

### web.test.mjs

覆盖网页鉴权、限流、聊天结构、历史、输出流水线、静态资源、记忆巩固调度和错误处理。测试服务未显式传 `dataDir` 时使用临时目录，避免读写项目 `data/`。

### companion-web.test.mjs

覆盖主动消息规则、陪伴数据持久化、陪伴接口、页面资源及主动额度与用户聊天的隔离。

### companion-release.test.mjs

覆盖发布关键路径，包括频率重启保持、并发去重、暂停调度、推送失败、Cookie、来源校验、会话篡改与过期。

### consolidate.test.mjs

覆盖长期记忆抽取、解析、幂等、游标、分批和失败恢复。

### engram.test.mjs

覆盖长期记忆的存储、检索、衰减、强化、冲突、遗忘和性能边界。

### smoke.test.mjs

覆盖主要记忆链路的集成行为。

### persona-contract.test.mjs

确认本地部署已接入 `xiaoshanshan` 人设且正文不再是占位、缺失人设返回 `undefined`，并验证部署方提供的人设对象可以通过公共接口注入。

## 主要数据流

1. 浏览器向 `server/web.js` 登录并取得安全 Cookie。
2. 聊天请求经过鉴权、限流和输入校验。
3. 服务读取私有人设接口、短期历史和长期记忆块。
4. `src/chat.js` 调用模型，`src/output.js` 整理回复气泡。
5. `src/memory.js` 归档本轮内容，`src/memoryblock.js` 更新相关记忆强度。
6. 定时任务由 `src/consolidate.js` 将归档巩固为长期记忆。
7. 主动消息由 `src/companion.js` 判断频率和免打扰规则，再可选提交手机通知。
