# 个人主页

优雅杂志风的个人主页 + 博客，一键部署到 GitHub Pages。

写博客**只需一个 `.md` 文件**，标题、分类、日期、摘要全部自动推导；推送后由 GitHub Action 构建成纯静态 HTML。

## 特性

- **杂志风设计**：衬线刊头、米白纸感底色、发丝分隔线、酒红强调色，响应式
- **零元数据写博客**：一个 `.md` 就是一个分类目录下的一个文件，无需 front-matter、无需索引、无需手写 HTML
- **纯静态产物**：运行时零 JS / 零外部依赖，快、稳、对搜索引擎友好
- **GitHub Pages 原生**：push 即构建部署，无需本地构建环境

## 快速开始

```bash
git init
npm install
npm run build                 # 生成 _site/
cd _site && python3 -m http.server 8000
# 浏览器打开 http://localhost:8000
```

> 首次 `git init` 让构建脚本能读 git 历史取日期；尚未 commit 时日期回退为文件修改时间。

## 写博客

在 `posts/<分类>/<标题>.md` 新建文件即可，例如 `posts/技术/我的第一篇文章.md`：

```markdown
这里是正文第一段，会自动成为列表里的摘要。

这里是正文第二段。可以写标题、列表、引用、代码块，正常 Markdown 语法都支持。
```

构建时自动推导：

| 字段 | 来源 |
|------|------|
| 标题 | 文件名（去掉 `.md`）；若正文首行是 `# 标题` 则用它覆盖 |
| 分类 | 所在目录名（`技术/`、`随笔/` …，目录名即分类名，可任意取） |
| 日期 | 该文件最后一次提交时间（`git log`，回退文件 mtime） |
| 摘要 | 正文第一个普通段落，截前 80 字 |

改完 `git push`，GitHub Action 自动构建并部署。

## 目录结构

```
├── posts/                    # 博客源文件（目录 = 分类）
│   ├── 技术/…
│   └── 随笔/…
├── templates/                # 页面模板（构建时填充占位标记）
│   ├── home.html             # 首页
│   ├── list.html             # 博客列表页
│   └── post.html             # 文章页
├── assets/                   # css / js / img（构建时原样拷贝）
├── scripts/build.mjs         # 构建脚本
├── .github/workflows/deploy.yml
├── package.json
├── .nojekyll                 # 保持 GitHub Pages 原样服务文件
└── .gitignore                # 忽略 node_modules/、_site/
```

构建产物输出到 `_site/`（不提交），由 Action 部署。

## 部署到 GitHub Pages

1. GitHub 新建仓库：
   - 想用 `https://<username>.github.io/` 访问 → 命名 `<username>.github.io`
   - 否则项目仓库 → 访问 `https://<username>.github.io/<repo>/`
2. 推送到 `main`：

   ```bash
   git add .
   git commit -m "init: personal homepage"
   git branch -M main
   git remote add origin https://github.com/<username>/<repo>.git
   git push -u origin main
   ```

3. 仓库 **Settings → Pages → Build and deployment → Source: `GitHub Actions`**。

之后每次 push 到 `main` 自动构建部署。注意 `package-lock.json` 需一并提交（CI 用 `npm ci` 安装依赖）。

## 自定义

| 想改什么 | 改哪里 |
|----------|--------|
| 姓名、简介、邮箱、社交链接 | `templates/home.html`（搜索 `TODO` 或「你的名字」） |
| 强调色（默认酒红 `#9b2c2c`） | `assets/css/style.css` 的 `--accent` |
| 头像 | 替换 `assets/img/avatar.svg` 并同步 `templates/home.html` 的 `<img src>` |
| 站点名（文章页标题后缀） | `scripts/build.mjs` 的 `SITE_NAME` |
| 字体 | 各模板 `<head>` 里的 Google Fonts 链接（如需完全离线可换系统字体） |
