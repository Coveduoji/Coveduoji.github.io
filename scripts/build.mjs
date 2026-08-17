/* ==========================================================================
   build.mjs — 把 posts 目录下的 .md 构建成静态 HTML（输出到 _site/）

   约定：posts/<分类>/<标题>.md
   - 标题 = 文件名（去掉 .md）；若正文首行是 `# 标题` 则用它覆盖文件名
   - 分类 = 所在目录名（目录名即分类名）
   - 日期 = 该文件最后一次提交时间（git log，回退文件 mtime）
   - 摘要 = 正文第一个普通段落（截前 80 字）
   正文无需 front-matter、无需任何元数据。

   用法：`npm run build`（在仓库根目录执行）
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { marked } from "marked";

const ROOT = process.cwd();
const POSTS_DIR = path.join(ROOT, "posts");
const TEMPLATES_DIR = path.join(ROOT, "templates");
const ASSETS_DIR = path.join(ROOT, "assets");
const OUT_DIR = path.join(ROOT, "_site");
const SUMMARY_LEN = 80;
const SITE_NAME = "你的名字"; // TODO: 与全站保持一致（用于文章页 <title>）

const escapeHtml = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// 递归收集 posts 下所有 .md 文件
function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name.toLowerCase().endsWith(".md")) out.push(p);
  }
  return out;
}

// 最后一次提交时间（回退文件修改时间）
function fileDate(file, gitRel) {
  const r = spawnSync("git", ["log", "-1", "--format=%aI", "--", gitRel], {
    cwd: ROOT,
    encoding: "utf8",
  });
  if (r.status === 0 && r.stdout.trim()) return r.stdout.trim().slice(0, 10);
  return fs.statSync(file).mtime.toISOString().slice(0, 10);
}

// 第一个普通段落作为摘要
function extractSummary(md) {
  let fence = false;
  const para = [];
  for (const raw of md.split("\n")) {
    const line = raw.trim();
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; continue; }
    if (fence) continue;
    if (line === "") { if (para.length) break; else continue; }
    if (/^(#{1,6}\s|>|[-*+]\s|\d+\.\s)/.test(line)) continue;
    para.push(line);
    if (para.join(" ").length >= SUMMARY_LEN) break;
  }
  let s = para.join(" ").replace(/[`*_~]/g, "").trim();
  if (s.length > SUMMARY_LEN) s = s.slice(0, SUMMARY_LEN) + "…";
  return s;
}

function derivePost(file) {
  const rel = path.relative(POSTS_DIR, file).split(path.sep).join("/");
  const slug = rel.replace(/\.md$/, "");
  const category = slug.split("/")[0];
  const gitRel = path.relative(ROOT, file).split(path.sep).join("/");

  let raw = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  let title = null;
  const h1 = raw.match(/^#\s+(.+?)\s*$/m);
  if (h1) { title = h1[1].trim(); raw = raw.replace(/^#\s+.+?\s*\n?/, ""); }
  if (!title) title = path.basename(file, ".md");

  return {
    slug,
    category,
    title,
    date: fileDate(file, gitRel),
    summary: extractSummary(raw),
    html: marked.parse(raw, { async: false }),
  };
}

// 文章条目（首页近期文章 / 列表页共用），hrefPrefix 区分相对路径前缀
function postEntry(p, hrefPrefix) {
  const href = encodeURI(hrefPrefix + p.slug + ".html");
  const meta = [p.date, p.category].filter(Boolean).join(" · ");
  return (
    `<a class="post" href="${href}">` +
    `<div class="post__meta">${escapeHtml(meta)}</div>` +
    `<div class="post__title">${escapeHtml(p.title)}</div>` +
    (p.summary ? `<p class="post__excerpt">${escapeHtml(p.summary)}</p>` : "") +
    `<span class="post__more">阅读全文</span></a>`
  );
}

const byDateDesc = (list) =>
  list.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));

function main() {
  const posts = walk(POSTS_DIR).map(derivePost);
  const tpl = {
    home: fs.readFileSync(path.join(TEMPLATES_DIR, "home.html"), "utf8"),
    list: fs.readFileSync(path.join(TEMPLATES_DIR, "list.html"), "utf8"),
    post: fs.readFileSync(path.join(TEMPLATES_DIR, "post.html"), "utf8"),
  };

  // 清空并重建 _site
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 首页：近期文章（最新 3 篇）
  const recent = byDateDesc(posts)
    .slice(0, 3)
    .map((p) => postEntry(p, "blog/"))
    .join("\n");
  fs.writeFileSync(
    path.join(OUT_DIR, "index.html"),
    tpl.home.replace("<!-- RECENT_POSTS -->", recent)
  );

  // 列表页：按分类分组，分类按最新文章日期倒序
  const byCat = new Map();
  for (const p of posts) {
    if (!byCat.has(p.category)) byCat.set(p.category, []);
    byCat.get(p.category).push(p);
  }
  const latestDate = (cat) => (byDateDesc(byCat.get(cat))[0] || {}).date || "";
  const cats = [...byCat.keys()].sort((a, b) => latestDate(b).localeCompare(latestDate(a)));
  let listHtml = "";
  for (const c of cats) {
    listHtml += `<div class="post-group"><h2 class="post-group__title">${escapeHtml(c)}</h2>`;
    for (const p of byDateDesc(byCat.get(c))) listHtml += postEntry(p, "");
    listHtml += "</div>";
  }
  fs.mkdirSync(path.join(OUT_DIR, "blog"), { recursive: true });
  fs.writeFileSync(
    path.join(OUT_DIR, "blog", "index.html"),
    tpl.list.replace("<!-- POST_LIST -->", listHtml)
  );

  // 文章页
  for (const p of posts) {
    let html = tpl.post;
    html = html.replace("<!-- PAGE_TITLE -->", `${escapeHtml(p.title)} — ${SITE_NAME}`);
    html = html.replace("<!-- TITLE -->", escapeHtml(p.title));
    html = html.replace("<!-- DATE -->", escapeHtml(p.date));
    html = html.replace("<!-- BODY -->", p.html);
    const outPath = path.join(OUT_DIR, "blog", p.slug + ".html");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, html);
  }

  // 拷贝静态资源与 .nojekyll
  fs.cpSync(ASSETS_DIR, path.join(OUT_DIR, "assets"), { recursive: true });
  const nojekyll = path.join(ROOT, ".nojekyll");
  if (fs.existsSync(nojekyll)) fs.copyFileSync(nojekyll, path.join(OUT_DIR, ".nojekyll"));

  console.log(`✓ 构建完成：${posts.length} 篇文章 → ${OUT_DIR}`);
}

main();
