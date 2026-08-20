# 个人主页

优雅杂志风的个人主页 + 博客，一键部署到 GitHub Pages。

- **主页内容**：全部在 `site.config.json` 里改，无需碰 HTML / CSS
- **写博客**：一个 `.md` 文件即可，标题 / 分类 / 日期 / 摘要自动推导
- **部署**：push 后由 GitHub Action 构建成纯静态 HTML，运行时零依赖

## 快速开始

```bash
git init
npm install
npm run build                 # 生成 _site/
cd _site && python3 -m http.server 8000
# 浏览器打开 http://localhost:8000
```

> 首次 `git init` 让构建脚本能读 git 历史取日期；尚未 commit 时日期回退为文件修改时间。

## 定制主页（site.config.json）

拿到仓库后，**只需改 `site.config.json` 这一个文件**，就能把它变成你自己的主页：

```json
{
  "name": "你的名字",
  "title": "你的名字 — 个人主页",
  "tagline": "一句话介绍你自己 —— 你是谁、在做什么、相信什么。",
  "eyebrow": "个人主页 · EST. 2026",
  "location": "城市，中国",
  "email": "hello@example.com",
  "github": "username",
  "avatar": "assets/img/avatar.svg",
  "about": ["第一段自我介绍……", "第二段……"],
  "skills": ["HTML / CSS", "JavaScript", "React", "Node.js", "Git"],
  "social": [
    { "label": "Email", "url": "mailto:hello@example.com" },
    { "label": "博客", "url": "blog/index.html" }
  ],
  "accent": "#9b2c2c"
}
```

| 字段 | 说明 |
|------|------|
| `name` | 姓名，出现在刊头、关于、页脚、文章页标题 |
| `title` | 浏览器标签标题（不填则自动用「姓名 — 个人主页」） |
| `tagline` | 刊头一句话定位 |
| `eyebrow` | 刊头上方的小字 |
| `location` / `email` / `github` | 刊头 meta 三要素（`github` 填用户名，自动生成 GitHub 页脚链接） |
| `avatar` | 头像图片路径（放 `assets/img/` 下） |
| `about` | 关于段落（数组，每个元素一段，首段自动首字下沉） |
| `skills` | 技能标签（数组，第一个自动高亮） |
| `social` | 页脚额外链接（`url` 以 `http` 开头会自动新窗口打开） |
| `projects` | 项目卡片（数组：`name`/`url`/`description`/`tags`），展示 GitHub 项目 |
| `accent` | 强调色（十六进制，如墨绿 `#2f5d50`） |
| `footer` | （可选）自定义页脚 HTML，不填则默认「© 年份 姓名 · 用 HTML & CSS 手工打造」 |

改完 `git push` 即生效。

## 写博客（只写一个文件）

在 `posts/<分类>/<标题>.md` 新建文件即可，例如 `posts/技术/我的第一篇文章.md`：

```markdown
这里是正文第一段，会自动成为列表里的摘要。

这里是正文第二段。可以写标题、列表、引用、代码块，正常 Markdown 语法都支持。
```

| 字段 | 来源 |
|------|------|
| 标题 | 文件名（去掉 `.md`）；若正文首行是 `# 标题` 则用它覆盖 |
| 分类 | 所在目录名（`技术/`、`随笔/` …，目录名即分类名，可任意取） |
| 日期 | 该文件最后一次提交时间（`git log`，回退文件 mtime） |
| 摘要 | 正文第一个普通段落，截前 80 字 |

改完 `git push`，GitHub Action 自动构建并部署。

## 目录结构

```
├── site.config.json         # 主页配置文件（改这里）
├── posts/                    # 博客源文件（目录 = 分类）
│   ├── 技术/…
│   └── 随笔/…
├── templates/                # 页面模板（构建时填充占位标记）
│   ├── home.html
│   ├── list.html
│   └── post.html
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
