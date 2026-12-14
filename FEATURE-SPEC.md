# JSON Formatter JSON格式化工具 · 网站功能需求文档 v1.0

> 目标网站：jsonformatter.org 类（开发者工具常青树，搜索需求长期稳定）
> 项目目录：`06-jsonformatter-JSON格式化工具`，产物目录：`site/`
> 技术基线：纯静态 HTML + 原生 CSS + 原生 JS，零构建，零后端，localStorage 存储，Cloudflare Pages 直接部署；CSS 采用 `tokens.css` / `site.css` / `tools.css`，暗色主题、JSON-LD SEO、纯文本正文、`sitemap.xml` / `robots.txt` / `llms.txt` / `ads.txt`
> 制定日期：2026-12-10

---

## 1. 项目定位与复刻边界

### 1.1 一句话定位
一个在浏览器本地运行的 JSON 工具箱：粘贴 JSON 后立即校验并定位错误行号，支持 2 / 4 空格与 Tab 格式化、树形折叠视图、压缩（Minify）、字符串转义 / 反转义、下载 `.json` 与示例一键载入；配套 Validator / Minify / JSON-to-YAML 长尾页。

### 1.2 复刻目标（与参考站一致的功能点）
| 参考站功能 | 是否复刻 | 实现方式 |
|---|---|---|
| JSON 输入 / 粘贴 | ✅ | textarea + 行号 gutter + 示例按钮 |
| Parse 校验（错误行号 + 原因） | ✅ | `JSON.parse` + 字符位置→行列映射 + 中文原因映射表 |
| 格式化缩进 2 / 4 空格 / Tab | ✅ | `JSON.stringify(obj, null, indent)` + 行号渲染 |
| 树形可折叠视图（Tree View） | ✅ | `details` / `summary` 递归渲染，深度 ≥3 默认折叠 |
| 压缩 Minify | ✅ | `JSON.stringify(obj)` + 体积节省百分比 |
| 转义 / 反转义（Escape / Unescape） | ✅ | `JSON.stringify(raw)` / `JSON.parse` 字符串字面量 |
| 下载 `.json` | ✅ | Blob + `application/json;charset=utf-8` |
| 示例数据一键载入 | ✅ | 5 组内置样本（简单 / 嵌套 / 数组 / API / Unicode） |
| `json-to-yaml.html` | ✅ | 轻量转换器，静态实现，非完整 YAML 1.2 |
| 云端校验 / 账号同步 | ❌ | 后端依赖，改为本地解析 + localStorage 最近输入 |
| 广告位 | ✅ | 输出区下方容器占位，`adsense.enabled=false` 时不注入脚本 |

### 1.3 合理补充的需求（参考站未明确但本站增强）
- **绝不 eval**：只使用 `JSON.parse`，不执行输入中的任何 JavaScript，避免 XSS。
- **大文件保护**：> 200KB 时用 Web Worker（`formatter-worker.js`）解析与序列化，主线程显示“处理中…”；Worker 不可用时回退主线程。
- **错误本地化**：把浏览器英文错误消息映射为中文原因，保留原始英文作为副信息。
- **深浅双主题**：对齐 qrcode-ai 主题系统，跟随系统 + 手动切换并持久化；代码高亮配色随主题切换。
- **可访问性**：错误横幅 `role='alert'`，树节点可键盘展开，状态徽章用文字而非仅颜色表达。
- **SEO 静态化**：每个长尾页有独立 title / description / JSON-LD，正文为纯文本，AdSense 爬虫可读。

---

## 2. 页面结构（Sitemap）

| 路径 | 页面 | 职责 |
|---|---|---|
| `/index.html` | 首页（格式化器） | 左输入右输出，核心工具：校验→格式化→树形→下载 |
| `/json-validator.html` | JSON 校验 | 长尾页：错误定位与常见错误类型说明，预置错误示例 |
| `/json-minify.html` | JSON 压缩 | 长尾页：Minify 体积对比与使用场景 |
| `/json-to-yaml.html` | JSON 转 YAML | 长尾页：轻量转换说明与限制提示 |
| `/about.html` | 关于 | 站点故事、本地处理与隐私说明 |
| `/faq.html` | FAQ | 常见问题 + FAQPage JSON-LD |
| `/contact.html` | 联系 | 站内表单，`mailto` 使用站内路由，不使用 `example.com` |
| `/privacy.html` | 隐私政策 | 说明输入不上传、仅 localStorage 存最近记录 |
| `/terms.html` | 服务条款 | 工具边界与免责声明 |
| `/404.html` | 404 | 自定义错误页，返回格式化器入口 |

配套静态文件：`robots.txt`、`sitemap.xml`、`llms.txt`、`ads.txt`（未开通广告时为注释占位）、`site.config.json`、`assets/css/tokens.css`、`assets/css/site.css`、`assets/css/tools.css`、`assets/js/*.js`、`assets/img/*`。

---

## 3. 核心功能详细需求

### 3.1 输入与 Parse 校验（F-01）
**输入**：textarea 中的 JSON 文本，上限 2MB。
**输出**：合法时得到 JS 对象 `obj`；非法时得到 `{ line, column, reason, rawMessage, excerpt }`。

**校验算法（按序执行）**：
1. 读取文本并 `trim()`；空文本 → 错误 `请输入 JSON 内容`，行列记为 1:1。
2. `try { obj = JSON.parse(text) } catch (err) { ... }`。
3. 优先从 `err.message` 中匹配 `line Y column Z`（现代浏览器提供）；否则匹配 `/position (\d+)/` 取得字符偏移 `pos`。
4. 偏移换算：`before = text.slice(0, pos)`；`line = before.split('\n').length`；`column = pos - before.lastIndexOf('\n')`。
5. 原因映射表：`Unexpected token` / `Unexpected non-whitespace` → 意外的符号或根值后有多余内容；`Unexpected end` → JSON 意外结束，可能缺少右括号或引号；`Expected property name` / `Expected string literal` → 属性名必须用双引号包裹；`Bad control character` → 字符串中存在未转义控制字符；`Unterminated string` → 字符串未闭合；`Expected ',' or '}'` → 对象成员之间缺少逗号或右花括号；其余保留英文原文。
6. `excerpt = text.slice(Math.max(0, pos - 20), pos + 20)`，在错误横幅中用等宽字体展示并高亮出错字符。
7. 成功时状态徽章显示 `Valid JSON`；失败时显示 `Invalid JSON` 并清空输出区，保留输入原文供修改。

**交互流程**：输入 → 250ms 防抖 → 校验 → 更新徽章 / 错误横幅 → 成功时自动按当前缩进偏好格式化。
**快捷键**：`Ctrl/⌘+Enter` 立即格式化；`Ctrl/⌘+` `K` 切换输入 / 输出焦点。

### 3.2 格式化与缩进（F-02）
- 缩进映射：`2 spaces → '  '`、`4 spaces → '    '`、`Tab → '\t'`；偏好写入 `jsonformatter-indent`。
- 核心调用：`formatted = JSON.stringify(obj, null, indent)`；对象键顺序沿用输入顺序（数字键会被 JS 引擎重排，FAQ 中说明）。
- 输出区使用等宽字体渲染，带行号 gutter；当前光标所在行高亮。
- 体积信息：`originalBytes = new Blob([text]).size`、`outputBytes = new Blob([formatted]).size`，显示 `X B → Y B`。
- 大文件分支：`text.length > 200000` 时创建 `new Worker('assets/js/formatter-worker.js')`，消息 `{text, indent, mode:'format'}`；Worker 返回 `{ok, value, error}`；`onerror` 时回退主线程并提示。
- 格式化失败（理论上不会发生）时保持上一次有效输出并显示错误横幅。

### 3.3 树形可折叠视图（F-03）
- 递归渲染节点类型：`object` / `array` / `string` / `number` / `boolean` / `null`。
- 容器节点用 `<details>` + `<summary>`：深度 `< 3` 默认 `open`，深度 `≥ 3` 默认折叠，根节点始终 `open`。
- `<summary>` 显示 key 与类型徽章（如 `user {3}`、`tags [2]`）；叶子节点显示原始值，字符串带引号与转义提示。
- 点击 key 复制 JSON Path（如 `$.user.name`），toast 提示 `Path copied`。
- 节点数 > 5000 时仅渲染前 5000 个，底部“加载更多”每次追加 2000，避免 DOM 过大。
- 点击叶子节点切换到文本视图，并尝试按 path 搜索定位到对应字符位置。
- 树视图与文本视图通过顶部 Tab 切换，状态写入 `jsonformatter-view`。

### 3.4 压缩 Minify（F-04）
- 核心调用：`minified = JSON.stringify(obj)`，移除所有非必要空白；字符串内部的空格原样保留。
- 节省率：`saving = Math.max(0, Math.round((1 - minBytes / originalBytes) * 100))`，展示 `已减少 xx%`。
- 输出工具栏按钮 `Minify` / `Format` 互换；`minify.html` 页默认进入 Minify 模式。
- 下载文件名按当前模式取 `formatted.json` 或 `minified.json`。

### 3.5 转义 / 反转义（F-05）
- `Escape` 标签：输入为普通字符串原文，输出 `JSON.stringify(raw)`，即带双引号的 JSON 字符串字面量（`\n` 转成 `\\n`，引号转成 `\"`）。
- `Unescape` 标签：输入必须是 JSON 字符串字面量；`parsed = JSON.parse(input)` 且 `typeof parsed === 'string'`，否则报错 `输入不是合法的 JSON 字符串字面量，请输入带双引号的字符串`。
- 提供 Swap 按钮：把输出写回输入并切换标签，便于往返验证。
- 与 F-01 明确区分：本功能处理“字符串值”，不处理完整 JSON 文档；FAQ 中举例说明。

### 3.6 下载、复制与示例（F-06）
- 下载：`new Blob([output], { type: 'application/json;charset=utf-8' })`，文件名 `formatted.json` / `minified.json`。
- 复制：Clipboard API `navigator.clipboard.writeText(output)`，失败回退隐藏 textarea + `document.execCommand('copy')`，成功 toast 1.5 秒消失。
- 示例数据 5 组：① 简单对象；② 三层嵌套 + 数组；③ 对象数组（用户列表）；④ API 风格（包含 `meta` / `data` / 分页）；⑤ Unicode 与 Emoji（中文 / `🚀`）。
- 点击示例：若输入非空先二次确认，确认后替换文本并立即格式化。
- 「清空」按钮二次确认后清空输入、输出、树视图与错误横幅，最近输入 key 保留。

### 3.7 JSON 转 YAML（F-07，仅 `/json-to-yaml.html`）
- 轻量转换规则：缩进固定 2 空格；对象输出 `key:` 后换行写子项；`null` → `null`，布尔小写，数字原样。
- 标量数组逐行 `- value`；对象数组首键内联为 `- key: value`，其余键相对缩进 2 空格。
- 字符串需引号的情况：包含 `: `、`#`、前后空格、换行，或等于 `true` / `false` / `null` / 数字字面量；用双引号包裹并转义内部双引号与反斜杠。
- 明确限制：不是完整 YAML 1.2 实现，不支持锚点 / 标签 / 多文档；页面顶部显示该提示。
- 输出可复制或下载 `converted.yaml`，MIME `text/yaml;charset=utf-8`。

---

## 4. 数据存储设计

| 存储项 | Key | 结构 | 上限 |
|---|---|---|---|
| 主题 | `jsonformatter-theme` | `'auto' | 'light' | 'dark'` | — |
| 最近输入 | `jsonformatter-recent` | `[{text,createdAt}]` | 5 条，每条 ≤ 50KB，总计 ≤ 200KB |
| 缩进偏好 | `jsonformatter-indent` | `'2' | '4' | 'tab'` | — |
| 视图偏好 | `jsonformatter-view` | `'text' | 'tree'` | — |
| YAML 引号偏好 | `jsonformatter-yaml-quotes` | `'auto' | 'always'` | — |

- 所有 `localStorage` 读写包在 `try/catch` 中；隐私模式或配额不足时降级为内存对象，界面不报错。
- 最近输入在校验成功后写入（只存合法 JSON），避免把错误信息持久化；超过总计 200KB 时丢弃最旧记录。
- Worker 不访问 localStorage，所有持久化由主线程统一处理。
- `site.config.json` 中的 `brand`、`baseUrl`、`adsense.enabled` 由各页静态读取，不作为用户数据存储。

---

## 5. 响应式体验

| 断点 | 布局 |
|---|---|
| ≥1024px | 左右双栏 50% / 50%：左输入 + 行号，右输出 Tab（Text / Tree / Minify）；工具条单行 |
| 768–1023px | 左右双栏 45% / 55%，输出区工具条换行，树视图字体缩小到 12px |
| <768px | 上下堆叠：顶部 sticky Tab `输入 / 输出 / 树形`，textarea 高 40vh，行号 gutter 隐藏 |

- 触屏：Tab 与工具按钮最小点击区域 44×44px；树节点 `<summary>` 支持点击展开。
- 键盘：Tab 顺序为工具条 → 输入 → 输出；`focus-visible` 2px 主题色描边；错误横幅 `role='alert'` 自动播报。
- 深色主题下键 / 字符串 / 数字 / 布尔使用不同低饱和色，对比度 ≥ 4.5:1。
- `prefers-reduced-motion: reduce` 时关闭状态徽章与 toast 动画。

---

## 6. SEO 与变现结构

- 每页 `<title>`、`<meta name='description'>`、`canonical`、OG / Twitter 卡片齐全，域名使用 Cloudflare 分配的 `*.pages.dev`。
- JSON-LD：首页与全站 `WebSite` + `WebApplication`；`json-validator.html` / `json-minify.html` / `json-to-yaml.html` 用 `HowTo`；`faq.html` 用 `FAQPage`。
- 每页正文含 ≥300 词纯文本说明（中文按字符计 ≥500 字），覆盖 “json formatter / json validator / minify json / json to yaml” 等语义，不依赖 JS 渲染。
- `sitemap.xml` 收录全部 10 个页面；`robots.txt` 用绝对 URL 指向 sitemap；`llms.txt` / `llms-full.txt` 提供 GEO 摘要。
- AdSense 位：输出区下方、FAQ 页侧栏各一个容器，`site.config.json` 中 `adsense.enabled=false` 时不注入脚本。
- Affiliate 位：about 页底部“开发者工具推荐”区块（占位链接，待提供真实链接），不伪造外链。

---

## 7. 验收标准（Definition of Done）

| 编号 | 检查项 | 通过条件 |
|---|---|---|
| A1 | 格式化 | 输入 `{"a":1,"b":[2,3]}`、2 空格缩进 → 输出第 2 行为两个空格 + `"a": 1`，数组元素各占一行 |
| A2 | 错误定位 | 输入 `{"a":1,}` → 状态为 Invalid，显示行号 / 列号与中文原因“意外的符号或根值后有多余内容” |
| A3 | Minify | 同上合法输入 Minify 后精确输出 `{"a":1,"b":[2,3]}` |
| A4 | 树视图 | 三层以上嵌套节点默认折叠，点击 `<summary>` 可展开，点击 key 复制 `$.a` 形式路径 |
| A5 | 转义往返 | 含换行与双引号的字符串 Escape 后再 Unescape，得到与原文完全一致的文本 |
| A6 | YAML 转换 | 输入 `{"name":"Tom","ok":true}` → 输出两行 `name: Tom` 与 `ok: true` |
| A7 | 下载 / 复制 | 下载文件以 `{` 开头且可被 `JSON.parse` 再次解析；复制内容与输出区一致 |
| A8 | 最近输入 | 合法输入后刷新，最近输入列表保留；非法输入不进入列表 |
| A9 | 响应式 | 375px 与 1440px 下无横向溢出，移动端可通过 sticky Tab 切换输入 / 输出 / 树形 |
| A10 | SEO | 10 页均有 JSON-LD，sitemap 收录 10 条，`ads.txt` 存在 |
| A11 | 占位符 | 全站 `__XXX__` 命中数 = 0，`example.com` 命中数 = 0 |
| A12 | 线上验证 | Cloudflare Pages 部署后首页 200，核心功能浏览器实测通过 |

---

## 8. 交付物清单

- `site/index.html` 及 `json-validator.html` / `json-minify.html` / `json-to-yaml.html` / `about.html` / `faq.html` / `contact.html` / `privacy.html` / `terms.html` / `404.html`
- `site/assets/css/`：`tokens.css` / `site.css` / `tools.css`
- `site/assets/js/`：`formatter.js` / `formatter-worker.js` / `tree-view.js` / `escape.js` / `yaml.js` / `export.js` / `theme.js` / `storage.js`
- `site/sitemap.xml`、`site/robots.txt`、`site/llms.txt`、`site/ads.txt`
- `site.config.json`（品牌 / URL / 广告配置）
- 部署后的 Cloudflare Pages 线上 URL
