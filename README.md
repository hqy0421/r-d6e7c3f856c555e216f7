# AccessibleFocusCost

AccessibleFocusCost 是一套供科学编辑审读合成河口调查校样的本地工作台。四组样张各 36 条，可审改计量值、原文并看、标记疑点和撰写校注。项目全程使用本机依赖、浏览器、回环服务和本仓样张。

## Windows 本机运行

需要 Node.js 22.12 或更新版本。浏览器测试使用本机安装的 Chrome、Chromium 或 Chromium 版 Edge。测试会优先读取 `CHROMIUM_PATH`，其次在常用的安装位置查找。使用自定义位置时，可以在 PowerShell 运行 `$env:CHROMIUM_PATH = 'C:\Path\to\chrome.exe'`。

```powershell
npm ci
npm run dev
```

在浏览器访问 Vite 打印的回环地址，默认 `http://127.0.0.1:5173`。如需使用构建产物，可运行 `npm run build` 后运行 `npm run preview`，默认地址为 `http://127.0.0.1:4173`。

## 本机验证

```powershell
npm run build
npm test
npm run test:browser
```

浏览器测试启动仅监听本机的随机端口，使用 `dist/`。它以独立的 Chromium 会话实走编辑、切组、辅助树查询、实验采集、交接下载及复开，结束后自动关闭浏览器和服务。

## 审读与交接

- 从左侧切换采样组和校核字段，可输入条目编号或序号直达，或从右侧疑点队列回查。
- 顶部可以选校样版式，展开键盘说明和浏览器实验台。实验台有真实切组帧、控件几何、焦点试走与资源计量。切组时序以浏览器动画帧回调为观测边界，数值会随机器与浏览器窗口状态变动。
- 工作值与版式在当前站点的本地会话中保留。使用「交接预览」检查页次并下载 JSON 校样包。接手者可在同版样张的「打开交接包」入口复开。已下载文件留在用户指定位置。
