# 铁馆日志 (IronLog) — iPhone 健身统计与建议 PWA

专为苹果手机设计的个人力量训练助手：
- **训练打卡**：60+ 内置动作与 6 套经典分化模板，支持自定义动作、上次重量参考、一键打勾自动触发组间休息倒计时。
- **统计与部位分析**：正背面人体肌群热力图（点击可查细节）、各部位周有效组数进度（支持切换是否计入协同肌群 0.5 组）、动作排行与估算 1RM / 容量折线图。
- **智能训练建议**：基于运动科学规则离线实时分析——今日优先练什么、推拉与前后链失衡预警、渐进超负荷加重提醒、肌肉恢复倒计时，以及一键复制 AI 教练复盘指令。
- **离线 & 数据安全**：100% 本地存储，地下室健身房没网也能用；支持导出/导入 JSON 备份与导出 CSV 表格。

## 本地运行与在 iPhone 局域网体验

```powershell
cd fitness-app
npm install
npm run dev
```

启动后终端会显示局域网地址（例如 `http://192.168.x.x:5173`）。确保 iPhone 与电脑连接同一个 Wi-Fi，用 iPhone **Safari** 打开该地址，点底部「分享」→「添加到主屏幕」即可像原生 App 一样使用。

## 免费永久部署（出门在健身房也能用）

1. 构建静态产物：`npm run build`（生成 `dist/` 目录）。
2. 将 `fitness-app` 文件夹直接拖到 [Cloudflare Pages](https://pages.cloudflare.com/) 或 [Vercel](https://vercel.com/) / [Netlify Drop](https://app.netlify.com/drop) 免费托管，获得一个 `https://` 专属网址。
3. 在 iPhone **Safari** 打开该 `https://` 网址 → 点击底部「分享」→「添加到主屏幕」。此后即使断网也可离线打开使用。
