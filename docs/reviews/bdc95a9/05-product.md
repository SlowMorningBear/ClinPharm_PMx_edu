# 05　使用体验、工程与发布检查

[总览](README.md) · [复核步骤](07-reproduction.md) · [任务排期](06-roadmap.md)

## 基线与可保留的设计

项目用 React 18、TypeScript、Vite、Zod、Recharts 和 KaTeX，在 GitHub Pages 上静态发布。知识库经校验后分块，页面、模拟器及资料库有按需加载入口。计算函数独立于 React，已有跨语言对照和可重复的模拟种子。这些都值得保留。短期继续静态部署和本地学习档案即可。同步服务、账号和集中式教学管理需要单独的需求与隐私评估。

在提交 `bdc95a9` 的干净副本中，`npm ci` 后运行 `npm run verify:all`，库编译、85 项数学脚本检查、59 项 Vitest、TypeScript 和 Vite 构建均通过。59 项由 PK/PD 41、模拟盘 13、工坊 3、路由与学习档案 2 构成。GitHub 对该提交的 push 工作流状态为成功。

本地直接运行 `npm run test:e2e` 首次因浏览器未建立调试连接超时。改用可写的临时用户目录后，路由、标签存在、主题切换等断言通过，**最终零错误条件失败**。独立 Chromium 记录到 `fonts.googleapis.com` 返回 `ERR_CERT_AUTHORITY_INVALID`。保留证书校验，隔离外部网络后另跑等价导航、实际切换至 LST-01 和刷新保留深色主题，均通过，未捕获页面 JS 异常。这是独立复测，不能把原始 E2E 记作本地全绿，也不能据此认定线上故障。

## U1　档案导入和学习记录可靠性 · P1

- [导入逻辑](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/utils/learningProfile.ts#L409-L430) 只对部分外层字段检查。用新临时档案导入 `{"completedCaseIds":["C01"],"caseDecisions":{"C01":null}}`，浏览器报 `Cannot read properties of null (reading 'main')`，当前界面无法继续使用。测试时旧本地记录仍在，没有证据表明本次造成永久丢失。
- [导入面板](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/CompetencyRadarPanel.tsx#L77-L94) 直接将通过浅层检查的档案传入状态，[App](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/App.tsx#L102-L106) 自动保存。无预览、合并冲突说明或可撤销副本。[读写](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/utils/learningProfile.ts#L77-L118) 忽略存储异常，用户可能误以为已保存。
- [战绩去重](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/utils/learningProfile.ts#L195-L211) 根据原型、种子、得分过滤整段历史，未区分难度与独立重玩。写入保留 25 条，读取/导入截到 30 条。应统一上限，用局 ID 区分重复事件和不同对局。

建议读入、导入和战报复用版本化校验。验证嵌套字段、已知案例/题目/选项、日期、数值范围及重复项。先解析到临时对象，向学员显示增删和冲突，备份后原子替换或合并。旧版本明确迁移，较新未知版本不写盘。写入失败提供下载备份和重试。测试两标签并发、旧档案、部分损坏、重复导入、空间不足和浏览器限制本地存储。

## U2　分享链接与界面可能指向不同内容 · P1

| 重现路径 | 实测 | 代码与修复 |
|---|---|---|
| 访问 `#/case/C999/act1` | 地址保留 C999，页面显示 C01 | [加载器](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/data/libraryLoader.ts#L28-L40) 静默回退。校验真实 ID，明确提示并提供案例库入口 |
| 先打开 `#/case/C105/act3` 再在同页改为 `#/case/C106` | C106 仍在第三幕，冷启动默认第一幕 | [App](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/App.tsx#L115-L137) 仅在 act 存在时赋值。由完整路由派生状态 |
| 访问 `#/vault?tab=precedents` | 实际为指南页 | [路由](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/utils/hashRouter.ts#L65-L70) 已解析，组件[固定初始化](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/KnowledgeVaultView.tsx#L23-L30)。传入并同步子页，加入 audit |
| 更换模拟种子后后退 | 地址恢复旧种子，画面保持新种子 | [模拟盘复现](03-campaign.md)。同一配置要能冷启动、前进、后退、刷新重建 |
| 浏览目录后调整筛选和搜索 | [组件](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CaseCatalogView.tsx#L50-L81) 保存在局部状态 | 静态检查。按需同步专题、阶段、模态、未完成和查询条件，返回目录恢复列表位置 |

统一 `parse → validate → normalize → render`，使用同一个来源生成可分享 URL。对未知模拟器、无效原型和种子零做专门测试。避免把个人档案、作答或私密文本放入分享 URL。

## U3　手机与键盘访问 · P1

使用 390 × 844 的 Chromium 视口，隔离外部字体，逐一打开 40 个沙盒模拟器。40 个标题和内容均出现，未发现全页横溢或未捕获页面异常。167 个默认可见滑块中 **126 个缺少程序可访问名称**，影响 31 个路由。该统计与案例预设的 499 个滑块属于不同样本。明细见 [引擎表](data/engines.csv)。

- [共用滑块](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/simulators/TceMabelSudSimulator.tsx#L353-L377) 的相邻文字尚未关联输入。统一使用可见 label、唯一 ID 和适合朗读的值及单位，关键图表配摘要和可读数据表。检查键盘步长、焦点和高对比主题。
- [沙盒模式](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/SandboxLabView.tsx#L143-L174) 与 [工坊模式](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/PmxClinicWorkbench.tsx#L140-L168) 两组 tab 可用 Tab 与 Enter 操作，右箭头不移动，全部 tabIndex 为 0，缺少关联面板。按 [WAI-ARIA Tabs 模式](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) 补方向键、焦点、选择和面板关联。
- QC-01 的页面滚动宽度为 **532 px**，LST-01 为 **600 px**。给[工坊网格](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/PmxClinicWorkbench.tsx#L178-L211) 和[日志网格](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/PmxClinicWorkbench.tsx#L465-L508) 的子项在浏览器临时加 `min-width: 0`，两页均恢复 390 px，表格改为局部滚动。建议在 320、390、768、1440 px 回归，要求文档宽度不超视口，宽表和代码可单独滚动。

## U4　首屏与分块失败 · P1 / P2

本地构建 `dist` 约 9.4 MiB，静态总量不等于首屏传输量。首页初始请求包括 206.81 kB 入口 JS、602.54 kB 图表包和 48.77 kB CSS。图表包构建估算 gzip 166.59 kB。首页[雷达](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/components/CompetencyRadarPanel.tsx#L1-L11) 同步引入图表库。[手工拆包](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/vite.config.ts#L14-L23) 还产出 1 字节空 React 分块。建议先测冷缓存的加载速度和交互延迟，尝试按可见性延迟完整雷达，保持摘要优先，按实测决定分块方案。

[案例页](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/pages/CaseStudioView.tsx#L84-L100) 切案就加载指南和先例，即使只看第三幕，本次也观察到两个资源请求。两包合计约 387.65 kB，构建估算 gzip 146.57 kB。可在第四幕临近时预取，并按需拆出短摘要。不要把首次载入成本重复算到每个案例。

**失败注入。** 在测试浏览器中仅阻断 C113 的动态模块。发生 `Failed to fetch dynamically imported module`，页面保留加载提示，未给重试入口。加载 Promise 缺失败分支，[根组件](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/web/src/main.tsx#L6-L10) 与页面 Suspense 也未提供相应错误恢复。建议区分离线、旧版本资源失效和不存在的 ID，提供本模块重试、保留学习记录后的刷新和回目录。发布后模拟上一版本的页面继续使用。

## U5　持续集成、依赖与可维护性 · P1 / P2

1. [发布工作流](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/.github/workflows/deploy.yml#L1-L50) 只在 main 推送或手工触发。建议为 PR 设置独立只读校验，保留受信任分支发布。测试依赖生成的 `libraryMeta.ts`，应明确从干净检出到测试的顺序。当前构建链两次编译知识库，可将生成与验证分开并校验输入一致。
2. [浏览器脚本](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/scripts/e2e_smoke.mjs#L152-L194) 使用固定 1100 ms 等待和文字匹配。检查标签数量没有真正切换日志，切主题也没有刷新验证。当前监听异常和日志，未覆盖全部 `console.error` 调用。改为等待具体状态并捕捉失败请求的 URL、异常与截图。将应用自身错误和外部字体可用性分别报告。浏览器采用隔离可写临时配置目录。
3. README 标注本地 Node ≥18，E2E 使用全局 `WebSocket`，CI 采用 Node 24。应区分开发、构建及 E2E 的运行要求，锁定一套验证过的工具版本。[入口说明](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/index.html#L7-L10) 仍写 68 课、36 引擎，[README](https://github.com/SlowMorningBear/PMx_edu/blob/bdc95a9f7b3589b56fb9e777d9b8d57f89645394/README.md#L105-L110) 仍写 58 个单测，台账有历史数字。建议从构建清单生成当前事实，历史记录保留原版。
4. 本次 `npm audit --json` 返回 **8 个包条目**，3 critical、1 high、3 moderate、1 low。`--omit=dev` 为 2 个，Zod 3.25.76 高、KaTeX 0.16.47 低。另三个 critical 条目是 Vitest、tinypool 与测试依赖中的 Vite。**安装树告警不等于公开站点可利用问题**。Zod 主要用于构建，需分别审查生产包和开发工具。按 [Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)、[KaTeX](https://github.com/advisories/GHSA-238p-pmpm-9mq7) 等公告核实适用性，分批升级并回归解析、渲染与测试。保留锁文件差异记录，避免批量强制升级。
5. 当前 `campaignEngine.ts` 3447 行，模拟盘视图 1973 行，案例页 1136 行。优先按「数据生成、诊断、阶段判定、计分、战报迁移」拆出纯函数，先记录种子回归结果。对已确认错误设置新的期望值，其余结果做差异说明。同步减少多处模拟器注册、重复滑块和独立维护的计数。
