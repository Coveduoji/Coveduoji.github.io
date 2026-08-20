/* ==========================================================================
   build.mjs — 读取 site.config.json + posts 下的 .md，构建静态站点到 _site/

   - 主页内容（姓名/简介/技能/链接/强调色等）在 site.config.json 里改
   - 博客只需在 posts/<分类>/<标题>.md 写正文，其余自动推导
     · 标题 = 文件名（或首行 # 标题）   · 分类 = 目录名
     · 日期 = 最后一次提交时间（回退 mtime） · 摘要 = 首段

   用法：npm run build（仓库根目录执行）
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
const CONFIG_PATH = path.join(ROOT, "site.config.json");
const SUMMARY_LEN = 80;

const escapeHtml = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// ---------- 配置 ----------
function loadConfig() {
  const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
  return {
    name: raw.name ?? "你的名字",
    title: raw.title ?? `${raw.name ?? "你的名字"} — 个人主页`,
    tagline: raw.tagline ?? "",
    eyebrow: raw.eyebrow ?? "",
    location: raw.location ?? "",
    email: raw.email ?? "",
    github: raw.github ?? "",
    avatar: raw.avatar ?? "assets/img/avatar.svg",
    about: raw.about ?? [],
    skills: raw.skills ?? [],
    social: raw.social ?? [],
    projects: raw.projects ?? [],
    footer: raw.footer ?? null,
    accent: raw.accent ?? "#9b2c2c",
  };
}

// 强调色 → 内联 CSS 变量覆盖（并派生 --accent-soft）
function accentCss(hex) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec((hex || "").trim());
  if (!m) return "";
  const r = parseInt(m[1].slice(0, 2), 16);
  const g = parseInt(m[1].slice(2, 4), 16);
  const b = parseInt(m[1].slice(4, 6), 16);
  return `<style>:root{--accent:${hex};--accent-soft:rgba(${r},${g},${b},0.08);}</style>`;
}

function footerNote(c) {
  if (c.footer) return c.footer;
  return `© ${new Date().getFullYear()} <em>${escapeHtml(c.name)}</em> · 用 HTML &amp; CSS 手工打造`;
}

// 页脚社交链接：github 自动生成 + social 列表
function buildSocial(c) {
  const links = [];
  if (c.github) {
    links.push(
      `<a href="https://github.com/${encodeURIComponent(c.github)}" target="_blank" rel="noopener">GitHub</a>`
    );
  }
  for (const s of c.social) {
    const external = /^https?:\/\//i.test(s.url || "");
    links.push(
      `<a href="${escapeHtml(s.url)}"${external ? ' target="_blank" rel="noopener"' : ""}>${escapeHtml(s.label)}</a>`
    );
  }
  return links.join("");
}

// 刊头 meta（📍 城市 / ✉️ 邮箱 / GitHub · 用户名）
function buildMeta(c) {
  const items = [];
  if (c.location) items.push(`<span>📍 ${escapeHtml(c.location)}</span>`);
  if (c.email) items.push(`<span>✉️ ${escapeHtml(c.email)}</span>`);
  if (c.github) items.push(`<span>GitHub · ${escapeHtml(c.github)}</span>`);
  return items.join("");
}

// 项目卡片（site.config.json 的 projects 数组）
function buildProjects(c) {
  return (c.projects || [])
    .map((p) => {
      const external = /^https?:\/\//i.test(p.url || "");
      const tags = (p.tags || [])
        .map((t) => `<span class="project__tag">${escapeHtml(t)}</span>`)
        .join("");
      return (
        `<a class="project" href="${escapeHtml(p.url)}"${external ? ' target="_blank" rel="noopener"' : ""}>` +
        `<div class="project__name">${escapeHtml(p.name)}</div>` +
        (p.description ? `<p class="project__desc">${escapeHtml(p.description)}</p>` : "") +
        (tags ? `<div class="project__tags">${tags}</div>` : "") +
        `<span class="project__link">GitHub ↗</span>` +
        `</a>`
      );
    })
    .join("");
}

// 各页面共用的替换表
function chrome(c) {
  return {
    "<!-- NAME -->": escapeHtml(c.name),
    "<!-- SOCIAL -->": buildSocial(c),
    "<!-- FOOTER -->": footerNote(c),
    "<!-- ACCENT -->": accentCss(c.accent),
  };
}

function apply(tpl, map) {
  let out = tpl;
  for (const [k, v] of Object.entries(map)) out = out.split(k).join(v);
  return out;
}

// ---------- 博客 ----------
function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name.toLowerCase().endsWith(".md")) out.push(p);
  }
  return out;
}

function fileDate(file, gitRel) {
  const r = spawnSync("git", ["log", "-1", "--format=%aI", "--", gitRel], {
    cwd: ROOT,
    encoding: "utf8",
  });
  if (r.status === 0 && r.stdout.trim()) return r.stdout.trim().slice(0, 10);
  return fs.statSync(file).mtime.toISOString().slice(0, 10);
}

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
  const c = loadConfig();
  const posts = walk(POSTS_DIR).map(derivePost);
  const tpl = {
    home: fs.readFileSync(path.join(TEMPLATES_DIR, "home.html"), "utf8"),
    list: fs.readFileSync(path.join(TEMPLATES_DIR, "list.html"), "utf8"),
    post: fs.readFileSync(path.join(TEMPLATES_DIR, "post.html"), "utf8"),
  };
  const base = chrome(c);

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 首页
  const recent = byDateDesc(posts)
    .slice(0, 3)
    .map((p) => postEntry(p, "blog/"))
    .join("\n");
  const home = apply(tpl.home, {
    ...base,
    "<!-- SITE_TITLE -->": escapeHtml(c.title),
    "<!-- TAGLINE -->": escapeHtml(c.tagline),
    "<!-- EYEBROW -->": escapeHtml(c.eyebrow),
    "<!-- META -->": buildMeta(c),
    "<!-- AVATAR -->": `<img src="${encodeURI(c.avatar)}" alt="${escapeHtml(c.name)}的头像" width="480" height="480">`,
    "<!-- ABOUT -->": c.about.map((p) => `<p>${escapeHtml(p)}</p>`).join(""),
    "<!-- SKILLS -->": c.skills
      .map((s, i) => `<span class="chip${i === 0 ? " chip--strong" : ""}">${escapeHtml(s)}</span>`)
      .join(""),
    "<!-- PROJECTS -->": buildProjects(c),
    "<!-- RECENT_POSTS -->": recent,
  });
  fs.writeFileSync(path.join(OUT_DIR, "index.html"), home);

  // 列表页（按分类分组）
  const byCat = new Map();
  for (const p of posts) {
    if (!byCat.has(p.category)) byCat.set(p.category, []);
    byCat.get(p.category).push(p);
  }
  const latestDate = (cat) => (byDateDesc(byCat.get(cat))[0] || {}).date || "";
  const cats = [...byCat.keys()].sort((a, b) => latestDate(b).localeCompare(latestDate(a)));
  let listHtml = "";
  for (const cat of cats) {
    listHtml += `<div class="post-group"><h2 class="post-group__title">${escapeHtml(cat)}</h2>`;
    for (const p of byDateDesc(byCat.get(cat))) listHtml += postEntry(p, "");
    listHtml += "</div>";
  }
  fs.mkdirSync(path.join(OUT_DIR, "blog"), { recursive: true });
  fs.writeFileSync(
    path.join(OUT_DIR, "blog", "index.html"),
    apply(tpl.list, { ...base, "<!-- POST_LIST -->": listHtml })
  );

  // 文章页
  for (const p of posts) {
    const html = apply(tpl.post, {
      ...base,
      "<!-- PAGE_TITLE -->": `${escapeHtml(p.title)} — ${escapeHtml(c.name)}`,
      "<!-- TITLE -->": escapeHtml(p.title),
      "<!-- DATE -->": escapeHtml(p.date),
      "<!-- BODY -->": p.html,
    });
    const outPath = path.join(OUT_DIR, "blog", p.slug + ".html");
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, html);
  }

  // 静态资源与 .nojekyll
  fs.cpSync(ASSETS_DIR, path.join(OUT_DIR, "assets"), { recursive: true });
  const nojekyll = path.join(ROOT, ".nojekyll");
  if (fs.existsSync(nojekyll)) fs.copyFileSync(nojekyll, path.join(OUT_DIR, ".nojekyll"));

  console.log(`✓ 构建完成：${posts.length} 篇文章 → ${OUT_DIR}`);
}

main();
