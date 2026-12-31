# PMx_edu · 临床药理与定量药理

[English](README.md) · 中文

首次打开页面默认使用英文。点击顶部的 **中文** 或 **English** 可随时切换，当前页面、答案、练习输入和学习进度会保留。浏览器会单独记住语言偏好，切换语言无需导出或重新导入档案。

**只采样 48 小时，报告里的半衰期可信吗？** 在第一课里，你会拿到一份虚构的药代动力学报告，判断哪些结论有数据支持，再用模拟和独立复算检验自己的判断。

[开始第一课 · 约 25 分钟](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act1) ｜ [课程首页](https://slowmorningbear.github.io/PMx_edu/) ｜ [13 个专题](docs/teaching/curriculum.zh-CN.md) ｜ [项目简介](ABOUT.zh-CN.md) ｜ [文档目录](docs/README.zh-CN.md)

课程面向临床药理和定量药理学习者。13 个专题涵盖 118 个案例、40 套模拟器和 236 项练习，均可在浏览器中打开，无需注册。内容仅供教学，不可用于患者用药、临床试验决策或监管申报。

<details>
<summary>查看课程首页</summary>

![中文课程首页](docs/images/homepage-zh.png)

</details>

## 用一节课走完五幕

| C105 · 非房室分析 | 动手做什么 |
| --- | --- |
| [1　读案例](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act1) | 找到采样截止时间、报告的半衰期和曲线下面积（AUC）的外推比例。 |
| [2　做判断](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act2) | 先选处理方案，锁定后对照每个选项的理由。 |
| [3　跑模拟](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act3) | 调整消除半衰期，观察蓄积如何变化。用「查看 2 组练习」和「回到模拟器」往返核对读数。 |
| [4　查证据](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act4) | 对照申办方与审评方的观点，检查出处能支持哪一部分判断。 |
| [5　写作业](https://slowmorningbear.github.io/PMx_edu/#/case/C105/act5) | 下载三点数据表，用两种梯形法复算面积，解释为何还不能可靠外推。 |

**离开前记得保存作业。** 当前标签页可记住学习位置，学习档案保存在本机浏览器。模拟参数和作业回答不会自动保存。续写用「保存或恢复草稿」，交卷用「在本页提交并锁定」和「下载作品 JSON」。页面不会自动把作品发给教师。详见[作业入口与文件说明](docs/teaching/assignments.zh-CN.md)。

档案损坏时可在概览先下载原文，再确认恢复有效备份或导入有效文件。更高版本档案保持只读。模拟盘统计只覆盖最近 30 局。

## 按目标练习

- **选课**　从[分类案例库](https://slowmorningbear.github.io/PMx_edu/#/catalog)按专题、阶段或模态筛选。每课第三幕有两项练习，合计 236 项均提供分步操作和自评标准，共有 810 个数值核对项。
- **试参数或排错**　在[定量实验室](https://slowmorningbear.github.io/PMx_edu/#/sandbox)比较模型结果。[排错工坊](https://slowmorningbear.github.io/PMx_edu/#/sandbox/pmx_clinic)有 12 道排错题，分别练习 NM-TRAN 数据质检和 NONMEM 日志解读。
- **推演研发决策**　用[固定开局](https://slowmorningbear.github.io/PMx_edu/#/campaign?archetype=CD3_TCE&seed=202604)走过 8 个阶段，比较不同决策的后果。此链接只指定项目原型和随机种子。
- **追溯引文**　在[资料库](https://slowmorningbear.github.io/PMx_edu/#/vault?tab=audit)按 PMID 或编号检索。资料库收录 56 条 FDA、ICH 和 EMA 指南及项目资料、58 项审评与历史案例、238 条核查记录和 577 条引文记录。同一来源可能被多次引用。[出处与适用范围](docs/teaching/source-review.zh-CN.md)列举了原文能支持的结论和推断边界。

## 如何理解课程材料

案例采用虚构项目或综合改编的教学情景。模拟问答不代表监管机构的意见。请查阅引文原文和相应版本的指南。模型和数据仅供教学，勿输入可识别患者身份的信息或未公开的项目资料。

两种语言共用计算方法、题目和评分规则。译文随课程提供，原文摘录、代码和学习者自己的作品保留原语言。

## 本地运行

使用 Node.js 24。开发服务器默认地址为 [localhost:5173](http://localhost:5173/)。

```bash
git clone https://github.com/SlowMorningBear/PMx_edu.git
cd PMx_edu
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
