# 学术主页上线与站长在线编辑指南（GitHub Pages 免费方案）

你的个人学术主页已经内置了 **站长专属可视化工作室（Owner Studio）** 与 **生活随记（Life & Field Notes）** 功能。
无需租用服务器、无需手工改 JSON，只要完成下面 **3 步（约 3 分钟）**，即可把网站免费发布上线，之后**只有你本人**可以在浏览器里随时修改简历、导入论文、更换主题配色或上传照片发日常。

---

## 第 1 步：把项目推送到 GitHub 并开启 GitHub Pages（1 分钟）

1. 登录 [GitHub](https://github.com/new)，新建一个 **Public（公开）** 仓库：
   - 推荐仓库名：`<你的GitHub用户名>.github.io`（上线后网址为 `https://<你的用户名>.github.io/`）；
   - 也可以用任意项目仓库名如 `homepage`（上线后网址为 `https://<你的用户名>.github.io/homepage/`，本仓库构建脚本已自动适配子路径）。
2. 在项目目录打开终端，执行：
   ```bash
   git add .
   git commit -m "Initial academic homepage with life journal and owner studio"
   git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
   git push -u origin main
   ```
3. 打开该 GitHub 仓库的 **Settings → Pages → Build and deployment**：
   - 将 **Source** 切换为 **GitHub Actions**。
   - 等待约 1 分钟，Actions 自动完成构建并显示你的正式网址！

---

## 第 2 步：30 秒创建「仅限当前仓库」的站长令牌（Fine-Grained Token）

为了让网站上线后**只有你本人能改内容，其他任何访客都无法修改**，请创建一个最小权限的 GitHub 令牌：

1. 打开 [GitHub Fine-Grained Personal Access Token 创建页](https://github.com/settings/personal-access-tokens/new)。
2. 填写 **Token name**（例如 `Homepage Owner Studio`），选择合适的有效期。
3. 在 **Repository access** 中选择 **Only select repositories**，仅勾选你的学术主页仓库（安全隔离，不会触碰你的其他任何代码库）。
4. 展开 **Repository permissions**，只配置两项：
   - **Contents** → 选择 **Read and write**（允许提交配置与照片更新）
   - **Actions** → 选择 **Read-only**（可选，用于实时显示上线构建进度）
5. 点击底部 **Generate token**，复制生成的 `github_pat_...` 字符串妥善保存。

---

## 第 3 步：随时随地在线编辑主页 & 发日常

打开你已经上线的个人主页，用以下任意一种方式呼出右侧的 **站长内容工作室**：

- 在网址末尾加上 `?studio=1`（例如 `https://<你的用户名>.github.io/?studio=1`）
- 按快捷键 `⌘ + Shift + E`（macOS）或 `Ctrl + Shift + E`（Windows）
- 点击页面最底部右下角的 **🔒 编辑主页** 按钮
- 在「生活 / Life」页面点击右上角的 **＋ 发日常** 按钮

### 首次在线验证（仅需一次）
1. 在工作室顶部切到 **配色与发布** 标签。
2. 确认仓库名（系统会自动识别 `*.github.io` 仓库）并粘贴你的 `github_pat_...` 令牌。
3. 点击 **验证站长权限**（系统会向 GitHub API 校验你的账号是否拥有该仓库 `push` 写入权限；若在自己常用电脑，可勾选「在此个人设备记住 Token」）。

### 日常使用流程
- **改个人信息 / 简介 / 简历 / 论文**：切到对应标签直接填写，左侧网页 **0 毫秒实时预览**；支持直接粘贴 Google Scholar 导出的 BibTeX 批量导入论文，也支持直接上传新头像或 PDF 简历。
- **分享日常生活**：切到 **日常** 标签 → 点击 **发布新日常** → 拖入或选择 0–4 张照片（浏览器自动压缩至 1600px 以内的高清大图，加载飞快）→ 写几句文字（只写中文也能同时兼容中英文视图）。
- **保存上线**：点击底部 **保存并发布到 GitHub**，所有修改与上传照片会打包成**单次原子 Commit** 提交到仓库，GitHub Actions 自动重新构建，约 45 秒全网生效。

---

## 本地电脑直接编辑（零 Token）

如果你在自己电脑运行本地预览：
```bash
npm run dev
```
打开 `http://127.0.0.1:5173/?studio=1`，工作室会自动识别本地安全写盘接口，点击 **保存到本地项目** 即可直接写入 `config/` 和 `src/assets/`（该接口仅监听 `127.0.0.1` 本机回环地址，且不会打入线上生产包）。
