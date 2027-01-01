# ClinPharm_PMx_edu · 临床药理与定量药理

[English](README.md) · 中文

首次打开页面默认使用英文。点击顶部的 **中文** 或 **English** 可随时切换，当前页面、答案、模拟参数、未提交的作业和学习进度都会保留。浏览器会单独记住语言偏好，切换语言无需导出或重新导入档案。

**采样 48 小时足以估算终末半衰期吗？** 第一课的报告草稿给出了 19.2 小时的估计值。判断哪些结论有数据支持，复算暴露量，并为下一队列提出采样计划。

[开始第一课 · 约 25 分钟](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act1) ｜ [课程首页](https://slowmorningbear.github.io/ClinPharm_PMx_edu/) ｜ [13 个专题](docs/teaching/curriculum.zh-CN.md) ｜ [项目简介](ABOUT.zh-CN.md) ｜ [文档目录](docs/README.zh-CN.md)

课程面向临床药理和定量药理学习者。13 个专题涵盖 118 个案例、40 套模拟器和 236 项练习，均可在浏览器中打开，无需注册。内容仅供教学，不可用于患者用药、临床试验决策或监管申报。

<details>
<summary>查看课程首页</summary>

![中文课程首页](docs/images/homepage-zh.png)

</details>

## 用一节课走完五幕

| C105 · 非房室分析 | 动手做什么 |
| --- | --- |
| [1　读案例](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act1) | 找到采样截止时间、报告的半衰期和曲线下面积（AUC）的外推比例。 |
| [2　做判断](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act2) | 先选处理方案，锁定后对照每个选项的理由。 |
| [3　跑模拟](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act3) | 调整假设的消除半衰期，观察蓄积如何变化。在练习和模拟器之间切换，分别核对计算结果和模型假设。 |
| [4　查证据](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act4) | 对照申办方与审评方的观点，检查出处能支持哪一部分判断。 |
| [5　写作业](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/case/C105/act5) | 下载含 3 个采样点的数据表。比较全程线性梯形法与上升段线性、下降段对数梯形法，说明估算终末相斜率还需哪些观测。 |

**离开前记得保存作业。** 当前标签页会记住学习位置。切换语言会保留输入内容，刷新或离开页面可能丢失模拟参数和未保存的作业。

- **作业**　用「保存或恢复草稿」保留进度。完成后选择「在本页提交并锁定」，再点击「下载作品 JSON」。页面不会自动把作品发给教师。详见[作业入口与文件说明](docs/teaching/assignments.zh-CN.md)。
- **学习档案**　浏览器将学习档案和语言偏好分开保存在本机。在概览的「六维练习记录」中可导出或导入档案、预览变更或恢复上次导入前的备份。设备间不会自动同步。档案损坏时可先下载原文，再恢复备份或导入有效文件。更高版本档案保持只读。模拟盘统计只覆盖最近 30 局。

## 按目标练习

- **选课**　从[分类案例库](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/catalog)按专题、研发阶段或药物模态筛选，也可按治疗领域分组，支持中英文搜索。每课第三幕有两项练习，合计 236 项均提供分步操作和自评标准，共有 810 个数值核对项。
- **试参数或排错**　在[定量实验室](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/sandbox)调节参数，展开图旁的「公式与适用范围」，查看当前算例、单位和模型局限。[排错工坊](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/sandbox/pmx_clinic)有 12 道排错题，分别练习 NM-TRAN 数据质检和 NONMEM 日志解读。
- **推演研发决策**　用[固定开局](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/campaign?archetype=CD3_TCE&seed=202604)走过 8 个阶段。展开「决策辅助」，查看依据、比较不同选择或动手试算。完成后可保留其他决定，只改一项重算结局。导入 V5 战报也能复盘，不影响已保存的成绩。
- **追溯引文**　在[资料库](https://slowmorningbear.github.io/ClinPharm_PMx_edu/#/vault?tab=audit)按 PMID 或编号检索。资料库收录 56 条 FDA、ICH 和 EMA 指南及项目资料、58 项审评与历史案例、238 条核查记录和 577 条引文记录。同一来源可能被多次引用。[出处与适用范围](docs/teaching/source-review.zh-CN.md)列举了原文能支持的结论和推断边界。

## 如何理解课程材料

案例采用虚构项目或综合改编的教学情景。模拟问答不代表监管机构的意见。请查阅引文原文和相应版本的指南。模型和数据仅供教学，勿输入可识别患者身份的信息或未公开的项目资料。

两种语言共用计算方法、题目和评分规则。译文随课程提供，原文摘录、代码和学习者自己的作品保留原语言。

## 本地运行

使用 Node.js 24。开发服务器默认地址为 [localhost:5173](http://localhost:5173/)。

```bash
git clone https://github.com/SlowMorningBear/ClinPharm_PMx_edu.git
cd ClinPharm_PMx_edu
npm ci
npm run dev
```

如需在本地构建并检查课程，可在 Python 3.12 虚拟环境中运行以下命令。检查包括 Python 与 TypeScript 之间的 93 项数值对照。

```bash
python3 -m pip install --only-binary=:all: -r scripts/requirements-c52.txt
npm run verify:all
```

Python、R、mrgsolve 和 NONMEM 的运行条件见[课件说明](docs/teaching/course-artifacts.zh-CN.md)。开源复算使用合成数据。控制流未经 NONMEM 编译或拟合。

[模拟器使用指南](docs/models/README.zh-CN.md) · [专题作业](docs/teaching/assignments.zh-CN.md) · [MIT 许可证](LICENSE)
