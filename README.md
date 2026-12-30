# 深渊酒馆 · 雨夜招募录

邓家荣　2024034743045　单人课程设计　v2.1.0

[在线游戏](https://patch.gg/play/qiezhihe/abyss-course)　[设计报告 PDF](docs/report.pdf)　[设计报告 Word](docs/report.docx)　[两分钟演示](docs/demo.mp4)

以原 PyCharm 项目《深渊酒馆》为基础，保留酒馆首页、领队、摇奖、悬赏、布阵、装备、四次转职和自动战斗。新增 TypeScript 前后端与 React + Vue 3 组件。远征档案展示实际游戏战斗，战术演练提供可重复实验。两套记录互相独立。

## 本机运行

需要 Node.js 24.14 或兼容的 24.x。Windows PowerShell 可使用 npm.cmd。

```sh
git clone https://github.com/qiezhihe/abyss-course.git
cd abyss-course
npm ci
```

在 PyCharm 打开本目录，运行 main.py 即可启动前后端并打开浏览器。按 Ctrl+C 正常停止。也可以分别在两个终端执行 npm run api 和 npm run dev。开发代理将 /api 请求转至 127.0.0.1:8787。

默认使用 SQLite，在本机生成 expedition.sqlite。使用本机 MySQL 时，在项目根目录新建不纳入 Git 的 .env，按以下模板填写自己的参数。只在本机使用，请勿将文件提交或分享。

```ini
DB_DRIVER=mysql
MYSQL_USER=your_local_user
MYSQL_PASSWORD=your_local_password
```

服务使用本机默认端口，初始化独立数据库 abyss_course_2026。账号需要相应的建库、建表和写入权限。原版记录在 expeditions，演练记录在 battles。在线版通过 Patch 房间通信，浏览器保留历史，不连接个人电脑。

## 课堂验收

1. 新游戏 → 跳过序章 → 选择领队 → 赠抽 → 接悬赏 → 敲钟。战斗后刷新回到酒馆，打开远征档案，核对人物、胜负和各英雄统计。
2. 战术演练中选择长夜提灯人。将夜潮弓手设为领队，观察 Vue 面板减伤从 30 变为 24。
3. 把弓手切到万羽箭侯，移除烛海祭司，加入雷庭贤者。出战后第五回合失利。
4. 黑棘侯爵恢复领队，用晨曦圣牧分支的烛海祭司替换法师，弓手保持万羽箭侯。第八回合胜利，余血 60。战报簿可以回放或套用阵容。

## 工程与验证

- engine/ 为从原项目 c87897e 迁移的 TypeScript 游戏引擎，public/ 保存游戏资源。使用 npm run engine 可独立编译，启动及测试时会自动生成 public/engine.js。主战斗在客户端运行，结算派发 expedition-result 事件。保留作者游戏音效与战斗曲目，课程版未打包原菜单第三方音乐。
- frontend/main.tsx 隔离原版样式。frontend/Archive.tsx 使用 React 管理远征档案并挂载 Vue 图表，frontend/Analysis.tsx 用 shallowRef 同步队伍。frontend/records.ts 保留最近 30 场远征，frontend/storage.ts 通过 IndexedDB 保留最近 20 场演练。
- shared/ 定义数据和算法。backend/http.ts 提供本地 API，backend/room.ts 提供 Patch 房间服务。仅演练由后端计算整场胜负，主游戏接收战报并校验汇总。网络失败时降级到本机处理。
- npm test 运行 Vitest。8 个自定义 UI 组件均有直接用例，另有 5 项规则和存储测试。组件测试率按有直接测试的组件数除以组件总数计算，和行覆盖率不同。
- npm run build 执行类型检查、Vite 打包与服务端编译。引擎按 engine/tsconfig.json 声明的依赖顺序编译，前后端业务模块开启 strict。Patch 发布前执行 pch validate、pch check 和沙箱实际出战。
- 课程演示记录 2.0.0 的游戏流程，2.1.0 迁移引擎语言后复测了同样的流程。演示为实机截图与战斗片段的中文字幕剪辑，无配音。报告中说明了开发工具及辅助方式。
