# 对照翻译

**对照翻译**是一款基于 Manifest V3 的 Chrome 浏览器扩展（当前版本 `0.1.0`）：在阅读网页时保留原文并对照显示译文，在输入框中将已输入文字替换为目标语言，在正文划选后弹出译文浮层，并在 YouTube 观看页播放器上叠加双语字幕。

- **直连自备服务商**：密钥由使用者自己向服务商申请，请求直接发往当前选中的服务商，无中转服务器。
- **零外部依赖**：基于原生 ES Modules 编写，无需 `npm install` 或打包构建。
- **无统计埋点**：不收集任何使用数据。

---

## 核心功能

### 网页翻译
- 保留页面原文，在对应文本块下方插入译文，不改写原始节点。
- 支持两种**显示方式**（设置会记住）：
  - **双语**：原文仍可见，译文紧挨原文显示。
  - **只显示译文**：原文暂时隐藏，但仍留在页面里。
- 支持一键**恢复**：去掉插入的译文，还原为翻译前的页面节点。
- 提供两种范围：
  - **正文翻译**（`Alt+A` / Mac `Option+A`）：翻译正文文本块，跳过页眉、页脚、导航和侧栏。
  - **整页翻译**（`Alt+W` / Mac `Option+W`）：同时翻译页眉、页脚、导航和侧栏；代码、表单和正在编辑的区域仍跳过。
- 网页翻译开启期间会持续翻译动态出现的新文本块，并对同页相同内容做去重缓存。

### 输入框翻译
- 在输入框中按 `Alt+I`（Mac `Option+I`）或快速连按三次空格，将已打好的文字替换为目标语言。
- 支持句首**语言命令**，仅对本次生效：`/zh`、`/zht`、`/en`、`/ja`、`/ko`、`/ru`、`/fr`、`/es`。
- 支持**分段标记** ` //`：标记左侧连同标记原样保留，仅翻译右侧文字。

### 划线翻译与收藏本
- 在页面普通正文划选文字后显示**跟随点**，点击后再弹出译文浮层（不修改页面原文 DOM，可在设置页关闭）。不覆盖输入框、多行文本框或可编辑区域。
- 划选单个单词时自动显示**音标**与词典释义，提供三种**单词版式**：**简洁**、**字典**（默认）、**中英**。点击浮层标题栏上的色点可即时切换当前浮层版式并记住。
- 支持**选区朗读**与复制：英文原文优先使用远程 Google 英语语音，不可用时回退本机英语语音；译文按简体中文朗读。
- 支持将当前整段选区（及当时的译文，单词同时保留音标）一键存入本机**收藏本**，可通过扩展弹窗中的「收藏本」打开查看与管理（`extension/notebook/notebook.html`）。

### 视频字幕（YouTube）
- 在桌面版 YouTube 观看页播放器上提供字幕开关，默认关闭；换视频、刷新或离开观看页后自动关闭。
- 仅翻译播放器当前已经显示的字幕句，不听取音频。
- 有译文时显示**双语字幕**：上方为译文，下方为原文（原文为译文的 0.8 倍字号）。译文字号可在设置页调整（`24`–`96` px，默认 `36` px）。
- 同一支视频内记住已译字幕句，拖动进度条回到看过的句子不再重复请求；与网页翻译相互独立，互不影响。

### 暂停站点
- 在工具栏扩展弹窗中可一键暂停或恢复当前网站（按主机名区分，带端口时包含端口）。
- 暂停后，该网站上的网页翻译、输入框翻译、划线翻译和视频字幕均不再向服务商发出请求，已填密钥保留。
- 也可在设置页查看并移除已暂停的网站。

---

## 支持的服务商与语言

### 服务商预设

在设置页选择服务商并填写对应**密钥**即可使用，每家服务商的密钥独立保存。选择「自定义」可填写任意 OpenAI 兼容接口的**根地址**与**模型名**。

| 服务商 | 默认根地址 | 默认模型名 | 申请密钥 |
| --- | --- | --- | --- |
| DeepSeek | `https://api.deepseek.com` | `deepseek-flash` | [platform.deepseek.com/api_keys](https://platform.deepseek.com/api_keys) |
| MiniMax | `https://api.minimax.cn/v1` | `MiniMax-M3.1-Flash` | [platform.minimax.cn/console/plan](https://platform.minimax.cn/console/plan) |
| Kimi | `https://api.kimi.com/coding/v1` | `kimi-for-coding` | [kimi.com/code/console](https://www.kimi.com/code/console) |
| 自定义 | 手动填写 | 手动填写 | — |

### 目标语言

网页翻译（划线翻译与视频字幕共用）和输入框翻译分别设置默认目标语言，目前支持以下 8 种语言：

| 语言 | 代码 | 输入框语言命令 |
| --- | --- | --- |
| 简体中文 | `zh-Hans` | `/zh` |
| 繁体中文 | `zh-Hant` | `/zht` |
| 英语 | `en` | `/en` |
| 日语 | `ja` | `/ja` |
| 韩语 | `ko` | `/ko` |
| 俄语 | `ru` | `/ru` |
| 法语 | `fr` | `/fr` |
| 西班牙语 | `es` | `/es` |

---

## 安装与上手

1. 克隆仓库：
   ```sh
   git clone git@github.com:Lee6655/Translater.git
   # 或使用 HTTPS
   git clone https://github.com/Lee6655/Translater.git
   ```
2. 在 Chrome 地址栏打开 `chrome://extensions`，开启右上角「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择仓库中的 `extension/` 目录。
4. 点击工具栏中的「对照翻译」图标，打开「设置」。
5. 选择服务商、填入密钥，点击「测试连接」确认连通。

---

## 快捷键

快捷键可在 `chrome://extensions/shortcuts` 中自定义修改。

| 功能 | 默认快捷键（Windows / Linux） | 默认快捷键（Mac） | 说明 |
| --- | --- | --- | --- |
| 正文翻译 / 恢复 | `Alt+A` | `Option+A` | 页面无译文时执行正文翻译；已有译文时恢复 |
| 整页翻译 / 恢复 | `Alt+W` | `Option+W` | 无译文时执行整页翻译；仅有正文译文时补齐页眉/页脚/导航/侧栏；整页已译时恢复 |
| 输入框翻译 | `Alt+I` | `Option+I` | 将当前输入框中的文字替换为目标语言（亦支持快速三击空格触发） |

---

## 隐私与数据说明

- 各服务商的密钥分开保存在当前电脑的浏览器本地存储（`chrome.storage.local`）中，不随 Chrome 同步到其他设备。
- 需要翻译的原文只直接发送给当前选中的服务商，不经过任何第三方中转服务器。
- 本扩展不包含任何使用统计、遥测或埋点。

---

## 开发与测试

项目采用原生 ES Modules，无外部 npm 依赖，无需执行 `npm install`。

### 运行测试

使用 Node.js 内置测试运行器（`node --test`），无需启动浏览器：

```sh
npm test
```

### 启用提交前测试钩子

仓库内置 `.githooks/pre-commit`（提交前自动运行 `npm test`），每个克隆执行一次即可启用：

```sh
git config core.hooksPath .githooks
```

### 交互原型

可在 macOS / 本地浏览器中直接打开一次性原型页验证交互：

```sh
npm run prototype:selection-speech
npm run prototype:selection-notebook
npm run prototype:word-gloss
npm run prototype:overlay-word-card
```

### 扩展调试提示

修改 `extension/` 下的文件并在 `chrome://extensions` 点击「重新加载」后，需要**刷新已经打开的测试标签页**以重新注入内容脚本。更多排障步骤（包括 stale service worker 检查）见 [docs/agents/chrome-extension-dev.md](docs/agents/chrome-extension-dev.md)。

---

## 目录结构

```text
.
├── extension/              # Chrome MV3 扩展源码（加载已解压扩展时选择此目录）
│   ├── manifest.json       # 扩展清单
│   ├── icons/              # 扩展图标
│   ├── popup/              # 工具栏弹窗
│   ├── options/            # 设置页
│   ├── notebook/           # 收藏本页面
│   └── src/
│       ├── background.js   # Service Worker 后台脚本
│       ├── page-actions.js # 弹窗/快捷键动作编排
│       ├── storage.js      # 本地存储读写
│       ├── content/        # 网页、输入框、划线、视频字幕内容脚本与样式
│       └── core/           # 纯逻辑核心模块（引擎、会话、设置、词卡、音标等）
├── test/                   # 单元测试（node --test）与 manual/ 手工原型页
├── docs/
│   ├── adr/                # 架构决策记录（ADR）
│   ├── agents/             # 协作与扩展调试说明
│   └── research/           # 相关调研记录
├── GLOSSARY.md             # 项目领域术语表
└── package.json            # 测试与原型脚本定义
```

---

## 暂未包含的能力

以下能力目前尚未实现（详见设置页「以后」一节与 `extension/src/core/paywall.js`）：

- PDF
- 电子书
- 漫画
- 图片
- 悬停
- 多设备同步
