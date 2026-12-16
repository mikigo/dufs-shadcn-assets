<p align="center">
  <img src="public/.dufs_shadcn_assets/logo.svg" alt="Logo" width="64" />
</p>

# dufs-shadcn-assets

> **dufs 的前端主题项目** — 通过 `dufs --assets` 替换 dufs 内置 UI 的现代化文件管理界面。

基于 [shadcn/ui](https://ui.shadcn.com/)（Base UI 实现）与 Tailwind CSS v4 构建。文件预览能力由 Open File Viewer 提供，覆盖 30+ 种文件格式。

## 亮点

<p align="center">
  <img src="website/public/home.png" alt="Screenshot" width="100%" />
</p>

- **vscode-icons 文件图标** — 文件/文件夹图标与 VS Code 一致：599 种扩展名 + 1923 种文件名 + 524 种文件夹名，构建时内联 863 个实际使用的 SVG
- **双视图模式** — 图标视图 / 列表视图自由切换，可通过 `config.json` 配置默认模式
- **富媒体文件预览** — 支持 Office 文档、PDF、图片、视频、音频、3D 模型、CAD、GIS 地图、电子书、压缩包等 30+ 格式在线预览
- **侧边栏文件树** — 虚拟滚动 + 懒加载 + 自动跟随导航展开选中，大数据量目录也流畅
- **目录视图虚拟滚动** — 列表与图标视图均只渲染可见行，上万文件的目录首屏约 0.6s（改造前约 8.7s），DOM 节点从 24 万降到千级以内
- **Vercel Geist 风格** — 深浅色双主题，手动切换 / 跟随系统偏好，CSS 变量体系完备
- **单页应用** — 构建产物为单个 `index.html`，不依赖任何 CDN
- **快速导航** — 目录切换使用 dufs 的 `?json` 接口，只传输目录元数据而非整页 HTML
- **上传增强** — 队列串行上传、断点续传、文件夹递归拖拽、离开保护、上传前认证检查
- **品牌可定制** — Logo、标题、默认视图等通过 `config.json` 配置，运行时生效

## 快速开始

从 [Releases](../../releases) 页面下载最新的 `dist.zip`，解压后直接使用：

```bash
# 解压到任意目录，例如 ./assets
unzip dist.zip -d ./assets

# 启动 dufs，指定 assets 目录
dufs ./data-path --assets ./assets
```

> `dist/` 内包含 `index.html`、`cmaps/`、`standard_fonts/` 与 `.dufs_shadcn_assets/`，请整体解压，不要只取 `index.html`。

## 特性一览

### 文件管理与导航

- **侧边栏文件树** — 虚拟滚动树形目录，懒加载子节点，自动跟随浏览位置展开并选中
- **大目录不卡顿** — 列表 / 图标视图按可见区域渲染，右键菜单全局复用一份，万级文件目录可正常浏览
- **面包屑导航** — 分段路径点击跳转，支持中文路径，Home 图标一键回根
- **搜索** — 居中搜索栏，后端 `?q=` 查询，URL 参数持久化
- **SPA 路由** — `pushState` + `popstate`，浏览器前进后退完整支持
- **路径前缀** — 支持 `dufs --path-prefix /fs` 部署，所有请求与链接自动带上前缀

<p align="center">
  <img src="website/public/view-mode-list.png" alt="列表视图" width="100%" />
  <br><em>列表视图 — 排序、操作按钮、面包屑导航</em>
</p>

### 文件操作

| 操作 | 说明 |
|------|------|
| 上传 | 多文件选择 / 多文件拖拽 / 文件夹递归拖拽（可混合） |
| 下载 | 单文件下载 / 目录 ZIP 打包下载 / 认证 token 自动生成 |
| 新建 | 创建文件夹 (MKCOL) / 创建文件 (PUT) |
| 删除 | 确认对话框，操作后自动刷新 |
| 移动/重命名 | 对话框预填原路径，MOVE 方法，可选覆盖同名目标 |
| 复制链接 | 右键菜单 → Copy Link，复制文件或目录的完整 URL 到剪贴板 |
| 刷新 | 工具栏一键刷新当前目录（不会清空侧边栏树） |

### 上传增强

- **队列串行** — 多文件上传按顺序逐一处理，避免并发问题
- **断点续传** — 失败后 HEAD 获取已传字节，PATCH + `X-Update-Range: append` 续传
- **文件夹拖拽** — `webkitGetAsEntry` 递归遍历，自动 MKCOL 创建子目录后上传
- **离开保护** — 上传进行中 `beforeunload` 阻止页面关闭
- **认证预检** — 上传前自动 `CHECKAUTH` 检验认证状态
- **进度面板** — 右下角上传队列，支持重试、取消、清理已完成记录

### 文件预览

- **文本/代码** — highlight.js 语法高亮（36 种常用语言），智能 UTF-8/GBK 编码检测，超过 2 MB 自动截断
- **Markdown** — 目录下 `README.md` 自动渲染，GFM 表格/任务列表/代码块完整支持（文件名大小写不敏感）
- **富媒体预览 (OFV)** — 基于 [Open File Viewer](https://github.com/shinokada/open-file-viewer)，支持 Office 文档 (.docx/.pptx/.xlsx)、PDF、图片 (.png/.jpg/.gif/.webp/.svg/.psd)、视频 (.mp4/.mkv/.mov/.avi)、音频 (.mp3/.wav/.ogg)、3D 模型 (.glb/.gltf)、CAD (.dwg/.dxf)、GIS (.geojson/.kml)、压缩包 (.zip/.tar/.7z/.gz)、电子书 (.epub)、邮件 (.eml)、XMind 思维导图 等 30+ 格式
- **PDF 中文字体** — PDF.js 的 cmaps 与 standard_fonts 随 assets 发布，通过 dufs 资源前缀加载
- **在线编辑** — 可编辑文本文件支持 Ctrl+S 保存、Esc 取消；GBK 文件会禁用编辑以免编码损坏

<p align="center">
  <img src="website/public/预览-script-file.png" alt="代码预览" width="49%" />
  <img src="website/public/在线编辑.png" alt="在线编辑" width="49%" />
  <br><em>代码语法高亮预览 & 在线编辑</em>
</p>

<p align="center">
  <img src="website/public/预览-word.png" alt="Word 预览" width="32%" />
  <img src="website/public/预览-excel.png" alt="Excel 预览" width="32%" />
  <img src="website/public/预览-ppt.png" alt="PPT 预览" width="32%" />
  <br><em>Office 文档在线预览：Word · Excel · PowerPoint</em>
</p>

<p align="center">
  <img src="website/public/自动渲染当前目录下的README.png" alt="README 自动渲染" width="100%" />
  <br><em>目录下 README.md 自动渲染</em>
</p>

### 图标系统

从本地 VS Code 扩展解析 `vsicons-icon-theme.json`，构建时自动生成图标映射表与内联 SVG。匹配顺序：

1. 完整文件名匹配（`.gitignore` → `file_type_git`）
2. 双扩展名匹配（`.tar.gz` 等复合扩展名）
3. 单扩展名匹配（`.js` → `file_type_js`）
4. 常用扩展名回退
5. 默认文件图标

文件夹名（`.git`、`node_modules`、`src` 等）匹配对应的文件夹图标。所有内联 SVG 的 `id` / `class` 在构建时加上唯一前缀，多个图标同时显示时渐变与蒙版不会互相干扰。暗色模式下自动应用亮度/饱和度滤镜保持辨识度。

### 主题系统

- **深浅色双主题** — 工具栏一键切换，手动切换 / 跟随系统偏好自动检测
- **单一主题状态** — 主题切换、Logo、代码高亮共享同一状态，切换即时生效
- **Vercel Geist 风格** — shadow-as-border 技巧，精细的圆角和间距
- **Sidebar 独立配色** — 侧边栏与主内容区视觉分离
- **细滚动条** — 6px 主题色滚动条，hover 加深
- **偏好持久化** — `localStorage` 保存主题和侧边栏宽度

<p align="center">
  <img src="website/public/dark-home.png" alt="深色模式" width="100%" />
  <br><em>深色模式 — 暗色主题 + vscode-icons 暗色适配</em>
</p>

### 认证支持

- HTTP Basic / Digest Auth 集成
- Login/Logout 按钮，`CHECKAUTH` 方法触发浏览器认证对话框
- 下载时自动生成临时 token
- 上传前认证预检

### Logo / 品牌定制

将配置和资源文件放在 `.dufs_shadcn_assets/` 目录下，放到数据目录根路径（即 dufs 服务的目录）即可生效，无需重新构建：

```bash
# dufs ./data-path --assets ./assets
# 把 dist.zip 中的 .dufs_shadcn_assets 目录拷贝到 data-path 目录下

data-path/
├── .dufs_shadcn_assets/
│   ├── config.json  # 配置文件
│   ├── logo.svg
│   ├── logo-dark.svg
│   └── favicon.svg
└── your-files...
```

> **注意**：`.dufs_shadcn_assets/` 目录在界面中被屏蔽，不会出现在文件树和文件列表中。
> 如需在服务端也隐藏，可给 dufs 加上 `--hidden .dufs_shadcn_assets`。

## 配置

### 自定义配置 (`.dufs_shadcn_assets/config.json`)

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `site_title` | string | (空) | 浏览器标签页标题，未设置时回退到 `logo_text` |
| `logo_text` | string | (空) | 侧边栏标题 |
| `logo` | string | (空) | 浅色模式 Logo 路径（相对于 `.dufs_shadcn_assets/`，如 `./logo.svg`） |
| `dark_logo` | string | (空) | 深色模式 Logo 路径 |
| `logo_size` | string | `28px` | Logo 图片尺寸 |
| `logo_text_font_size` | string | `20px` | 标题文字大小 |
| `view_mode` | string | `icons` | 默认视图模式 (`icons` / `list`) |
| `theme` | string | `light` | 默认主题 (`light` / `dark`) |
| `footer` | string | (空) | 文件区域底部文字，支持 HTML 标签 |
| `lock_edit_files` | string[] | `[]` | 禁止编辑的文件路径列表，如 `["/README.md"]` |

### 示例

```json
{
  "site_title": "My Server",
  "logo_text": "My Server",
  "logo": "./logo.svg",
  "dark_logo": "./logo-dark.svg",
  "view_mode": "list",
  "theme": "dark",
  "footer": "Powered By @<a style=\"text-decoration: underline\" href=\"https://github.com/mikigo\" target=\"_blank\">mikigo</a>",
  "lock_edit_files": [
    "/README.md"
  ]
}
```

> `footer` 以 HTML 方式渲染，请只在受信任的环境中使用。

## 开发

```bash
npm install
npm run dev     # 本地开发
npm run build   # 生成 dist/（并同步 .dufs_shadcn_assets 到 sample-files）
npm run lint
```

本地调试：

```bash
dufs ./sample-files -A --assets dist
```

图标数据来自 `scripts/vsicons-icon-theme.json`。构建时 `scripts/generate-vsc-icon-map.mjs` 生成：

- `src/generated/vsc-icon-map.ts` — 扩展名/文件名/文件夹名映射
- `src/generated/vsc-icon-svg.ts` — 内联 SVG（已完成 id 前缀化）

## License

MIT
