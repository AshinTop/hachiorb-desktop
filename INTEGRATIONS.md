# HachiOrb 1.5.8 · AI 助手与消息桥配置指南

先完整解压 Windows 便携包，打开 `HachiOrb.exe`。点小球右下角的信封，或双击小球打开消息中心。以下操作在同一个 Windows 用户下完成。

| 想做什么 | 在哪里配置 | 成功后看哪里 |
| --- | --- | --- |
| 看 Codex 的进度和最终答复 | [Codex](#codex) | 消息 → 任务动态 → Codex |
| 看 Cursor Agent 的进度和最终答复 | [Cursor](#cursor) | 消息 → 任务动态 → Cursor |
| 看 WorkBuddy 进度和完成状态 | [WorkBuddy](#workbuddy) | 灯泡、任务动态 |
| 同步个人 Bot、接收主动提醒、分别回信 | [Grok Bot](#grok-bot) | 消息 → Grok Bot → 具体 Bot |
| 给自己的程序或其他 Agent 接收件与回执 | [通用消息桥](#通用消息桥) | 消息 → 其他会话 → 消息桥 |
| 直接和自选大模型聊天 | [模型对话](#模型对话) | 消息 → 其他会话 → 模型对话 |

**只接 Codex、Cursor、WorkBuddy 或 Grok Bot 时，不用复制消息桥令牌。** 小球显示的状态、最终答复、可以回复的聊天分别通过不同方式接入。授权操作始终在原工具中完成。

点组名可折叠，折叠后仍有未读数。Grok Bot 达到 5 个时出现搜索框，支持输入名称或 ID 片段。窄窗口一次展开一组。右键小球或在「表情 → 桌面习惯」调整尺寸与朝向。

## 第一次配置

1. 启动桌宠。打开「连接」，记下「本机消息桥」下的端口。通常为 `4173`，被占用时会尝试 `4174`、`4175`。
2. 要接入多个开发工具，双击解压目录里的 `setup-agent-hooks-windows.bat`。安装器会登记事件回调（Hook）。它会备份发生变化的配置，保留其他工具的回调。按各自的 `[OK]`、`[ERROR]` 结果检查。某一项失败时，其他工具可能已经配置好。
3. **只配置一个工具**时，安装 Node.js 22 或更高版本，在包含 `HachiOrb.exe` 的目录打开 PowerShell。只运行对应章节的命令即可。未安装 Node.js 时，批处理可用 PowerShell 配置 Codex 和 Cursor，WorkBuddy 仍需要 Node.js。
4. 双击 `test-agent-connection-windows.bat`。看到小球短暂进入思考状态，说明本机状态接口能用。再按下面各节发起一轮真正的任务，验证工具是否已加载 Hook。

升级前保存输入框中的草稿，在旧版小球右键菜单选「退出 HachiOrb」。用新版文件夹中的安装器更新 Hook，然后重新打开相关客户端。不要只替换 EXE。

## Codex

1. 已运行总安装器且 Codex 显示成功时，直接进入第 2 步。单独配置可运行 `node .\scripts\setup-integrations.cjs --codex`。
2. 重新打开 Codex，在「设置 → Hooks」或「Review hooks」核对并信任你认可的 HachiOrb 回调。使用 CLI 可查看 `/hooks`。配置改动后可能需要重新审核。[Codex 官方 Hooks 说明](https://learn.chatgpt.com/docs/hooks)
3. 桌宠「连接 → Codex 与 Cursor」勾选「自动接收任务进度和最终回复，仅在本机加密保存」。开关立即生效，同时控制这两个工具。其他连接的「保存连接」按钮不控制此开关。
4. 在 Codex 新开一轮任务，例如「只读查看当前目录，最后回复一句完成情况」。回桌宠打开「任务动态 → Codex」，应先看到工作状态，结束后看到标为「最终回复」的正文。要追问请回到 Codex。

**只看到状态时**，确认本机 Codex 正在向 `%USERPROFILE%\.codex\sessions` 写入新任务。自定义了 `CODEX_HOME` 时，桌宠也要能看到同一个环境变量。读取器依据新增的 `task_complete.last_agent_message` 显示最终答复，不导入以前的完整会话。仅打开 Codex、后台空闲或远程运行未写到此电脑时可能没有新记录。

状态回调保存在 Codex 主目录的 `hooks.json`。安装器还会在 `config.toml` 配置结束通知，并通过复合通知器保留原来的 `notify`。若提示已有冲突配置，先检查安装器错误和备份，不要直接覆盖原文件。

## Cursor

1. 运行总安装器，或在 PowerShell 单独运行 `node .\scripts\setup-integrations.cjs --cursor`。从旧版升级也要更新，旧版缺少回复事件。
2. 重新打开 Cursor，在工作区里启动一个新的 **Agent** 任务。在桌宠「连接」中开启和 Codex 共用的最终回复开关。
3. 让 Cursor Agent 回答一个简单问题并正常结束。打开「任务动态 → Cursor」。提交问题会显示思考状态，编辑文件或执行任务会显示工作状态，正常结束后应出现最终回复。

**如何判断接入进度**

- 「连接 → Codex 与 Cursor」会检查本机用户级的 Hook 配置和脚本。「已配置」只表示文件就绪，「等待任务」表示桌宠这次启动后还没收到新的 Cursor 事件。
- 在本机 Cursor 的 Agent 对话中提交一个新任务，例如“只回复 OK，不修改文件”。若能看到上报时间和任务状态，说明状态通道已收到事件。打开「任务动态 → Cursor」核对最终回复。
- 如果任务已经完成却没有新上报，先检查 Cursor 的 Hooks 面板是否加载 HachiOrb 的命令。如果更新 Hook 时编辑器已经开着，保存工作后重新加载窗口，再开始一个新任务。远程工作区还要确认 Hook 在运行桌宠的同一台电脑上执行。

如果只有进度，检查 `%USERPROFILE%\.cursor\hooks.json` 是否同时登记 `afterAgentResponse` 和 `stop`。桌宠把同一轮回复与成功结束事件配对。失败、取消或缺少其中一个事件时不会把中间文本当作最终回复。普通输入、Tab 补全和只打开编辑器都不会产生 Agent 会话。[Cursor Hooks](https://cursor.com/docs/hooks)

## WorkBuddy

**只收任务状态。** WorkBuddy 的思考、执行工具、等待处理和完成事件可以显示在桌宠里。桌宠不会把 WorkBuddy 的提问、工具输出或最终回复写入消息中心。Codex 和 Cursor 的回复开关不影响这个约定。

1. 在解压目录打开 PowerShell，运行 `node .\scripts\setup-integrations.cjs --workbuddy`。使用总安装器且看到 WorkBuddy 成功提示时可以跳过。安装器会配置命令行版的 Hook，并登记桌面版的本地插件。
2. 在 WorkBuddy 里保存工作，从托盘完整退出后重开。发起一轮新任务，例如「只读查看当前目录中的文件数量，完成后停止」。已经结束的旧任务不会补入。
3. 运行时点灯泡看「进行中」。完成后可右键小球选「查看任务与最近完成」，或点信封，打开「任务动态 → WorkBuddy」核对上报时间。只问一句简单问题可能直接从「思考中」变为「完成」。只有执行工具时才会出现相应的工作状态。
4. 状态记录不增加信封的未读数。需要授权或继续输入时请回 WorkBuddy 处理。

### 桌面版重开后仍无上报

先确认 HachiOrb 在运行，双击 `test-agent-connection-windows.bat` 验证本机状态接口。随后检查桌面版的 `%USERPROFILE%\.workbuddy-ai\settings.json`。若本地插件 `hachiorb-status@hachiorb-local` 仍已启用，先检查工作区的 Hook 权限。已有真实上报时无需再加一套回调。

**桌面版 5.13.4 的用户级配置**适用于安装器已运行、重开后插件登记消失且仍无上报的情况。以下操作只接六种会话和任务事件。

1. 保存工作并退出 WorkBuddy。备份桌面版的 `settings.json`。如果设置里已有 `disableAllHooks: true`，先在 WorkBuddy 内确认是否允许使用 Hook。
2. 用文本编辑器打开安装器生成的 `%USERPROFILE%\.workbuddy\settings.json`。在顶层 `hooks` 中找到 `SessionStart`、`UserPromptSubmit`、`PreToolUse`、`PostToolUse`、`Stop` 和 `SessionEnd`。
3. 将每个事件中仅含 HachiOrb 命令的回调组复制到桌面版文件顶层 `hooks` 的同名数组。命令包含 `HachiOrb/hooks/workbuddy-hook.cjs`，以 `workbuddy:事件名` 结尾。保留安装器生成的实际路径和引号。已有同一命令就跳过，保留其他配置和回调。不要整份覆盖或复制其他插件的命令。
4. 保存有效 JSON，重新打开 WorkBuddy 发起新任务。看到「思考中」和「完成」即可确认状态通道已通。需要撤销时仅移除这六个新增回调组。

## Grok Bot

1. 在 Grok Bot 桌面客户端登录。桌宠使用独立的第三方工具 [grok-bot-cli](https://github.com/akari-sora/grok-bot-cli)，它会访问本机登录会话。确认信任该工具后，可在 PowerShell 运行 `npm.cmd install --global grok-bot-cli`。已在「连接」看到检测成功的用户可跳过安装。
2. 打开「连接 → Grok Bot」，点「读取账号」，按掩码和末尾编号选定账号。点「查找 Bot」，选择一个默认个人 Bot。建议通过列表固定唯一 ID，避免同名误发。
3. 勾选「自动检查新消息」。希望同时接收多个 Bot 时，再勾选「列出并轮流同步该账号的全部个人 Bot」。点击下方「保存连接」。
4. 打开「消息 → Grok Bot」。每个个人 Bot 独立显示，标题下能核对账号和 Bot ID 尾号。群组不在此列表。切换到另一个登录账号要回「连接」手动选择并保存。
5. 首次同步取最近 50 条中的 Bot 回复，作为历史记录，不计未读。之后按会话轮询。有新消息时，相应会话和分组会显示未读数。点击「同步」可以立即检查当前 Bot。
6. 选中收件人，输入后按 Enter 发送，Shift + Enter 换行。每次最多 4096 个字符。提交后输入框立即清空，气泡显示「发送中」。你可以写下一条草稿，同一会话在收到结果前不能再次发送。「已发送」表示 gbot 接受了提交，不表示对方已读。等对方回复后再核对结果。发生超时时，先查看原会话，再决定是否重发。

如果显示「发送未确认」，先回原会话检查。确认未发送后点「重新编辑」，手动重发。桌宠不会自动重试。

消息和任务回复自动排版 Markdown。表格和代码块可横向滚动。图片以链接显示，打开网页前会列出地址，核对后再继续。

**测试主动收件**时，可以在原客户端让一个 Bot 稍后提醒你，然后切换到桌宠的其他会话。检查未读数及消息归属，再从对应会话回信。桌宠负责轮询，提醒任务由 Bot 本身执行。离线期间超出最近 50 条的内容及附件请在原应用查看。

**只看到一个 Bot** 时，先检查两个复选框、账号和保存结果。打开「连接」看「当前账号」的数量。列表请求失败会重试，成功后只轮询所选账号。切换账号会保留本机历史，恢复原账号可继续查看。草稿只在当前窗口内保存，切换账号、关闭或升级前请先保存草稿。

## 通用消息桥

适用场景是把自己的脚本、自动化程序或有自定义回调能力的 Agent 接到桌宠。**外部程序必须主动推送，再主动取走回复。** 单独点击「复制令牌」不会连接任何 Agent。

### 第一步 · 推一条测试消息

启动桌宠。在「连接 → 本机消息桥」点击「复制令牌」。在解压目录打开 PowerShell，使用 Node.js 22 或更高版本。在 60 秒内运行下面的代码，把端口换成界面显示的值。

```powershell
$env:HACHI_PORT = '4173'
$env:HACHI_TOKEN = (Get-Clipboard -Raw).Trim()
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$testId = [guid]::NewGuid().ToString()
'报告已生成，请确认已看到。' | node .\integrations\mailbox.cjs push $testId
```

返回 `{"accepted":true}` 后，点「其他会话 → 消息桥」应看到测试消息。用相同 ID 重试会返回 `duplicate`，不会再创建一条。真实接入应使用上游事件的稳定 ID。

### 第二步 · 取回桌宠发出的回复

在桌宠的「消息桥」输入 `收到测试消息` 并发送，状态先显示「排队中」。在刚才的 PowerShell 窗口继续运行。

```powershell
$batch = node .\integrations\mailbox.cjs pull | ConvertFrom-Json
$batch.messages | Select-Object id, text
```

查看返回列表，核对你刚刚输入的测试消息。取回不会删除消息，也不会执行正文里的命令。

### 第三步 · 只确认刚才的测试消息

```powershell
$replyId = Read-Host '请粘贴刚刚核对过的测试消息 ID'
$item = $batch.messages | Where-Object { $_.id -eq $replyId -and $_.text -eq '收到测试消息' }
if ($item) {
    node .\integrations\mailbox.cjs ack $item.id ok
}
Remove-Item Env:HACHI_TOKEN
```

桌宠中该条回复应变为「已送达」。实际接入时，程序要用消息 ID 去重，处理成功才回 `ok`，处理失败回 `fail`。未知指令应拒绝或交给用户确认。消息桥是共享队列，多工具共用时使用一个路由程序按约定分发，避免多个程序重复处理同一条回复。

| 调用 | 方法与路径 | 内容 |
| --- | --- | --- |
| 推送 | `POST /api/inbox` | `{"id":"event-123","text":"已完成"}` |
| 领取 | `GET /api/outbox` | 读取返回的 `messages` 数组，最多 30 条排队消息 |
| 回执 | `POST /api/receipt` | `{"id":"回复消息的ID","ok":true}` |

这三个接口仅在本机开放，需带 `Authorization: Bearer <令牌>`。POST 使用 `Content-Type: application/json`，整个请求体最多 16 KiB。不要把令牌放进聊天、代码仓库、命令行参数或截图。重置令牌后所有旧客户端都要更新。令牌仅用于通用消息桥。

### 只需要改变小球状态

在便携包目录运行下面的模拟命令，按实际端口修改。它只改变小球的状态，不会将正文放进「消息桥」。

```powershell
.\examples\send-status.ps1 -Port 4173 -State working -Agent custom -Task '整理文件'
.\examples\send-status.ps1 -Port 4173 -State done -Agent custom -Task '整理完成'
```

状态接口 `/api/state` 只使用简短状态和任务标签，其他本机进程可以读取，勿填入敏感内容。支持 `idle`、`thinking`、`working`、`done`、`error`、`sleep`。查询返回的 `reportedAt` 为上报时间，`stale` 表示已过展示有效期。完成状态通常在 20 秒后退回待机或其他任务。

## 模型对话

在「连接 → 模型对话」填写完整的 Chat Completions 地址、模型名和所需密钥，保存后在「其他会话 → 模型对话」测试。仅支持 HTTPS 或本机回环 HTTP。发送时提交此对话最近 12 条文本，远程服务可能计费。更换模型、地址或密钥会清空这一路的本机上下文。

## 隐私、关闭与排查

- 消息、配置和令牌保存在 `%APPDATA%\hachiorb-desktop\inbox.bin`，由 Electron safeStorage 使用当前 Windows 账号加密。请勿将存档分享给别人。通知默认隐藏正文。
- Codex、Cursor 和 WorkBuddy 合计保留最近 160 项动态，Codex 和 Cursor 的单条回复最多 65,536 个字符。关闭接收开关后停止读取回复，状态回调仍可上报。会话中的「清空」只清除对应本机记录，不删除远程历史。
- 回调程序复制在 `%LOCALAPPDATA%\HachiOrb\hooks`，配置文件更改前会备份。遇到脚本策略或回调冲突时先检查错误和备份，不要为安装而降低整机安全策略。
- 要暂停轮询，取消 Grok Bot 的「自动检查新消息」并保存。要解除其他工具的回调，先备份对应配置，只移除 HachiOrb 的项。若 Codex 使用了复合通知器，先恢复原来的通知命令。
- `403` 通常要检查端口和令牌，`413` 需要缩短消息，`415` 需要使用 JSON 请求。桌宠只接受本机程序调用消息桥，网页直接跨域调用会被拒绝。

## 同时查看多个 Agent

- **右上角灯泡** 显示正在思考或工作的 Agent 个数。点击可展开「进行中」「待处理」「最近完成」。没有 Agent 在思考或工作时，灯泡自动隐藏。右键小球选「查看任务与最近完成」可随时回看。按 Esc 或点击外部关闭。可以在「表情 → 桌面习惯」隐藏任务灯泡。
- **右下角信封** 贴在球体约 4 点半的位置，显示未读消息数。点击打开消息中心。状态变化和任务完成本身不计未读，收到最终回复才计入。小球下方不显示文字。

开启「始终置顶」后，小球会在显示、解锁、唤醒及显示器状态变化时恢复置顶。Windows 版也会每两秒核对一次小球自身的原生置顶标记，只有丢失时才补回。若被遮住，可以右键系统托盘的 HachiOrb 图标，选择「将小球带到前面」。这项操作不会改变置顶开关。

每个 Agent 名称保留最后一次上报。多个同名会话共用一个状态。Grok Bot 收件同步和任务状态上报相互独立。

完成或出错的主表情保留约 20 秒，等待授权或回答保留约 10 分钟，工作或思考持续 20 分钟没有更新时从进行中移除。历史上报仍可在消息中心查看。
