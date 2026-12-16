

## 2026-12-16 百名山选择目录层级修正已部署并公开核对完成

本轮修正已提交并推送至 `main`，功能 commit 为 `4cf2f12`。GitHub Pages workflow `49752131748` 的 build 与 deploy jobs 均成功；workflow build 内的完整 `npm test`、生产 build、Pages artifact 上传及 atlas URL 检查均通过。仅有 GitHub Actions 现有 Node.js 20 弃用提示，没有失败。

公开 URL `https://cw91020251212.github.io/Japan-live-camera/atlas/mountains/?v=20261216` 返回 HTTP 200。公开 HTML 引用的 CSS 实际包含 `.mt-fullscreen{...z-index:700`、`.mt-basemap-host{...z-index:700` 及 `.mt-picker-slot{...z-index:700`；共用 `.atlas-map-scroll-rail` 仍为 `z-index:650`、`touch-action:pan-y`，证明百名山目录按钮已经位于触控轨道之上。公开根路径及 `/heritage/` 也均返回 HTTP 200。

本节记录时公开部署已完成；随后仅会为本变更报告的最终追加内容触发一次新的 Pages workflow，不改变功能代码。
