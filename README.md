# PMx_edu · 临床药理与定量药理

**只采样 48 小时，报告里的半衰期可信吗？** 在第一课里，你会拿到一份虚构的药代动力学报告，判断哪些结论有数据支持，再用模拟和独立复算检验自己的判断。

[开始第一课 · 约 25 分钟](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act1) ｜ [课程首页](https://slowmorningbear.github.io/PMx_edu/) ｜ [13 个专题](docs/teaching/curriculum.md) ｜ [项目简介](ABOUT.md) ｜ [文档目录](docs/README.md)

课程面向临床药理和定量药理学习者。118 个案例、40 套模拟器和 236 项练习均可在浏览器中打开，无需注册。内容仅供教学，不可用于患者用药、临床试验决策或监管申报。

<details>
<summary>查看课程首页</summary>

![课程首页展示第一课、浓度曲线、学习记录、独立作业与专题入口](docs/engineering/visual/homepage.png)

</details>

## 用一节课走完五幕

| C105 · 非房室分析 | 动手做什么 |
| --- | --- |
| [1　读案例](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act1) | 找到采样截止时间、报告的半衰期和曲线下面积（AUC）的外推比例。 |
| [2　做判断](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act2) | 先选处理方案，锁定后对照每个选项的理由。 |
| [3　跑模拟](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act3) | 调整消除半衰期，观察蓄积如何变化。用「查看 2 组练习」和「回到模拟器」往返核对读数。 |
| [4　查证据](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act4) | 对照申办方与审评方的观点，检查出处能支持哪一部分判断。 |
| [5　写作业](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act5) | 下载三点数据表，用两种梯形法复算面积，解释为何还不能可靠外推。 |

**离开前记得保存作业。** 当前标签页可记住学习位置，学习档案保存在本机浏览器。模拟参数和作业回答不会自动保存。续写用「保存或恢复草稿」，交卷用「在本页提交并锁定」和「下载作品 JSON」。页面不会自动把作品发给教师。详见[作业入口与文件说明](docs/teaching/assignments.md)。

档案损坏时可在概览先下载原文，再确认恢复有效备份或导入有效文件。更高版本档案保持只读。模拟盘统计只覆盖最近 30 局。

## 按目标练习

- **选课**　从[分类案例库](https://slowmorningbear.github.io/PMx_edu/#/catalog)按专题、阶段或模态筛选。每课第三幕有两项练习，合计 236 项均提供分步操作和自评标准，共有 810 个数值核对项。
- **试参数或排错**　在[定量实验室](https://slowmorningbear.github.io/PMx_edu/#/sandbox)比较模型结果。[排错工坊](https://slowmorningbear.github.io/PMx_edu/#/sandbox/pmx_clinic)有 12 道排错题，分别练习 NM-TRAN 数据质检和 NONMEM 日志解读。
- **推演研发决策**　用[固定开局](https://slowmorningbear.github.io/PMx_edu/#/campaign?archetype=CD3_TCE&seed=202604)走过 8 个阶段，比较不同决策的后果。此链接只指定项目原型和随机种子。
- **追溯引文**　在[资料库](https://slowmorningbear.github.io/PMx_edu/#/vault?tab=audit)按 PMID 或编号检索 577 条引文记录。同一来源可能被多次引用，可按[逐案主张与证据边界](docs/reviews/193e243/README.md)核对出处、数值与适用范围。

<details>
<summary>English overview · 13 Curated Tracks</summary>

PMx_edu is a Chinese-language clinical pharmacology and pharmacometrics course. [Start with a sampling problem](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act1), test your assumptions in a simulator and explain the limits of your conclusions. The library includes 56 FDA/ICH/EMA guidances, 58 regulatory and historical cases, and 250 review ledger entries. Scenarios and simulated reviews are for education only.

</details>

## 本地运行与验证

使用 Node.js 24，在终端运行以下命令。开发服务器默认使用 [localhost:5173](http://localhost:5173/)。

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
npm ci
npm run dev
```

完整验证另需 Python 3.12 和 Chrome 或 Chromium。在已激活的 Python 虚拟环境中执行，可用 `CHROME_PATH` 指定浏览器。

```bash
python3 -m pip install --only-binary=:all: -r scripts/requirements-c52.txt playwright==1.62.0
npm run verify:all
npm run test:e2e
```

`verify:all` 校验资料库，执行 93 项数值对照（Python 与 TypeScript）、21 份 NONMEM 教学片段的开源复算、单元测试、类型检查和生产构建。`test:e2e` 在浏览器中检查构建产物。更多命令见[视觉与交互复测](docs/engineering/visual-review.md)。课件的运行环境和验证范围见[课件说明](docs/teaching/course-artifacts.md)。

21 份 NONMEM 课件均配有合成 CSV。20 份供初值检查，[C58](https://slowmorningbear.github.io/PMx_edu/#/case/C58/act3) 可练习群体估计。`npm run verify:nonmem` 复算方程与 C58 参数。详见[数据导出、nlme 偏差诊断与 FOCE、SAEM 对照](docs/reviews/2db1de5/README.md)。未使用 NONMEM 编译或拟合。

[逐案复核与复算](docs/reviews/a4489df/README.md)列出 118 个案例的科学依据、教学代码和 40 套模拟器的适用边界。`npm run verify:population` 复核 [C58 的区间覆盖率](docs/reviews/a4a058e/c58.md)，并在 300 人合成队列上重拟合 [C109 的四个随机效应和 9 个固定参数](docs/reviews/a4a058e/c109.md)。[C109 专项复核](docs/reviews/4204924/README.md)用重复模拟分析方差偏低和效应变号，并对照 R 的 FOCEI、SAEM 与 Python 边际似然。具备 R 依赖后可用 `npm run verify:r` 检查 R 与 mrgsolve 课件。

[课件复算、边界与题版修订](docs/reviews/6ded3f9/README.md) · [浏览器 Python 回归](.github/workflows/verify-python.yml) · [PR 检查](https://github.com/SlowMorningBear/PMx_edu/actions/workflows/verify-pr.yml) · [R 数值复核](https://github.com/SlowMorningBear/PMx_edu/actions/workflows/verify-r.yml) · [Pages 发布](https://github.com/SlowMorningBear/PMx_edu/actions/workflows/deploy.yml) · [MIT 许可证](LICENSE)
