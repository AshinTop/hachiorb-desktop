# HachiOrb Desktop — Windows 桌面宠物与 AI Agent 状态球

![Windows x64](https://img.shields.io/badge/platform-Windows%20x64-0078D4?logo=windows&logoColor=white) [![Latest release](https://img.shields.io/github/v/release/AshinTop/hachiorb-desktop?include_prereleases&label=latest%20release)](https://github.com/AshinTop/hachiorb-desktop/releases/latest) [![Downloads](https://img.shields.io/github/downloads/AshinTop/hachiorb-desktop/total?label=downloads)](https://github.com/AshinTop/hachiorb-desktop/releases)

HachiOrb 是 Windows 桌面悬浮宠物（desktop pet），也为 **Codex、Cursor、WorkBuddy 和 Grok Bot** 提供轻量的本机 AI Agent 状态显示。小球把思考、执行、等待授权和完成等 Hook 事件带到桌面，让你不用一直切换窗口也能知道 AI 工具最近在做什么。

如果 HachiOrb 对你有帮助，欢迎在 GitHub 点亮 [⭐ Star](https://github.com/AshinTop/hachiorb-desktop)，让更多使用 Codex、Cursor 和 WorkBuddy 的人发现这个项目。

![HachiOrb Desktop 桌宠与 Codex、Cursor 状态卡片功能示意图](docs/images/hachiorb-hero.svg)

> 上图为功能示意图，不是应用运行截图；状态卡片用于展示支持的事件类型。

## Grok Ball Pro：9 款球体与 42 种表情

HachiOrb v1.5.0 接入了 [AshinTop/grok-ball-pro](https://github.com/AshinTop/grok-ball-pro) 的 SVG 动画引擎，不是 GIF 或静态图片替代。球体与表情分别控制，AI Agent 状态联动仍可独立切换表情。

| 球体 | ID | 球体 | ID |
|---|---|---|---|
| 经典白球 | `classic` | 经典黑球 | `midnight` |
| 阿信粉球 | `encore` | 怪兽红球 | `red` |
| 玛莎黄球 | `sunshine` | 石头绿球 | `jade` |
| 冠佑眼镜蓝球 | `backbeat` | 蓝色梦想倔强卜卜 | `night-seed` |
| 胡萝卜卜卜 | `sprout` |  |  |

**切换方法：** 右键桌面小球，或者右键 Windows 系统托盘中的 HachiOrb 图标 →「切换球体（9 款 · Grok Ball Pro）」→ 选择造型。已选择的球体会保存至当前用户的设置，重新启动后恢复。切换球体**不会重置当前表情，也不会改变 AI Agent 的运行状态**。

表情菜单提供 **42 种表情**（原版 32 种，加上 Pro 的 `22–25`、`42–47` 共 10 种），包括思考、忙碌、完成、等待输入等。若想预览九球造型与更多动态表情，可访问 [Grok Ball Pro 演示](https://ashintop.github.io/grok-ball-pro/)。

## 消息中心

发送后输入框立即清空，同一会话在结果返回前只允许写草稿。消息支持 Markdown 标题、列表、表格、引用、代码和网页链接。

有 Agent 在思考或工作时，右上角灯泡显示数量，点击展开任务。空闲时灯泡收起，右键选择「查看任务与最近完成」可回看。点击球体右下缘的信封查看消息。

点击小球右下角的信封或双击小球。左侧显示每个工具最近上报的状态，等待授权优先于等待回答和表情试演。切换球体、预览 42 种表情，或让小球做出 12 组连贯反应。

- 小助手离线查询任务、时间和未读数。
- Grok Bot 可选接入社区版 gbot，同步回复、主动收件并发送文本。须先登录并单独安装兼容的 gbot。
- 模型对话可接本地或 HTTPS Chat Completions 服务。
- 本机消息桥支持令牌、去重、排队、回执和重启恢复。

### 按工具查看配置步骤

[从第一次配置开始](INTEGRATIONS.md) · [Codex](INTEGRATIONS.md#codex) · [Cursor](INTEGRATIONS.md#cursor) · [WorkBuddy](INTEGRATIONS.md#workbuddy) · [Grok Bot](INTEGRATIONS.md#grok-bot) · [通用消息桥](INTEGRATIONS.md#通用消息桥) · [模型对话](INTEGRATIONS.md#模型对话)

消息中心按任务动态、Grok Bot、其他会话分组。点击组名可折叠，未读数保留在标题。个人 Bot 达到 5 个后，可以按名称或 ID 查找。

## 功能一览

| 功能 | 说明 |
|---|---|
| **HachiOrb Windows 桌面宠物** | HachiOrb 提供无边框、透明背景的悬浮小球，可拖到桌面任意位置；支持鼠标跟随、轻点旋转、42 种表情、9 款可保存的球体和托盘设置。 |
| **桌面交互** | 鼠标移动时眼睛跟随；轻点旋转；托盘菜单提供 9 款球体、42 种表情、尺寸、置顶、鼠标穿透、隐藏和退出。 |
| **AI Agent 状态监控** | 通过 Hook 接入 Codex、Cursor、WorkBuddy；支持 thinking、working、等待授权、完成和错误等状态事件。Grok Bot 可显式发送状态。 |
| **多工具并行状态** | 不同 AI 工具分别保留最近状态；托盘可查看各工具的最近上报记录。 |
| **本机优先和隐私** | 状态接口绑定 `127.0.0.1`；公开的状态接口不包含回复。可单独选择在本机加密保存 Codex 和 Cursor 最终回复。 |

### AI 状态联动的工作方式

![Codex、Cursor、WorkBuddy Hook 经由本机状态接口更新 HachiOrb 的流程图](docs/images/agent-status-flow.svg)

状态来自 AI 工具实际触发的 Hook，不代表读取模型内部思维过程。当前按 AI 工具汇总状态，同一个工具里的多个并行对话不会分别显示。HachiOrb 不会自动批准权限请求，也不会把状态内容发送到互联网。

## 下载和安装 Windows 便携版

从 [v1.5.0 下载页](https://github.com/AshinTop/hachiorb-desktop/releases/tag/v1.5.0) 获取 Windows x64 ZIP 和 SHA-256 校验文件。

1. 将 ZIP **完整解压**到固定目录，例如 `C:\Apps\HachiOrb`。不要直接在压缩包里运行，也不要只复制 `HachiOrb.exe`；程序运行依赖必须和 EXE 放在一起。
2. 双击解压目录中的 `HachiOrb.exe`。桌面会出现动态表情球，系统托盘会显示 HachiOrb 图标。
3. 右键小球或托盘图标打开菜单；按住鼠标左键拖动小球可调整位置。

便携包中的 `licenses/` 目录包含 HachiOrb 和 Grok Ball 原版运行时的许可文本。重新分发便携包时，请保留这些文件。

运行桌宠本身不需要安装 Node.js。当前构建未进行 Windows 代码签名，SmartScreen 可能显示未知发布者；请从本项目 Release 下载，并使用同一页面提供的 `.sha256` 文件核对 ZIP。

## 安装 Codex、Cursor 和 WorkBuddy Hook

若要让 AI 工具上报状态，需要 **Node.js 22 或更新版本**。这是 Hook 安装的运行环境要求，不是 HachiOrb 桌宠的运行要求。

1. 先启动 `HachiOrb.exe`。
2. 在解压目录双击 `setup-agent-hooks-windows.bat`。请使用与 Codex、Cursor 和 WorkBuddy 相同的 Windows 用户账户运行。
3. 安装完成后，完全退出并重启对应的 AI 工具，再提交一条新任务测试。

安装器会自动配置 Codex 生命周期 Hook、Cursor Hook，并把 HachiOrb 本地 Hook 插件注册到 WorkBuddy Desktop。它会保留已有 Codex `notify` 和其他工具的 Hook；改动配置前会创建 `.hachiorb-backup-*` 备份。遇到格式不支持或配置冲突时，安装器会报告错误，不强行覆盖。

没有 Node.js 时，PowerShell 后备安装方式可配置 Codex 和 Cursor；WorkBuddy Desktop Hook 需要 Node.js。为了一次配置三个工具，请先安装 Node.js 22+。WorkBuddy 必须完全退出（包括托盘进程）后再重启，才能加载插件。

`test-agent-connection-windows.bat` 可以检查 HachiOrb 本机状态接口是否可连接。连接测试成功只说明本地接口可用，不代表 AI 工具 Hook 已触发。

## 桌宠与任务消息

「表情 → 桌面习惯」可在 96、120、140、160、180、220、260、300、360、420 px 中选择。经典白球和黑球支持自动朝向当前屏幕中央，或手动固定向左、向右。托盘也能切换。

「连接」可以选择接收 Codex 和 Cursor 的任务进度与最终回复。首次使用请更新随包提供的 Hook。回复仅在本机 Windows 账号下加密保存。Grok Bot 可按当前账号列出全部个人 Bot，每个会话独立收发。

## 状态和隐私

AI Hook 把事件发送到本机状态接口 `http://127.0.0.1:4173/api/state`。若默认端口已占用，HachiOrb 会尝试 `4174` 或 `4175`，实际端口可从系统托盘查看。只有 HachiOrb 正在运行时才能收到新的事件；之前发生的事件不会回放。

状态接口只接收短标签和状态。开启「接收最终回复」后，Codex 从本机新增的任务事件中提取最终答复，Cursor 通过 Windows 本机命名管道配对回复与结束事件。两者的回复只在本机加密保存。首次启动可能联网下载经 SHA-1 校验的 Grok Ball Pro 固定版本动画引擎；后续缓存后可以离线运行。

## 常见问题

- **小球没有出现：** 确认 `HachiOrb.exe` 仍在运行，检查系统托盘的 HachiOrb 图标，并从菜单恢复桌宠显示。
- **AI 正在工作，但小球没变化：** 确认 HachiOrb 已启动；重新运行 Hook 安装器；完整退出并重启对应 AI 工具；用新任务触发 Hook。安装脚本的输出会说明成功或具体错误。
- **WorkBuddy 一直显示待机：** 检查安装器是否成功注册 WorkBuddy 插件，确认 `node --version` 为 22 或更新版本，然后完全退出 WorkBuddy 再打开。
- **连接测试通过，状态仍不变化：** 连接测试只检查本机接口。还需确认 AI 工具触发了 Hook，并在事件发生时保持 HachiOrb 运行。
- **提示配置格式不支持：** 安装器会保留原文件；检查配置目录中的 `.hachiorb-backup-*` 备份，再按照错误信息手动合并。
- **找不到消息中心或 9 款球体** 请核对版本号并使用 v1.5.3 或更新的便携包。

## 更新 HachiOrb

1. 退出正在运行的 HachiOrb。
2. 下载新版 ZIP 并完整解压到新目录，保留解压目录中的全部文件。
3. 启动新版 `HachiOrb.exe`。新版若包含 Hook 修复，再运行新版 `setup-agent-hooks-windows.bat`，然后重启对应 AI 工具。

## 从源码构建

需要 Windows x64、Node.js 22+ 和首次下载上游动画资源时的网络连接：

```powershell
npm ci
npm run fetch:engine
npm test
npm run pack:win
```

便携构建目录是 `release/HachiOrb-win32-x64`，其中的 `HachiOrb.exe` 需要与整个目录一起分发。

## 测试与发布状态

自动化测试覆盖状态优先级、安装器、表情、消息接口、去重及故障处理。Windows 本机验收使用独立配置及测试对端。第三方账号、实时 Hook 和其他电脑上的运行效果取决于安装环境。

## 版本更新记录

历次功能变化与 Bug 修复统一记录在 [CHANGELOG.md](CHANGELOG.md)，README 不再按版本列更新明细。

## 致谢

感谢 [Grok Ball Pro](https://github.com/AshinTop/grok-ball-pro) 项目——这是 HachiOrb 作者维护的 SVG 表情球项目，也是 [TyCoding/grok-ball](https://github.com/TyCoding/grok-ball) 的 fork。Grok Ball Pro 自身的许可见其 [MIT License](https://github.com/AshinTop/grok-ball-pro/blob/main/LICENSE)。

HachiOrb v1.5.0 使用经固定提交和校验的 Grok Ball Pro SVG 动画运行时（9 款球体、42 种表情）；继承的上游实现保留 `tycoding` 的 MIT 许可证与版权信息，见 [`third_party/LICENSE.grok-ball`](third_party/LICENSE.grok-ball)。HachiOrb 是社区项目，不代表 xAI、OpenAI、Cursor 或 WorkBuddy 官方产品。

## 开源许可

HachiOrb 的原创代码以 MIT License（SPDX：`MIT`）发布。你可以依照该许可证使用、修改、再发布或用于商业用途；分发时须附上 [`LICENSE`](LICENSE) 中的版权声明和许可文本。MIT 许可仅适用于 HachiOrb 的原创部分，不改变第三方组件各自的许可证和版权，也不授予 HachiOrb 名称或标识的商标使用权。

Pro 版中的同人造型不随 MIT 代码许可授予相关品牌、角色、音乐或商标的商业使用权。
