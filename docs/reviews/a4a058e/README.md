# C58 置信区间与 C109 完整随机效应模型

基于 [a4a058e](https://github.com/SlowMorningBear/PMx_edu/commit/a4a058e590d5ff3a73c48afacea63d22cdeac068) 的课程与合成输入，在 2026 年 12 月 30 日完成。两案都把固定参数下的方程一致性、群体参数恢复和区间表现分开检验。所有个体均为模拟生成，未使用学员或患者记录，未在 NONMEM 中执行。

| 想核对的内容 | 方法与记录 |
| --- | --- |
| 上轮 C58 的 90/100 和 88/100 如何解释？ | [估计误差与抽样误差](c58.md) · [600 份配对结果](c58_pairs.csv) · [区间汇总](c58_summary.csv) |
| 换一批样本后区间仍会偏离吗？ | [1,000 组独立拟合](c58_confirmation.csv) · [七项覆盖率](c58_confirmation_summary.csv) |
| 如何在原课件上获得区间？ | [七项估计和区间端点](c58_intervals.csv) · [边际拟合与剖面似然](../../../scripts/nonmem/c58_inference.py) |
| C109 四个随机效应能否同时估计？ | [模型、结果与重跑步骤](c109.md) · [13 项估计](c109_fit.csv) · [统一评分](c109_integration.csv) |
| 如何复核 C109 的原生 R 结果和警告？ | [FOCEI 诊断](R_C109.md) · [R 脚本](../../../scripts/nonmem/check_c109.R) · [R 输出](R_C109_fit_diag.csv) |

## 本地验证

在仓库根目录安装 README 中列出的依赖。`npm run verify:nonmem` 检查 21 份课件，重新拟合 C58 的课堂数据、求解两组剖面区间，再执行 `npm run verify:population`。后者复算[前一轮的检查](../193e243/README.md)，读取 C58 全体重复记录、重算汇总、从每批各抽一组做数值回放，并重新拟合完整的 C109 Python 模型。常规命令不会覆盖审计记录。

两份专题报告给出生成全部重复样本和重新拟合 R 模型的独立命令。使用固定随机数和单线程 BLAS 可减少跨机器差异。[R 工作流](../../../.github/workflows/verify-r.yml)另行运行 R 课件、mrgsolve、C58 的 nlmixr2 估计及 C109 的 rxode2 预测和 FOCEI，再把本次 R 输出送交 Python 评分。

## 适用范围

C58 的区间实验保持访视、用药和 PET 协变量固定。C109 的完整拟合另用 [300 人的合成队列](c109_data.csv)，保留网页下载的短例用于初值检查。两案的模型和研究设计不同，不能把本次结果外推到另一套模型、稀疏采样、真实缺失数据或其他软件的默认算法。
