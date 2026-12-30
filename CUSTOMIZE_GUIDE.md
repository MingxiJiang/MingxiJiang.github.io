# 3 分钟替换为你的真实学术主页（定制指南）

当前站点已预填你的 Google Scholar 链接（`https://scholar.google.com/citations?user=ZAEcA6cAAAAJ&hl=zh-CN`），其余个人信息与论文为清晰的模板示例数据，方便你完整体验所有交互功能（交互式论文预览、内置 PDF 批注阅读器、每日论文推荐、深浅主题与中英双语切换）。

---

## 方式一：最省事（一句话交给 AI 自动替换）

1. 把以下任意材料放到当前文件夹（或直接粘贴到对话中）：
   - 你的 **个人简历 PDF**（例如 `cv.pdf`）
   - 从 Google Scholar 导出的 **BibTeX 文本或 `.bib` 文件**（在 Google Scholar 勾选全选 → 导出 → BibTeX）
   - 你的 **个人照片**（例如 `avatar.jpg`）
2. 直接对我说：
   > **「请使用 academic-homepage-master 把我的简历和 BibTeX 更新到学术主页，并同步中英文内容。」**
3. 我会自动更新所有 `config/*.json` 与 `config/i18n-zh.json`，运行 `npm run validate:config && npm run lint && npm test && npm run build`，并在浏览器实机核验无误。

---

## 方式二：手动 3 分钟替换并上线 GitHub Pages

1. **一键导入 Google Scholar BibTeX 论文**：
   ```bash
   npm run import:bibtex -- scholar.bib --author "你的英文姓名"
   ```
   （脚本会自动加粗你的姓名、推断会议/期刊类型、生成标准引用文本并写入 `config/publications.json`。）
2. **替换个人资料与头像/简历**：
   - 将真实照片放入 `src/assets/avatar.jpg`，真实简历 PDF 放入 `src/assets/cv.pdf`；
   - 修改 `config/site.json`、`config/hero.json`、`config/about.json`、`config/news.json`、`config/experience.json`、`config/education.json`、`config/awards.json`、`config/projects.json`；
   - 如需同步中文版内容，编辑 `config/i18n-zh.json`。
3. **可选：为代表作配置交互式论文速览弹窗**：
   - 参考 `config/publication-previews.json`（支持 `comparison` / `budget` / `narrative` / `basic` 四种模板），将对应论文的 `id` 与真实实验图/数值填入即可；未配置的论文会自动使用简洁的 `basic` 摘要+PDF 预览模式。
4. **本地验证**：
   ```bash
   npm run validate:config && npm run lint && npm test && npm run build
   ```
5. **一键发布到 GitHub Pages**：
   - 将仓库推送至 GitHub（如 `<username>.github.io`）；
   - 在仓库 `Settings → Pages → Build and deployment` 选择 **GitHub Actions**，内置的 `.github/workflows/deploy-pages.yml` 会自动执行校验、测试、构建并部署。
