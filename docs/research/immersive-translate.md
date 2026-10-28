# 沉浸式翻译产品调研

调研日期：2026-10-28。只记录本次实际打开的官网、官方文档、官方 GitHub README、官方扩展商店页。价格、额度、快捷键以对应页面原文为准。官方页面彼此不一致的地方并列写出，不自行裁决。未下载或解包扩展，未抄录提示词正文、密钥或付费绕过方法。

## 1. 产品定义与主体

英文首页把产品定义成面向网页、PDF 和视频的双语 AI 翻译工具：网页翻译、保留原排版的 PDF、视频字幕（点名 YouTube、Netflix）、在线会议、图片、漫画；接入包括 ChatGPT、DeepL、DeepSeek、Gemini 在内的 20 余个引擎，100 多种语言对；并写明可用于 Chrome、Edge、iOS 和移动设备。（https://immersivetranslate.com/）

简体中文文档的介绍页用第一人称写：作者是 Owen，他做这个扩展是为了双语阅读，而不是只看整页替换后的译文。同页的产品表述是：免费的、AI 驱动的双语网页翻译扩展，手机上也能用；智能识别网页主内容并双语对照，因此叫「沉浸式翻译」。同页还写已帮助超过 3000 万用户。（https://immersivetranslate.com/zh-Hans/docs/）

法律主体在用户条款、隐私政策和页脚是同一家：Funstory.ai Limited (Hong Kong)。条款写国家/地区为中国香港，网站是 https://immersivetranslate.com ，联系邮箱 support@immersivetranslate.com。条款最后更新 2026 年 8 月 31 日。（https://immersivetranslate.com/zh-Hans/docs/TERMS/）隐私政策最后更新 2026 年 09 月 24 日，数据控制者写的是 funstory.ai limited (hong kong)。（https://immersivetranslate.com/zh-Hans/docs/PRIVACY/）简体中文定价页页脚同样是 Funstory.ai Limited (Hong Kong)，© 2026 Immersive Translate。（https://immersivetranslate.com/zh-Hans/pricing）

Apple 商店页的开发者和销售方写的是 Funstory.ai limited。（https://apps.apple.com/app/immersive-translate/id6447957425）

当前 GitHub 仓库 README 的自我介绍是：在网页里同时呈现原文与译文，支持网页、PDF、电子书、视频字幕、图片与漫画，并可选择多种翻译服务。同一 README 写明：这个仓库只发布 Release 和收集 Issue，沉浸式翻译并非开源软件，仓库不包含源代码；旧开源项目已于 2023 年 1 月 17 日归档。（https://github.com/immersive-translate/immersive-translate/blob/main/README.md）

用户规模在不同官方表面不一样，本次看到的数字是：

- 英文首页：over 30 million users。（https://immersivetranslate.com/）
- 中文介绍：超过 3000 万用户。（https://immersivetranslate.com/zh-Hans/docs/）
- Chrome 商店：3,000,000 users；版本 1.34.4，更新于 October 26, 2026。评分区同时出现 4.6（3.2K ratings）和 4.6 out of 53.2K ratings。（https://chromewebstore.google.com/detail/immersive-translate/bpoadfkcbjbfhfodiogcnhhhpibjhbnh）
- Edge 商店：4,100,000+ Users；版本 1.34.4，Updated October 25, 2026。（https://microsoftedge.microsoft.com/addons/detail/amkbmndfnliijdhojkpoglbnaaahippg）
- Firefox 附加组件页（zh-CN）：111,296 个用户，3.7（494 条评价），作者 Immersive Translate，并写可在 Android 版 Firefox 上使用。本次打开的摘要里没有读到版本号。（https://addons.mozilla.org/zh-CN/firefox/addon/immersive-translate/）
- App Store 介绍写 trusted by over 20 million users。（https://apps.apple.com/app/immersive-translate/id6447957425）

## 2. 平台与安装形态

更新日志把发行分成两条线。Release 是正式稳定版，发布到 Chrome、Edge、Firefox、Apple 等主流商店。Preview 发布更频繁，渠道写的是：官网油猴脚本、Firefox 商店 beta 版、GitHub Release Assets、Android 沉浸式浏览器、iOS 沉浸式浏览器。日志日期是代码合并日，不是商店上架日。本次打开时最新 Release 条目是 1.34.4（2026-10-23）。（https://immersivetranslate.com/zh-Hans/docs/CHANGELOG/）

桌面浏览器官方入口（安装文档）：

- Edge 商店。（https://immersivetranslate.com/zh-Hans/docs/installation/ 指向的商店页：https://microsoftedge.microsoft.com/addons/detail/amkbmndfnliijdhojkpoglbnaaahippg）
- Chrome 商店。装不上商店时，安装文档允许下载官方 zip，解压后在 `chrome://extensions` 以开发者模式「加载解压缩的扩展」安装。（https://immersivetranslate.com/zh-Hans/docs/installation/）首页给出的 Chrome 商店链接是 https://chrome.google.com/webstore/detail/immersive-translate/bpoadfkcbjbfhfodiogcnhhhpibjhbnh 。（https://immersivetranslate.com/）
- Firefox 正式版附加组件，以及安装文档点名的「抢先版」。本次没有从安装页正文里抽出抢先版的单独 URL。（https://immersivetranslate.com/zh-Hans/docs/installation/）已打开的正式页：https://addons.mozilla.org/zh-CN/firefox/addon/immersive-translate/
- Mac Safari：安装文档指向 Apple App Store，并说明首次要在 Safari「管理扩展」里启用，且授予始终允许访问所有网站。（https://immersivetranslate.com/zh-Hans/docs/installation/）已打开的商店页：https://apps.apple.com/app/immersive-translate/id6447957425 。该页写 iPhone、iPad、Mac 都可安装，需要 iOS 15.5 / macOS 12.0 或更高，并写它同时是 Safari 扩展。

移动端：

- 官方安卓浏览器：安装文档说 APK 或 Google Play 安装后已经预装扩展。安卓下载页在本次打开时写「下载已经开始」，并写「沉浸式翻译安卓浏览器（已经不再维护，名字改为 Babel 浏览器）」。页上的手动下载指向 https://download.immersivetranslate.com/android ，另一条 APK 链接是 https://s.immersivetranslate.com/releases/official-fenixRelease-1.2.6-arm64-v8a-2025-06-04.apk 。本次没有下载这个 APK。（https://immersivetranslate.com/zh-Hans/docs/installation/ ，https://immersivetranslate.com/zh-Hans/android/）
- 首页和安卓页还链到 Google Play `com.immersivetranslate.transtify`。Play 页面本次只返回了前端壳，没有读到应用说明，因此不描述它是什么。（https://play.google.com/store/apps/details?id=com.immersivetranslate.transtify）
- 首页另有 `com.immersivetranslate.browser` 的 Play 链接。同样没有读到商品说明。（https://play.google.com/store/apps/details?id=com.immersivetranslate.browser）
- 其他安卓浏览器：安装文档点名 Firefox、狐猴浏览器、Kiwi；再去附加组件或 Chrome 商店搜索安装。Edge 安卓被单独写成：在 Edge 菜单的扩展列表里安装，并注明不能从 Edge 扩展商店页安装。（https://immersivetranslate.com/zh-Hans/docs/installation/）
- FAQ 还写油猴脚本可装在 iOS 的 Tampermonkey 浏览器、装了 Userscripts 的 Safari、Stay（建议用 Stay 自带商店里的优化脚本）；Android 上是 Firefox + Tampermonkey，以及 X 浏览器。明确写不支持安卓 Via 和 iOS Alook。360 只支持「360 极速浏览器 x」。Opera 若在搜索页不生效，要在 Opera 里打开「允许访问搜索页面结果」。（https://immersivetranslate.com/zh-Hans/docs/faq/）

用户脚本：官方地址 https://download.immersivetranslate.com/immersive-translate.user.js 。安装文档把它放在「无法安装官方扩展」时的替代路径，并写官方扩展性能和功能更好。Safari 还可配合 Userscripts 安装同一脚本。脚本浮窗可拖动。脚本的高级设置要打开在线设置页，而不是扩展内设置。（https://immersivetranslate.com/zh-Hans/docs/installation/ ，https://immersivetranslate.com/zh-Hans/docs/usage/）

手动跟踪开发版：从 GitHub Releases 下压缩包，Chrome 系加载解压目录，Firefox 在 `about:debugging` 临时载入 `firefox/manifest.json`。README 写的 clone 地址是 `https://github.com/immersive-translate/immersive-translate.git`，安装目录是 `dist/chrome`。（https://immersivetranslate.com/zh-Hans/docs/installation/ ，https://github.com/immersive-translate/immersive-translate/blob/main/README.md）

下载页把安装入口收成：Edge、Chrome、Firefox、Mac Safari、油猴脚本，以及手机上的沉浸式翻译 App。（https://immersivetranslate.com/zh-Hans/download/）

网站嵌入：官方 JS SDK 文档说可以在自己的网站上做双语翻译，配置挂载点、免责声明位置和页面规则；脚本地址栏写的是「有意接入请联系 support@immersivetranslate.com」，没有公开脚本 URL。用户条款禁止未经书面许可把服务嵌进第三方应用或做成代理。（https://immersivetranslate.com/zh-Hans/docs/js-sdk/ ，https://immersivetranslate.com/zh-Hans/docs/TERMS/）定价页企业定制版把「支持 JS-SDK 嵌入」和「文档翻译 API 集成」写在私有化或 500 席位以上的权益里。（https://immersivetranslate.com/zh-Hans/pricing）

在线设置页 https://dash.immersivetranslate.com/ 本次打开后只显示「无法检测到沉浸式翻译扩展」，没有进入设置项。文件翻译入口在使用文档里指向 https://app.immersivetranslate.com/file/ 、https://app.immersivetranslate.com/pdf-pro/ 、https://app.immersivetranslate.com/babel-doc/ 。（https://immersivetranslate.com/zh-Hans/docs/usage/）

没有看到官方把「独立桌面翻译软件」写成与浏览器扩展并列的产品。Safari/iOS 是 App Store 应用加扩展；安卓侧写的是预装扩展的浏览器，以及已更名、不再维护的旧浏览器。

## 3. 官方文档里确实写到的场景

网页双语阅读。默认只翻译智能识别出的主内容。Alt+W，或面板「更多」里的「切换为翻译全部区域」，才会翻译导航、侧栏等。文档解释这样做是为了保住排版和操作，例如不翻译 Twitter 的用户名和发帖时间。早期或小众网站可能没适配，默认模式也会翻到导航。（https://immersivetranslate.com/zh-Hans/docs/usage/ ，https://immersivetranslate.com/zh-Hans/docs/faq/ ，https://immersivetranslate.com/zh-Hans/docs/features/webpage/）

介绍页点名做过深度适配的站点：Google、Twitter、Reddit、YouTube、彭博社、华尔街日报。Chrome/Edge/Firefox 商店描述在此之外还写了 Facebook。（https://immersivetranslate.com/zh-Hans/docs/ ，商店描述见第 10 节对应 URL）

输入框。0.6.2 起，输入框里连按三次空格，把内容译成目标语言。文档示例是输入中文译成英文；用 `/ja`、`/fr` 等命令指定语言；用 `//` 只翻译后半段。移动端 1.4.8 起用手势：双击、三击、四击、左右滑、三指到五指。文档写明不支持：安卓 Kiwi 与狐猴对移动输入事件的监听（1.4.8 起改用手势）、Arc、浏览器默认页、飞书文档、Notion、地址栏、第三方插件输入框、Chrome 商店输入框。写明支持的例子包括 Google 搜索、Twitter、Discord、Telegram、ChatGPT、Bard、GitHub，以及 1.9.7 起的百度搜索和 Gmail 编写框。（https://immersivetranslate.com/zh-Hans/docs/input/ ，https://immersivetranslate.com/zh-Hans/docs/usage/）

划词。英文首页写：选中词或短语后在页内看译文和发音；悬停段落再按快捷键，译文出现在原文下方。（https://immersivetranslate.com/）Chrome 商店描述写划词会结合上下文解释，而不是只查词典。（https://chromewebstore.google.com/detail/immersive-translate/bpoadfkcbjbfhfodiogcnhhhpibjhbnh）更新日志 1.33.3 写划词支持英语音标、中文拼音、日语假名等发音，并标注 AI 生成来源；1.33.1 写划词弹窗可在双语对照和仅译文之间切换。（https://immersivetranslate.com/zh-Hans/docs/CHANGELOG/）

鼠标悬停段落翻译。默认关闭，要在面板里打开。打开后按住快捷键再悬停，段落下方出现双语结果。使用文档写 Windows 默认 `ctrl`、macOS 默认 `control`。悬停专题页写的是按住 `Shift`。两页都是官方文档，快捷键不一致。（https://immersivetranslate.com/zh-Hans/docs/usage/ ，https://immersivetranslate.com/zh-Hans/docs/features/hover/）

圈选。圈选产品页写：按住 Z 圈一块区域，松开后翻译；对象包括图片文字、手写菜单、暂停的视频画面、漫画和共享屏幕；要先在设置里启用。页面示例里出现模型名 GPT-4.1 mini。这是产品页文案，不是帮助中心的设置说明。（https://immersivetranslate.com/zh-Hans/area-translation/）

PDF。免费版只支持非扫描的标准 PDF：在线 PDF 打开后点扩展里的翻译；本地 PDF 从「更多 → 翻译本地 PDF 文件」上传。PDF Pro 面向复杂版面、扫描件、公式，多栏会重排成单栏，逐段双语对照；非会员会被提示升级。BabelDOC 被使用文档写成新一代、试验中的保留排版翻译：版面分析、公式保留、样式映射、多栏和表格。使用文档写免费用户每月解析 1000 页，Pro 每月 10000 页，Pro 可排队 100 个文件，单文件最多 5000 页。（https://immersivetranslate.com/zh-Hans/docs/usage/ ，https://immersivetranslate.com/zh-Hans/docs/features/pdf/）定价页对照表对 BabelDOC 的写法是 Max、Pro、Free 都「按 Token 计量」，和上面的页数限额不是同一套说法。（https://immersivetranslate.com/zh-Hans/pricing）

EPUB / Mobi。插件图标「更多」里有「阅读电子书」（Epub、Mobi 等）和「制作双语 Epub 电子书」。（https://immersivetranslate.com/zh-Hans/docs/features/epub/）

字幕文件。支持 `.srt`、`.ass` 等，从扩展「更多 → 字幕文件翻译」进入，可导出双语字幕。使用文档把入口写成「PDF/ePub」上传字幕，和专题页的「更多 → 字幕文件翻译」不一致。（https://immersivetranslate.com/zh-Hans/docs/features/subtitles/ ，https://immersivetranslate.com/zh-Hans/docs/usage/）

英文首页还把可处理的文件类型写成 PDF、ePub、HTML、TXT、DOCX、Markdown 和字幕文件，并写扫描 PDF 有 OCR。（https://immersivetranslate.com/）FAQ 讨论过 Word 译完后无法按 Word 格式导出，说明产品里有 Word 文件这条路径，但导出有已知问题。（https://immersivetranslate.com/zh-Hans/docs/faq/）

视频字幕。面板里打开「自动开启双语字幕」。专题页的例子是 YouTube。在线会议被写成同一能力的衍生：先打开 Zoom、Google Meet 或 Microsoft Teams 网页里的字幕，再打开双语字幕。文档要求通过浏览器入会。（https://immersivetranslate.com/zh-Hans/docs/features/video-subtitles/ ，https://immersivetranslate.com/zh-Hans/docs/usage/）会议产品页本次只读到标题 “Meeting Translation … Real-Time Bilingual Subtitles”，正文在静态 HTML 里没有展开。（https://immersivetranslate.com/zh-Hans/meeting）

视频站支持表是一份官方名单，每站带一句简介。本次读到的站点名：Youtube、TV Youtube、NetFlix、PrimeVideo、Twitter Spaces、HBO Max、Vimeo、Khan Academy、Coursera、Udemy、Bloomberg、Nebula、Bilibili、TED、FrontendMasters、CodeWithChris、edX、Skillshare、BBC、Disney+、ARD Mediathek、ITV、Domestika、ArtStation、ZDF、MasterClass、Learn Microsoft、Mindvalley、iview、nmaArt、Developer Apple、egghead.io、Viu、LinkedIn、Kanopy、RachelsEnglishAcademy、three.js journey、WeTV iflix、Hulu、ESPN、IMDb、Rotten Tomatoes、FMovies、AniWatch、iQIYI、Youku、Dailymotion、Paramount Plus、starz、pluto、movie-web、Unreal Sensei、DeepLearning.ai、Piped.Video、Plex.TV、University of Southampton、VK Video、COMSOL、The Motion Magic、SVT Play、Osmosis、dr.dk。（https://immersivetranslate.com/zh-Hans/docs/videoSiteSupport/）

中文介绍写「超过 50 个国外主流视频网站」，并点名 YouTube、Netflix、TED、Coursera、Khan Academy。英文首页写「超过 100 个全球视频平台」，并写没有原字幕的视频也能翻。（https://immersivetranslate.com/zh-Hans/docs/ ，https://immersivetranslate.com/）定价对照表有一行「AI 生成视频字幕」，Max 和 Pro 是 1000 分钟/月，Free 是「—」。（https://immersivetranslate.com/zh-Hans/pricing）App Store 介绍把无字幕视频生成双语字幕写成 Beta，并写目前限于 YouTube。（https://apps.apple.com/app/immersive-translate/id6447957425）

YouTube 直播产品页本次只读到标题「沉浸式翻譯 - YouTube 直播即時翻譯」，正文未展开。（https://livetranslate.immersivetranslate.com/zh-CN）无字幕视频的营销页同样只读到标题 “AI Video Translator: Translate Videos in 100+ Languages”。（https://immersivetranslate.com/video/ai-video-translator/）

Bilibili 的操作写在 FAQ：先开播放器自带字幕，再点播放器里的沉浸式翻译图标；目标语言要和内置字幕语言不同。没有字幕按钮的视频不支持。（https://immersivetranslate.com/zh-Hans/docs/faq/）

图片（Beta）。网页图片右键「翻译图片」；已设置悬停快捷键时，也可以用该快捷键翻图片；可打开悬停「快捷翻译」按钮。免费版在浏览器里做文字识别，文档写目前只有 Chrome 和 Edge，语种限于英语和部分拉丁语。Pro 版在服务端识别，各官方浏览器都能用，大部分常见语种，仅会员。（https://immersivetranslate.com/zh-Hans/docs/features/image/）

漫画（Beta）。仅 Pro。已适配站点上，悬浮球下方出现漫画按钮。帮助中心列出的站点：Pixiv、MANGA Plus by SHUEISHA、Zebrack by SHUEISHA、ReadComicOnline、ReadComic、COMIC FUZ、MangaDex、Yamibo、ShonenJumpPlus、Heros Web、Comic Days、Comic Top、ComicWalker、Web Ace、MANGABUDDY、E-Hentai、nHentai、Antbyw、动漫之家、Jmanga、Twitter Comic、Wnacg、MangaZ、PASH UP、COLAMANGA、GANGAN ONLINE、BATOTO、Asura Scans、All Manga、Manhwaclan、CoroCoro、Yymanhua、Manhwatop、Palcy、Comic-Trail、Mangaflame、Templetoons、Batocomic、Comic-action、腾讯动漫、Mangajikan、komiku、KL、Mangakoinu、Sololevelingmangafree。（https://immersivetranslate.com/zh-Hans/docs/features/manga/）漫画营销页另写「100+ 平台」「会员专属」，并写保留格子、对话框和字体风格。营销页的平台数和帮助中心的具名列表不是同一份清单。（https://immersivetranslate.com/zh-Hans/manga）

导航里还有 Steam、AO3、Zotero、Google Docs、Google Workspace。本次打开后，Steam 落地页能读到的范围是：商店、社区、讨论区、创意工坊、评测的双语一键翻译，以及桌面/浏览器安装说明。（https://immersivetranslate.com/landing/steam）AO3、Zotero、Google Workspace 的正文在静态 HTML 里没有展开，只确认页面存在：https://immersivetranslate.com/ao3 ，https://immersivetranslate.com/zotero-translator/ ，https://immersivetranslate.com/google-workspace 。隐私政策附录说明存在 Google Docs 编辑器插件，并用 Google OAuth。（https://immersivetranslate.com/zh-Hans/docs/PRIVACY/）GitHub 组织页有官方仓库 `zotero-immersivetranslate`，简介写这是给 Pro 会员的 Zotero BabelDOC 插件。本次没有打开该仓库 README。（https://github.com/immersive-translate）

FAQ 写微信读书因为站点禁止第三方取内容，所以不能翻。带 `translate="no"` 或 `notranslate` class 的区域默认不翻，可用悬停强制翻该段。（https://immersivetranslate.com/zh-Hans/docs/faq/）

## 4. 交互与信息架构

触发方式，以帮助中心为准：

- 把扩展图标固定后，点图标再点「翻译」。
- 点网页右侧快捷图标（悬浮球）。
- 右键。使用文档和网页专题写的菜单是「翻译网页/显示原文」。定价页 FAQ 写的是「翻译网页/还原原文」。
- 快捷键。Alt+A：翻译与显示原文切换。定价页 FAQ 补了一句 macOS 是 Option+A。Alt+W：翻译整页，而不是默认的智能内容区。冲突时到「设置页面 - 界面设置 - 快捷键管理」改。
- 仅译文：图标面板里翻译按钮左侧的切换，或「更多」里的「临时切换译文模式」。网页专题写的是翻译按钮左边切换双语和仅译文。FAQ 写的是「更多 → 切换到仅译文模式」。
- 悬停段落要先启用，再按住快捷键。见上一节的 ctrl / Shift 不一致。
- 输入框默认三连空格；移动端用手势，手势种类在「插件设置页面的快捷键」，且只在移动设备上显示。
- 圈选：产品页写按住 Z，并要在设置里启用。
- 图片：右键「翻译图片」，或悬停快捷键，或图片上的「快捷翻译」按钮。
- 漫画：悬浮球下方的漫画按钮。
- 视频：面板勾选自动开启双语字幕。
- 移动端切换语言或翻译服务：长按悬浮球。电脑端：鼠标移到悬浮球上唤出设置。关闭自动翻译：在 Popup 或设置页取消。（https://immersivetranslate.com/zh-Hans/docs/usage/ ，https://immersivetranslate.com/zh-Hans/docs/features/webpage/ ，https://immersivetranslate.com/zh-Hans/pricing ，https://immersivetranslate.com/zh-Hans/docs/faq/ ，https://immersivetranslate.com/zh-Hans/area-translation/）

译文展示。默认是双语，译文跟在原文段落下方。英文首页把这种排版叫做 side-by-side vertical bilingual layout。可以切成只显示译文。悬停是「译文出现在该段下方」。高级配置列出的译文主题名：none、grey、dashed、dashedBorder、solidBorder、dotted、underline、mask、opacity、paper、dividingLine、highlight、marker、marker2、blockquote、weakening、italic、bold、thinDashed、nativeDotted、wavy、nativeDashed、nativeUnderline、background。可按站点套不同主题。（https://immersivetranslate.com/ ，https://immersivetranslate.com/zh-Hans/docs/advanced/）

设置信息架构。在线设置页本次因未安装扩展而没有渲染出分组，所以下面只列帮助文档点名过的位置，不补一棵完整侧边栏：

- 界面设置 → 快捷键管理。（https://immersivetranslate.com/zh-Hans/docs/usage/）
- 悬浮球：设置 → 悬浮球 → 启用悬浮球。当前页隐藏的做法是把该站设为「永不翻译该网站」。（https://immersivetranslate.com/zh-Hans/docs/faq/）
- 漫画/图片。（https://immersivetranslate.com/zh-Hans/docs/features/image/）
- 视频字幕：例如「使用沉浸式翻译来翻译字幕」。（https://immersivetranslate.com/zh-Hans/docs/faq/）
- 进阶设置：文档只点名「仅鼠标模式」。（https://immersivetranslate.com/zh-Hans/docs/faq/）
- 开发者设置：控制台调试日志、Beta 特性、Edit Full User Config、Edit User Rules、Injected CSS。用户规则和完整配置从这里进。（https://immersivetranslate.com/zh-Hans/docs/advanced/ ，https://immersivetranslate.com/zh-Hans/docs/faq/）
- 各翻译服务自己的配置项：API Key、自定义模型和自定义 URL 出现在对应服务文档里，文档没有把它们收成一个叫「翻译服务」的设置分组名。（https://immersivetranslate.com/zh-Hans/docs/services/openai/）
- 使用文档说设置页可以改「译文样式」，但没有给出「译文样式」是否为与上面同级的分组。（https://immersivetranslate.com/zh-Hans/docs/usage/）
- 圈选产品页只说「打开设置，启用圈选翻译」，没有写它挂在哪一组。（https://immersivetranslate.com/zh-Hans/area-translation/）
- 油猴脚本的高级项在 https://dash.immersivetranslate.com/ ，不在扩展内。（https://immersivetranslate.com/zh-Hans/docs/usage/）

面板上文档反复提到的动作是：翻译、双语/仅译文、更多（本地 PDF、电子书、字幕、翻译全部区域）、设置、翻译服务和目标语言。这是面板，不是设置页分组。

## 5. 翻译引擎，以及请求怎么出去

这里分成「会员套餐里直接提供的模型」和「自己申请密钥后接入的服务」。官方没有在同一页把二者画成一张总表。

定价页免费版「普通翻译模型」列出：谷歌翻译、微软翻译、硅基流动翻译、GLM-4 FLASH、混元翻译模型。写的是不限 Token，同时脚注「不限次数须遵守防滥用和公平使用原则」。（https://immersivetranslate.com/zh-Hans/pricing）

同一页 Pro（年度视图）的「高级翻译模型」是 2000 万 Token/月：DeepSeek V4.1 Flash 1017、Qwen 3.5 Plus、Gemini 3 Flash、GPT-6 Luna、GLM-4.7、DeepL Pro。Max 在此之外还有「顶级翻译模型」200 万 Token/月：GPT-6.1 Sol、Gemini 3.1 Pro、Kimi K2.6、Claude Sonnet 5.5、GLM-5.2；Max 的高级模型额度是 5000 万 Token/月，名单与 Pro 的高级名单相同。（https://immersivetranslate.com/zh-Hans/pricing）

FAQ 另有一句：Pro 每月 2000 万 Token 的「基础翻译额度」，可全部给 DeepL、全部给 OpenAI，或混用；并给了 Token 与英文词、汉字的粗略换算。用量页写的是 https://immersivetranslate.com/accounts/usage 。这句没有提 Max，也没有拆「顶级 / 高级」。（https://immersivetranslate.com/zh-Hans/docs/faq/）

「翻译服务 API 申请」索引说：有些服务要用户自己申请 API 密钥；费用由服务商收，与扩展无关。索引正文列出的服务和它写的接口地址是：

- Claude：`https://api.anthropic.com/v1/messages`
- Deepl：`https://api.deepl.com/v2/translate`
- DeepSeek：`https://api.deepseek.com/chat/completions`
- Gemini：`https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}`
- OpenL：`https://api.openl.club/services/{codename}/translate`
- OpenAI（Azure OpenAI）：`https://openai-api.immersivetranslate.com/v1/chat/completions`
- 微软 Azure 翻译：`https://api.cognitive.microsofttranslator.com/translate?x=2`
- 阿里云百炼、Qwen-MT：`https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions`
- 阿里云翻译：`https://{service}.aliyuncs.com?{paramsString}`
- 百度千帆：`https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/{model}?access_token={key}`
- 豆包：`https://ark.cn-beijing.volces.com/api/v3/chat/completions`
- 百度翻译：`https://api.fanyi.baidu.com/api/trans/vip/translate`
- 彩云小译：`https://api.interpreter.caiyunai.com/v1/translator`
- 火山引擎：`https://translate.volcengine.com/crx/translate/v1/`
- 腾讯翻译君：`https://transmart.qq.com/api/imt`
- 小牛：`https://api.niutrans.com/NiuTransServer/translation`
- 有道：`https://openapi.youdao.com/api`
- 有道子曰：`https://openapi.youdao.com/llm_trans`
- 自定义接口翻译

（https://immersivetranslate.com/zh-Hans/docs/services/）

同一文档页的侧边栏还链到本次没有逐页打开的服务文档：grok、groq、kimi、零一万物、openrouter、腾讯混元、智谱。已打开的相邻页是 Ollama 和「其他 AI 模型临时接入」。（https://immersivetranslate.com/zh-Hans/docs/services/）

OpenAI 文档写两条路：开通沉浸式翻译 Pro 后直接用（推荐），或把 OpenAI 官方 API Key 填进扩展。它明确说扩展走的是 OpenAI API，不是 ChatGPT 网页版或 ChatGPT Plus。多个 Key 用英文逗号分隔做负载均衡。文档里的单价例子是 gpt-3.5-turbo，属于该页的历史说明，不是定价页上的现售模型名。（https://immersivetranslate.com/zh-Hans/docs/services/openai/）

DeepL 文档同样写两条路：Pro 会员直接用，或自备 DeepL API（Free API 每月 50 万字符，Pro API 每 100 万字符 25 美元，这是它转述的 DeepL 官方价格）。还写了实验中的自建 DeepLX：开发者设置开 Beta 后，在 DeepLX(Beta) 里填自己的 URL。（https://immersivetranslate.com/zh-Hans/docs/services/deepL/）

Ollama 从插件 1.15.1 起支持，文档写本地模型、费用上完全免费，默认在本机跑。跨域要设 `OLLAMA_ORIGINS`。临时接入页给的 OpenAI 兼容地址是 `http://localhost:11434/v1/chat/completions`。（https://immersivetranslate.com/zh-Hans/docs/services/ollama/ ，https://immersivetranslate.com/zh-Hans/docs/services/ai/）

自定义接口文档写的是他们公开的请求约定，不是未公开的内部路径：POST，`application/json`，体里有 `source_lang`、`target_lang`、`text_list`；响应是 `translations`，每项有 `detected_source_lang` 和 `text`。文档还写网页里的非文本会先换成占位符，译完再还原。同一页说沉浸式翻译模型可走自定义接口，入口是设置里的开发者模式打开 Beta。（https://immersivetranslate.com/zh-Hans/docs/services/custom/）

请求落点，只记页面写明的部分：

- 信任中心：排版和结构分析在本地做，只把要翻译的原文送到翻译接口。Pro 用户可配私有 API Key，请求直达所选服务商，无中间存储。这句的主语是 Pro 用户。（https://immersivetranslate.com/zh-Hans/security）
- 隐私政策：网页翻译的内容只发到用户选的翻译引擎；自定义 API 这类由客户端直接发起的请求，不属于该段所讲的「我们提供的翻译功能」。会员 PDF 会加密传到 Mathpix 做版面提取，再传回来生成译文。（https://immersivetranslate.com/zh-Hans/docs/PRIVACY/）
- FAQ：扩展用的谷歌翻译是免费 API；遇到 429 时，把 `translate.googleapis.com` 加进代理规则。同页写会员使用的 AI 服务走 Azure 企业版 OpenAI，所以 OpenAI 封禁中国区 API Key 不影响会员这条服务。（https://immersivetranslate.com/zh-Hans/docs/faq/）
- 服务索引把 Azure OpenAI 的接口写成 `openai-api.immersivetranslate.com`。页面没有进一步说明哪些套餐、哪些点击会打到这个域名。（https://immersivetranslate.com/zh-Hans/docs/services/）
- 高级配置写插件默认 30 天清理翻译缓存（`cacheMaxAgeDay`）。还写已支持「免费 AI 聚合翻译」，该模式暂不支持 AI 术语库和自定义提示词，可用配置关掉并回到旧的非聚合免费 AI。页面没有说明聚合请求发往哪一台服务器。（https://immersivetranslate.com/zh-Hans/docs/advanced/）
- 油猴脚本访问非默认域名时，要在脚本头声明 `@connect`，否则自定义接口请求失败。这说明脚本版的请求受用户脚本权限域限制。（https://immersivetranslate.com/zh-Hans/docs/faq/ ，https://immersivetranslate.com/zh-Hans/docs/services/ollama/）

中文介绍写「30+ 种翻译服务」，英文介绍写 “10+”，英文首页写 “over 20”。三处都是官网，数字不一致。（https://immersivetranslate.com/zh-Hans/docs/ ，https://immersivetranslate.com/docs/ ，https://immersivetranslate.com/）

## 6. 专站适配与自定义规则

高级配置页面向会 HTML/CSS/JSON 的用户。入口在开发者设置。优先级从高到低：命中的 `rules`，然后 `generalRule`，然后内置默认。命中某条 rule 时与 generalRule 合并，以 rule 的字段为准。（https://immersivetranslate.com/zh-Hans/docs/advanced/）

页面写明的匹配和范围：

- `matches` / `excludeMatches`：域名、完整 URL、通配符、`file://*`。`*.twitter.com` 不包含根域名 `twitter.com`。
- `selectors`：只翻译匹配到的元素，会覆盖默认范围。
- `excludeSelectors` / `excludeTags`：排除不翻译的元素或标签。
- `stayOriginalSelectors` / `stayOriginalTags`：保持原样，文档举例是 `code`。
- 建议用 `.add` / `.remove` 在内置规则上增量改，避免整段覆盖。可用内置 `id` 复用规则。文档点名的 id 有 `twitter`、`isEbook`、`isEbookBuilder`、`pdf`。
- 还可按站点指定翻译服务、译文主题、源语言，以及「总是翻译 / 永不翻译」的 URL 和语言。
- `globalStyles` 用来改页面样式，文档里的 Twitter 例子是取消行数截断，避免译文被切掉。
- `aiRule` 用来跟类 GPT 页面的流式消息：正在生成的节点、消息容器、是否增量更新。
- 内置规则全文，文档指向 https://github.com/immersive-translate/next-immersive-translate/blob/main/docs/buildin_config.json 。本次没有打开这个 JSON。

FAQ 写：扩展会定时同步官方网页适配规则；点扩展图标打开面板时也会检测并更新。人少的站点建议先悬停，或自己写用户规则；人多的站点可以等官方适配。站点用 `translate="no"` 或 `notranslate` 标出的区域，默认尊重、不翻。（https://immersivetranslate.com/zh-Hans/docs/faq/）

更新日志 1.31.9 写可以设置「不使用插件的网址」，1.32.10 写该名单也作用于 iframe。（https://immersivetranslate.com/zh-Hans/docs/CHANGELOG/）

## 7. 账号、同步与付费壁

登录相关，隐私政策写收集电子邮箱，用于识别、登录、找回密码和邀请试用；也可通过谷歌、苹果或微信的 OpenID 和邮箱登录。FAQ 写微信登录目前只支持电脑；电脑微信注册的账号要在移动端另用邮箱注册，再在个人中心「集成」里绑定微信，会员权益会同步过去。注销路径是「个人中心 - 账户管理 - 注销账户」，提交后立即生效，15 日内该邮箱不能重新注册。（https://immersivetranslate.com/zh-Hans/docs/PRIVACY/ ，https://immersivetranslate.com/zh-Hans/docs/faq/）

设备：定价页 FAQ 写每个账户最多同时 8 台，这里的设备指浏览器；超出后最早登录的会被退出。（https://immersivetranslate.com/zh-Hans/pricing）

同步：定价对照表里「多设备同步配置」在 Max 和 Pro 列是图标，Free 列是「—」。本次把图标读成「有」，因为相邻的「漫画翻译」行用文字写额度，免费列才用「—」。优先电子邮件支持同样是 Max/Pro 有、Free 为「—」。（https://immersivetranslate.com/zh-Hans/pricing）更新日志 1.34.2 写 Pro 可在术语库详情里看和恢复云端历史；并修过「本地删掉的始终翻译网址被云端同步加回来」。（https://immersivetranslate.com/zh-Hans/docs/CHANGELOG/）

价格以下均于 2026-10-28 从页面抄下。简体中文定价页使用人民币符号 ¥，页面没有另写 ISO 货币代码。当时页面停在年度订阅，本次点击「年度订阅」开关后数字没有变成另一套月付价，所以没有独立的按月标价。

个人套餐，年度视图（https://immersivetranslate.com/zh-Hans/pricing）：

- Max：页面显示 ¥133.25/月，¥1599/年，划线价 ¥2388/年，文案「立省 ¥789」「年度订阅（立省 33%）」。免费试用 3 天。试用结束按 ¥1599 自动续费，试用期内取消不扣款。另有「我想用数字货币支付」，本次没有点进支付流程。
- Pro：页面标 Popular。¥49/月，¥588/年，划线价 ¥828/年，「立省 ¥240」「立省 28%」。试用 3 天后按 ¥588 自动续费。
- 免费版：无需付费，安装即用；按钮是「注册登录」。

对照表在「年度订阅（立省 28%）」标题下的三列是 Max / Pro / Free：

- 顶级翻译模型：200 万 Tokens/月 / — / —
- 高级翻译模型：5000 万 Tokens/月 / 2000 万 Tokens/月 / —
- 普通翻译模型：三列都是不限 Token
- 网页翻译、PDF 翻译、YouTube 双语字幕、输入框翻译、双语电子书制作、离线图片翻译：三列都是不限次数
- PDF Pro：1000 页/月 / 1000 页/月 / —
- BabelDOC：三列都是「按 Token 计量」
- YouTube 双语字幕下载：不限次数 / 不限次数 / —
- AI 生成视频字幕：1000 分钟/月 / 1000 分钟/月 / —
- 漫画翻译：3000 张/月 / 3000 张/月 / —
- 多设备同步配置、优先电子邮件支持：Max 与 Pro 有，Free 为 —

免费卡上的功能列表是：网页翻译、PDF 翻译、BabelDOC、YouTube 双语字幕、双语电子书制作、输入框翻译、离线图片翻译，并写不限次数须遵守防滥用原则。卡片上的 BabelDOC 没有写「不含」。帮助中心则把漫画、服务端图片识别、PDF Pro 写成会员能力。（https://immersivetranslate.com/zh-Hans/docs/features/manga/ ，https://immersivetranslate.com/zh-Hans/docs/features/image/ ，https://immersivetranslate.com/zh-Hans/docs/features/pdf/）

定价页 FAQ 写：可以完全免费使用；免费用户单日请求有上限，注册后额度更高；针对 DeepL、OpenAI、Claude 提供每月最高 5000 万 Token。这句和对照表里「顶级模型只在 Max、且是 200 万」不是同一套数字。付费会员不受该防滥用策略限制，并有更高频率权限。具体每日上限没有写出数字。（https://immersivetranslate.com/zh-Hans/pricing）

企业套餐同一天打开：企业版按座席加用量计费，联系销售；席位包含 Pro 个人版全部功能，另有席位管理、席位规则、席位额度、企业术语库、第三方授权登录、高级客户服务。企业定制版是私有化部署或 500 席位以上：数据本地存储、额外价格优惠、专属支持、数据完全本地可控、JS-SDK、文档翻译 API、部署支持、服务响应保障。页面没有给出企业单价。（https://immersivetranslate.com/zh-Hans/pricing）

额度周期：年费买的是连续 12 个月会员资格，权益按月发放、按月刷新，不跨月累计，不是一次性全年额度池。（https://immersivetranslate.com/zh-Hans/docs/subscription-quota/）

支付与退款，官方文字不完全相同：

- 定价页：支付用 Stripe，邮箱收 Invoice 和 Receipt。要中国增值税普通发票就不要在官网下单，去官方淘宝店买，确认收货后在淘宝申请。本次没有打开淘宝店。（https://immersivetranslate.com/zh-Hans/pricing）
- FAQ：微信支付要在群里找工作人员，付款后拿兑换码，到「兑换会员页」兑换。本次没有记录该页 URL。发票 FAQ 写目前仅年费会员可开。（https://immersivetranslate.com/zh-Hans/docs/faq/）
- 定价页退款 FAQ：月付首次购买后 24 小时、年付 72 小时可申请，且未大量使用；7–10 个工作日处理。取消订阅在个人主页「管理订阅」。
- 用户条款（2026-08-31）更细：购买后完全未用，7 天内可全额退；已用但按口径低于 5%，月付 24 小时、年付 72 小时可全额退；达到或超过 5% 不再全额退，订阅期内可按「剩余期限比例」和「当月剩余额度比例」里较低的一个部分退。年费的 5% 以首月额度做基数，不以 12 个月总和做基数。此前退过或被认定滥用，可以拒绝。（https://immersivetranslate.com/zh-Hans/docs/TERMS/）
- 条款写 Pro 资格不可转让、不能与他人共享。（https://immersivetranslate.com/zh-Hans/docs/TERMS/）

Edge 商店描述里的价格是另一套：￥0 / 1-Day Trial，￥69 / Month，￥588 / Year。没有 Max，试用天数也和定价页的 3 天不同。（https://microsoftedge.microsoft.com/addons/detail/amkbmndfnliijdhojkpoglbnaaahippg）

App Store 内购，页面上的标价是美元符号：Monthly Pro $9.99，Annual Pro $79.99，Max Monthly Membership $34.99，Max annual membership $289.99。打开的 URL 没有国家码。订阅说明写的是向 Apple Account 扣款，和官网 Stripe 不是同一条支付路径。（https://apps.apple.com/app/immersive-translate/id6447957425）

联盟：首次经推广链接访问后 365 天内第一次买 Pro 或 Max 的月付或年付，佣金是优惠后实付的 20%；买家首月或首年 5% 折扣。（https://immersivetranslate.com/zh-Hans/pricing）

## 8. 隐私与数据流向

以下只复述官方隐私政策、信任中心和商店披露，并标出它们互相不一致的地方。

隐私政策要点（https://immersivetranslate.com/zh-Hans/docs/PRIVACY/）：

- 账户只收集邮箱；第三方登录收集 OpenID 和邮箱。
- 文件/图片翻译会收集翻译过程中输入的内容（含图片、文件），不与个人信息关联，用于优化翻译、提供结果。
- BabelDOC 会收集并存储上传的文件，用于改进翻译质量；不永久存储，只在提供和传输结果所需范围内临时保留，服务完成后删除原文、文件和结果。
- 付款卡号不由他们直接存，交给支付服务商。
- 自动收集使用频率和功能使用，做汇总，不识别到个人。
- 网页翻译内容只发到所选翻译引擎；他们收集的是翻译频率、功能使用等统计。
- 会存翻译过程中的错误日志。
- 收集设备 id、浏览器型号和版本；设备 id 作匿名标识，不与个人身份关联。
- 可能用 IP 判断国家或地区，用于本地化、产品优化、安全和防滥用。
- 使用 Google Analytics 和 analytics.immersivetranslate.com。
- 会员 PDF 加密传给 Mathpix，只传必要文件，提取结果传回。
- 按所选引擎，把翻译所需文本传给第三方翻译服务商。客户端直接发出的自定义 API 请求不在这段「我们提供的翻译功能」里。
- 个人信息存储或处理地点写的是韩国，并说明有跨境传输。
- 标签和偏好分析在设备本地完成，不收集具体网站地址或详细浏览内容。
- Safari 权限提示里的「可读银行卡等敏感信息」被解释为：扩展技术上能读到页面全部内容，但只做翻译，不去收集银行卡。
- 服务不针对 13 岁以下儿童。

信任中心（https://immersivetranslate.com/zh-Hans/security）写的是另一组更绝对的句子：本地完成排版与结构分析，只发送要翻译的原文；不存储任何翻译日志，返回后从内存销毁；传输用 AES-256 和 TLS 1.3；Pro 的自备 Key 直达服务商、无中间存储；不靠广告或卖数据，订阅费是唯一收入；只收集账户状态、翻译字符统计这类功能性数据。页上写 ISO 27001、ISO 27701 已通过审核，并提到 GDPR 和日本个人信息保护法。

定价页的短句更绝对：「您翻译的任何内容都是私密的，我们不保留任何相关数据」「AI 翻译结果不会被存储，也不会被我们或任何第三方用于 AI 模型训练」「翻译请求全程加密」。（https://immersivetranslate.com/zh-Hans/pricing）

README 把范围收窄了：加密传输；在适用的官方翻译服务范围内，内容不用于训练；保留规则因功能和所选服务而不同；临时文件会说明用途和删除；第三方服务和自定义 API 的适用范围看信任中心和隐私政策。（https://github.com/immersive-translate/immersive-translate/blob/main/README.md）

Chrome 商店的开发者披露是 “will not collect or use your data”。Edge 商店披露则列出个人身份信息、认证信息、个人通信、用户活动（含点击、鼠标位置、滚动或按键）、网站内容。两份商店披露和隐私政策不是同一说法。（https://chromewebstore.google.com/detail/immersive-translate/bpoadfkcbjbfhfodiogcnhhhpibjhbnh ，https://microsoftedge.microsoft.com/addons/detail/amkbmndfnliijdhojkpoglbnaaahippg）

Firefox 商店描述与 README 相近：网页翻译按所选服务处理；需要临时留文件的功能会说明用途和删除；适用的官方翻译服务范围内不用于训练；请求走加密通道。（https://addons.mozilla.org/zh-CN/firefox/addon/immersive-translate/）

隐私模式（Beta，插件 1.23.1+）：启用内置或自定义 OneAIFW 后，翻译前把邮箱、手机号、身份证号等换成占位符，译完再还原。原理指向 OneAIFW 项目。这是可选的脱敏，不是默认数据流的全部说明。（https://immersivetranslate.com/zh-Hans/docs/features/sensitive/）

提示词文档写：`imt_theme`（整页摘要）和 `imt_terms`（抽出的关键术语）由专有服务提取，目前只提供给 Pro。本文不抄录该页的提示词正文。（https://immersivetranslate.com/zh-Hans/docs/prompts/）

## 9. 对同类插件最有用的产品机制

下面每条都是用户能感知的行为，以及官方文字里的边界。

1. 默认翻译单位是段落，译文插在该段原文下面，而不是把整页换成译文。整页替换是另一种模式，要从面板或「更多」切过去。边界：默认范围是「主内容」，导航和账号操作默认留下；Alt+W 或「翻译全部区域」才放宽。（https://immersivetranslate.com/zh-Hans/docs/ ，https://immersivetranslate.com/zh-Hans/docs/faq/）
2. 同一篇文章可以只看原文、双语、或只看译文，切换是临时的，不要求换引擎。边界：菜单文案在「显示原文」「还原原文」「仅译文」之间，文档没有统一成一个词。（https://immersivetranslate.com/zh-Hans/docs/usage/）
3. 悬停和划词是「先读原文，卡住再翻这一小段」。悬停默认关，而且要按住快捷键，避免鼠标一划就请求。边界：帮助中心对这个键有 ctrl 和 Shift 两种写法；页面没焦点时快捷键不触发。（https://immersivetranslate.com/zh-Hans/docs/features/hover/ ，https://immersivetranslate.com/zh-Hans/docs/usage/ ，https://immersivetranslate.com/zh-Hans/docs/faq/）
4. 输入框把「先想母语、再发出去」收成三下空格或一条 `/语言` 命令，搜索框和聊天框都能用。边界：富文本编辑器、地址栏、部分浏览器的移动端输入事件不在支持名单里；只翻译 `//` 后面的那一段。（https://immersivetranslate.com/zh-Hans/docs/input/）
5. 视频不自己生成一套播放器，而是等站点字幕出现后再做成双语；会议也要先打开会议产品自己的字幕。边界：没有字幕按钮的 B 站视频文档写明不支持；Netflix 当前是边播边译、样式自托管，人工字幕要退回旧方案。（https://immersivetranslate.com/zh-Hans/docs/features/video-subtitles/ ，https://immersivetranslate.com/zh-Hans/docs/faq/）
6. 免费图片识别放在浏览器里，所以跟浏览器和语种绑在一起；会员改走服务端，换来更多浏览器和语种。漫画是另一条会员能力，只在已适配的站点上从悬浮球打开。（https://immersivetranslate.com/zh-Hans/docs/features/image/ ，https://immersivetranslate.com/zh-Hans/docs/features/manga/）
7. PDF 分成「浏览器里直接翻标准电子版」和「上传后做复杂版面 / 扫描件」。用户能感到的差别是：免费路径打不开扫描件和公式；Pro 会把多栏重排成单栏。BabelDOC 是第三条、文档标明试验中的保留排版路径。边界：使用文档按页数限额，定价表按 Token，两套额度同时出现在官网。（https://immersivetranslate.com/zh-Hans/docs/features/pdf/ ，https://immersivetranslate.com/zh-Hans/docs/usage/ ，https://immersivetranslate.com/zh-Hans/pricing）
8. 引擎是可切换的，不是绑定一家。免费卡给一组普通模型；会员卡给一组带月 Token 的高级/顶级模型；另外始终可以填自己的 Key 或本地 Ollama。边界：Pro「直接使用 OpenAI/DeepL」和「自备 Key」是文档里的两条路；会员 OpenAI 被 FAQ 说成 Azure 企业版，自备 Key 被信任中心说成直达服务商。页面没有一张图说明每次点击选哪条路。（https://immersivetranslate.com/zh-Hans/pricing ，https://immersivetranslate.com/zh-Hans/docs/services/openai/ ，https://immersivetranslate.com/zh-Hans/docs/faq/ ，https://immersivetranslate.com/zh-Hans/security）
9. 专站效果来自一份会更新的规则，而不是每个网站各做一个插件。规则用域名加 CSS 选择器决定翻哪里、不翻哪里，用户可以只追加选择器。官方规则会自动同步，点开面板也会拉一次。边界：选择器写错会覆盖默认范围；小众站在官方规则到达之前只能悬停或自建规则。（https://immersivetranslate.com/zh-Hans/docs/advanced/ ，https://immersivetranslate.com/zh-Hans/docs/faq/）
10. 译文可以换样式，而且一个站点可以固定一种样式，避免全局样式把某个站的布局撑坏。高级配置还允许给该站单独换引擎、单独指定源语言、单独决定永远翻或不翻。（https://immersivetranslate.com/zh-Hans/docs/advanced/）
11. 大段网页会拆开请求。自定义接口的公开约定是一次提交一个文本数组，非文字用占位符保住，译完再嵌回。AI 路径还有单段和多段两种请求，多段默认用不常见的分隔符，减少模型把分隔符吃掉。整页摘要和术语提取被写成 Pro 才有的上下文。免费 AI 聚合模式则明确不能用术语库和自定义提示词。（https://immersivetranslate.com/zh-Hans/docs/services/custom/ ，https://immersivetranslate.com/zh-Hans/docs/prompts/ ，https://immersivetranslate.com/zh-Hans/docs/advanced/）
12. 付费墙切在「更贵的模型、复杂 PDF、漫画、服务端图片、字幕下载、无字幕视频分钟数、配置同步、邮件支持」，而不是切掉「打开网页看双语」本身。免费侧用防滥用和公平使用托底，注册后额度更高，但每日具体上限没有写数字。年付只是少付几个月的钱，额度仍然按月清零。（https://immersivetranslate.com/zh-Hans/pricing ，https://immersivetranslate.com/zh-Hans/docs/subscription-quota/）

## 10. 一手来源索引

本次实际打开并读到正文或页面标题的 URL。访问日均为 2026-10-28。

官网与产品页：

- https://immersivetranslate.com/
- https://immersivetranslate.com/zh-Hans/pricing
- https://immersivetranslate.com/zh-Hans/download/
- https://immersivetranslate.com/zh-Hans/security
- https://immersivetranslate.com/zh-Hans/android/
- https://immersivetranslate.com/zh-Hans/manga
- https://immersivetranslate.com/zh-Hans/area-translation/
- https://immersivetranslate.com/zh-Hans/meeting （仅标题和空壳，正文未展开）
- https://immersivetranslate.com/landing/steam
- https://immersivetranslate.com/ao3 （正文未展开）
- https://immersivetranslate.com/zotero-translator/ （跳到英文 URL，正文未展开）
- https://immersivetranslate.com/google-workspace （正文未展开）
- https://immersivetranslate.com/video/ai-video-translator/ （仅标题）
- https://livetranslate.immersivetranslate.com/zh-CN （仅标题）
- https://dash.immersivetranslate.com/ （未安装扩展，只有检测失败提示）

帮助中心：

- https://immersivetranslate.com/docs/
- https://immersivetranslate.com/zh-Hans/docs/
- https://immersivetranslate.com/zh-Hans/docs/installation/
- https://immersivetranslate.com/zh-Hans/docs/usage/
- https://immersivetranslate.com/zh-Hans/docs/faq/
- https://immersivetranslate.com/zh-Hans/docs/advanced/
- https://immersivetranslate.com/zh-Hans/docs/services/
- https://immersivetranslate.com/zh-Hans/docs/services/openai/
- https://immersivetranslate.com/zh-Hans/docs/services/deepL/
- https://immersivetranslate.com/zh-Hans/docs/services/custom/
- https://immersivetranslate.com/zh-Hans/docs/services/ollama/
- https://immersivetranslate.com/zh-Hans/docs/services/ai/
- https://immersivetranslate.com/zh-Hans/docs/features/webpage/
- https://immersivetranslate.com/zh-Hans/docs/features/hover/
- https://immersivetranslate.com/zh-Hans/docs/features/pdf/
- https://immersivetranslate.com/zh-Hans/docs/features/epub/
- https://immersivetranslate.com/zh-Hans/docs/features/subtitles/
- https://immersivetranslate.com/zh-Hans/docs/features/video-subtitles/
- https://immersivetranslate.com/zh-Hans/docs/videoSiteSupport/
- https://immersivetranslate.com/zh-Hans/docs/features/image/
- https://immersivetranslate.com/zh-Hans/docs/features/manga/
- https://immersivetranslate.com/zh-Hans/docs/features/sensitive/
- https://immersivetranslate.com/zh-Hans/docs/input/
- https://immersivetranslate.com/zh-Hans/docs/subscription-quota/
- https://immersivetranslate.com/zh-Hans/docs/prompts/ （读了机制，未把提示词抄进本文）
- https://immersivetranslate.com/zh-Hans/docs/js-sdk/
- https://immersivetranslate.com/zh-Hans/docs/CHANGELOG/ （读了卷首和 2026-07 至 2026-10 的 Release 条目，没有逐条读完全部历史）
- https://immersivetranslate.com/zh-Hans/docs/PRIVACY/
- https://immersivetranslate.com/zh-Hans/docs/TERMS/

GitHub：

- https://github.com/immersive-translate
- https://github.com/immersive-translate/immersive-translate
- https://github.com/immersive-translate/immersive-translate/blob/main/README.md （以 raw README 为准）

商店：

- https://chromewebstore.google.com/detail/immersive-translate/bpoadfkcbjbfhfodiogcnhhhpibjhbnh
- https://microsoftedge.microsoft.com/addons/detail/amkbmndfnliijdhojkpoglbnaaahippg
- https://addons.mozilla.org/zh-CN/firefox/addon/immersive-translate/
- https://apps.apple.com/app/immersive-translate/id6447957425

打开失败或没有读到商品/正文：

- https://immersivetranslate.com/sitemap.xml ：HTTP 500。
- https://addons.mozilla.org/firefox/addon/immersive-translate/ ：首次抓取返回需要 JavaScript。改用浏览器打开 zh-CN 页后成功。
- https://play.google.com/store/apps/details?id=com.immersivetranslate.browser 与 `id=com.immersivetranslate.transtify`：只得到前端壳，没有应用名、说明和价格。
- https://github.com/orgs/immersive-translate/repositories ：抓取超时。组织首页已列出主要仓库。

## 11. 缺口

这些点会直接影响一份同类插件 PRD，但官方页面没有写清，或写了互相冲突的版本。

- 一次普通网页翻译，在「免费谷歌 / 免费 AI 聚合 / 会员 Azure OpenAI / 用户自备 Key」之间到底谁发起请求、发到哪个域名、是否经过 `openai-api.immersivetranslate.com`。各页只覆盖了其中一片。
- 免费用户的每日请求上限具体是多少；注册前后差多少；「每月最高 5000 万 Token」对应免费、Pro 还是 Max。
- BabelDOC 到底按「免费 1000 页 / Pro 10000 页」还是三档都「按 Token」。PDF Pro 的 1000 页/月与使用文档里的会员提示，也没有对照说明。
- 按月付费的标价。本次定价页停在年度价，开关没有切出月付数字。Edge 描述的 ¥69/月、1 天试用，和 App Store 的美元内购，不能当成同一张价目表。
- 设置页的完整分组。dash 设置页因没有安装扩展而没有渲染，帮助中心只散落地点了若干组名。
- 悬停快捷键是 Ctrl 还是 Shift；右键菜单是「显示原文」还是「还原原文」。
- Transtify 和 `com.immersivetranslate.browser` 在 Play 上的产品说明；安卓浏览器「已更名且不再维护」与更新日志仍把 Android / iOS 沉浸式浏览器列为 Preview 渠道，二者关系未写明。
- 圈选、YouTube 直播、无字幕视频、AO3、Zotero、Google Docs 的帮助中心级操作说明。营销页或标题能确认功能存在，步骤和免费/付费边界没有在已展开的正文里写全。
- 翻译缓存存在哪里、是否上传；30 天只是高级配置里的清理周期。信任中心的「零保留」和隐私政策里的文件临时存储、错误日志，适用范围没有一张对照表。
