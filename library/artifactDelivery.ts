import { courseArtifacts, type CourseArtifact } from './courseArtifacts';
import { englishCourseArtifact } from './courseArtifactsEnglish';
import type { CaseModule } from './schema/schemas';

export type Snippet = CaseModule['act3Quantitative']['codeSnippets'][number];
export type DownloadFile = { filename: string; body: string };

export const nonmemFields: Record<string, string> = {
  ID: '个体编号', TIME: '模型时间', DV: '观测量或事件值', EVID: '记录类型', MDV: '观测缺失标志',
  AMT: '输入量', RATE: '输入速率', CMT: '房室编号', DVID: '观测类型', WT: '体重', ALB: '白蛋白',
  DDIFLG: '相互作用标志', MODRI: '肾功能分组标志', LD_ADEQ: '预处理分组',
  TUMOR_BURDEN: '基线负荷', MED_TB: '负荷参考值', ADA_HIGH: '高滴度指示', ADA_LOW: '低滴度指示',
  FORM: '剂型分组', FOOD: '进食分组', ICU: '监护分组', CRCL: '肌酐清除率', BMI: '体质指数',
  SEX: '性别编码', N2IN: '针长分组', TRT: '研究分组', FLAG: '事件指示', IGG_TYPE: 'IgG 类型',
  CRP0: '基线 CRP', MAYO3: 'Mayo 分组', ADA: '抗药抗体标记', LDH: '乳酸脱氢酶', BLQ: '低于定量限标志',
  TSW: '切换时间', PETCL: 'PET 清除比例', AGE: '年龄', EGFR: '估算肾小球滤过率',
  BASEM: '基线 M 蛋白', PMA: '月经后年龄（周）', PNA: '出生后年龄', GA: '胎龄', SCR: '血清肌酐',
};

export const englishNonmemFields: Record<string, string> = {
  ID: 'Subject ID', TIME: 'Model time', DV: 'Observation or event value', EVID: 'Record type',
  MDV: 'Missing observation flag', AMT: 'Input amount', RATE: 'Input rate', CMT: 'Compartment number',
  DVID: 'Observation type', WT: 'Body weight', ALB: 'Albumin', DDIFLG: 'Drug interaction flag',
  MODRI: 'Renal function group flag', LD_ADEQ: 'Conditioning group', TUMOR_BURDEN: 'Baseline tumor burden',
  MED_TB: 'Reference tumor burden', ADA_HIGH: 'High titer indicator', ADA_LOW: 'Low titer indicator',
  FORM: 'Formulation group', FOOD: 'Food status group', ICU: 'Intensive care group',
  CRCL: 'Creatinine clearance', BMI: 'Body mass index', SEX: 'Sex code', N2IN: 'Needle length group',
  TRT: 'Treatment group', FLAG: 'Event indicator', IGG_TYPE: 'IgG type', CRP0: 'Baseline CRP',
  MAYO3: 'Mayo group', ADA: 'Anti-drug antibody flag', LDH: 'Lactate dehydrogenase',
  BLQ: 'Below quantification limit flag', TSW: 'Switch time', PETCL: 'PET clearance fraction',
  AGE: 'Age', EGFR: 'Estimated glomerular filtration rate', BASEM: 'Baseline M protein',
  PMA: 'Postmenstrual age (weeks)', PNA: 'Postnatal age', GA: 'Gestational age', SCR: 'Serum creatinine',
};

type Locale = 'en' | 'zh';
function textFor(locale: Locale) {
  return (zh: string, en: string) => locale === 'en' ? en : zh;
}

export function verificationScope(artifact: CourseArtifact, locale: Locale = 'zh'): string {
  const t = textFor(locale);
  switch (artifact.language) {
    case 'NONMEM':
      if (artifact.csv === 'C58_synthetic.csv') {
        return t('已用合成数据核对 SAEM 精修前后的区间覆盖率，未在 NONMEM 中编译或拟合。', 'Interval coverage was checked with synthetic data before and after SAEM refinement. The control stream has not been compiled or fitted in NONMEM.');
      }
      if (artifact.csv === 'C109_synthetic.csv') {
        return t('另用 300 人合成数据对照四个随机效应的 FOCEI 和 SAEM 拟合，未在 NONMEM 中编译或拟合。', 'FOCEI and SAEM fits with four random effects were compared separately using 300 synthetic participants. The control stream has not been compiled or fitted in NONMEM.');
      }
      return t('已用 Python 和合成数据复算方程，未在 NONMEM 中编译或拟合。', 'The equations were checked in Python with synthetic data. The control stream has not been compiled or fitted in NONMEM.');
    case 'mrgsolve (R)':
      return artifact.gap === 'bare-model'
        ? t('已用 mrgsolve 1.5.2 编译并检查单位脉冲响应。', 'Compiled in mrgsolve 1.5.2 and checked using a unit impulse.')
        : t('已用 mrgsolve 1.5.2 运行脚本并检查输出。', 'The script ran in mrgsolve 1.5.2 and its output was checked.');
    case 'R (nlme/lme4)':
      return t('已在 R 4.5.0 中试跑并检查输出。版本差异见课件文档。', 'Tested in R 4.5.0 with output checks. See the course materials for version differences.');
    case 'Python':
      return t('已用缓存依赖在 Chromium 中试跑并检查输出。模型假设仍需核对。', 'Tested in Chromium with cached dependencies and output checks. Model assumptions still require review.')
        + (artifact.gap === 'missing-df' ? t('本例已在 CPython 3.12.14 中独立复跑。', ' This example was also run independently in CPython 3.12.14.') : '');
  }
}

// Embed the original model so the unit-pulse example needs only one download.
function modelExample(stem: string, code: string, expected: string): DownloadFile {
  if (code.includes(')---"')) throw new Error('Ambiguous R raw string in ' + stem);
  const columns = expected.split(' ').map(c => JSON.stringify(c)).join(', ');
  return {
    filename: stem + '_example.R',
    body: `# ClinPharm_PMx_edu | ${stem} | R >= 4.0, mrgsolve 1.5.2 and a C++ compiler
# Synthetic unit pulse in model units. Not a clinical regimen or validation.
if (!requireNamespace("mrgsolve", quietly = TRUE)) stop("Install mrgsolve and a C++ toolchain first")
code <- r"---(${code})---"
mod <- mrgsolve::mcode("${stem}", code, project = tempdir())
pulse <- mrgsolve::ev(amt = 1, cmt = 1)
res <- mrgsolve::mrgsim(mod, events = pulse, end = 1, delta = 0.25, output = "df")
columns <- c("time", ${columns})
stopifnot(nrow(res) >= 5, all(columns %in% names(res)), all(is.finite(as.matrix(res))))
print(res[, columns, drop = FALSE], row.names = FALSE)
`,
  };
}

export function artifactFiles(caseId: string, snippet: Snippet, index: number, locale: Locale = 'zh') {
  const t = textFor(locale);
  const original = courseArtifacts[caseId];
  const artifact = locale === 'en' ? englishCourseArtifact(caseId, original) : original;
  const stem = `${caseId}_model_${index + 1}`;
  const extension = artifact.gap === 'bare-model' ? 'cpp'
    : artifact.language === 'NONMEM' ? 'ctl'
    : artifact.language === 'Python' ? 'py' : 'R';
  const source: DownloadFile = { filename: `${stem}.${extension}`, body: snippet.code };
  const template: DownloadFile | undefined = artifact.language === 'NONMEM' ? {
    filename: `${caseId}_header.csv`,
    body: artifact.fields.join(',') + '\r\n',
  } : undefined;
  let instructions: string;
  let example: DownloadFile | undefined;
  switch (artifact.gap) {
    case 'bare-model':
      example = modelExample(stem, source.body, original.expected);
      instructions = t(`运行示例只需下载 .R 文件。内含模型与合成单位脉冲，仅检查输出列和有限值。若单独下载 .cpp，可在文件所在目录使用 mrgsolve::mread("${stem}", project = ".")。`, `To run the example, download the .R file alone. It includes the model and a synthetic unit impulse and checks only output columns and finite values. For the separate .cpp file, run mrgsolve::mread("${stem}", project = ".") in its directory.`);
      break;
    case 'missing-data-block':
    case 'missing-csv':
      instructions = t('把控制流和合成 CSV 放到同一目录，保留文件名。', 'Keep the control stream and synthetic CSV together in one directory with their original filenames. ') + (caseId === 'C58'
        ? t('本例用 450 个合成个体练习 FOCEI 拟合，固定起效速率。', 'Practice fitting with FOCEI on 450 synthetic subjects while keeping the onset rate fixed.')
        : t('本例用 MAXEVAL=0 检查初值下的模型输出，不优化群体参数。', 'MAXEVAL=0 checks model output at the initial values without optimizing population parameters.'));
      break;
    default:
      instructions = artifact.language === 'Python'
        ? t('首次运行需联网下载运行时和依赖。每次使用独立环境，可取消或下载 .py 在本地运行。', 'Connect to the internet on the first run to download the runtime and dependencies. Each run uses a fresh environment. You can cancel or download the .py file to run locally.')
        : artifact.gap === 'missing-object'
        ? t('已内置虚构练习数据。请在新的 R 会话中运行完整脚本，勿代入个人资料。', 'Synthetic practice data are included. Run the full script in a fresh R session and omit personal data.')
        : t('在干净的本地 R 会话中按顺序执行。未显式打印的结果请在控制台查看返回值。', 'Run in sequence in a fresh local R session. Inspect return values in the console for any results that are not printed.');
  }
  return { artifact, source, template, example, instructions };
}

// Validate the sidecar against the source before generating any lazy-loaded chunks.
export function validateCourseArtifacts(
  cases: Pick<CaseModule, 'id' | 'act3Quantitative'>[],
  catalog: Record<string, CourseArtifact> = courseArtifacts
): string[] {
  const ids = new Set(cases.map(c => c.id));
  const errors = Object.keys(catalog).filter(id => !ids.has(id)).map(id => `${id} orphan course artifact`);
  for (const { id, act3Quantitative: { codeSnippets } } of cases) {
    const artifact = catalog[id];
    const snippet = codeSnippets[0];
    if (!artifact || codeSnippets.length !== 1 || snippet.language !== artifact.language) {
      errors.push(`${id} missing or mismatched course artifact (expected one matching snippet)`);
      continue;
    }
    const { fields, language, environment, expected, gap, mode, csv } = artifact;
    if (!fields.length || fields.some(f => !/^\w+$/.test(f)) || new Set(fields).size !== fields.length ||
      !environment.trim() || !expected.trim() || (mode === 'browser') !== (language === 'Python')) {
      errors.push(`${id} invalid artifact inputs, output, environment or mode`);
    }
    const code = snippet.code;
    if (language === 'NONMEM') {
      const input = code.match(/^\$INPUT[ \t]+([^\n;]+)/m)?.[1].trim().split(/\s+/);
      const filename = code.match(/^\$DATA[ \t]+(\S+)/m)?.[1];
      if (mode !== 'local' || !['missing-csv', 'missing-data-block'].includes(gap ?? '') ||
          fields.some(f => !nonmemFields[f]) || csv !== `${id}_synthetic.csv` ||
          filename !== csv || input?.join(',') !== fields.join(',') ||
          !['PROBLEM', 'THETA', 'OMEGA', 'ESTIMATION', 'TABLE'].every(tag => code.includes('$' + tag + ' ') ||
            code.includes('$' + tag + '\n')) || (code.includes('EPS(') && !code.includes('$SIGMA'))) {
        errors.push(`${id} incomplete NONMEM control stream or mismatched data file`);
      }
    } else {
      const missing = fields.filter(f => !new RegExp(`\\b${f}\\b`).test(code));
      if (missing.length) errors.push(`${id} unknown artifact fields: ${missing.join(', ')}`);
    }
    if (language === 'R (nlme/lme4)' && (mode !== 'local' ||
      (gap === 'missing-object' && (!code.startsWith('# Synthetic classroom data only.') || !code.includes('set.seed('))))) {
      errors.push(id + ' missing reproducible R teaching inputs');
    }
    if (language === 'mrgsolve (R)') {
      const bare = code.trimStart().startsWith('$PARAM');
      if (bare !== (gap === 'bare-model') || bare !== (mode === 'skeleton') ||
        (bare && code.match(/^\$CAPTURE[ \t]+(.+)$/m)?.[1].trim() !== expected)) {
        errors.push(`${id} incorrect mrgsolve delivery type or $CAPTURE fields`);
      }
    }
    if (language === 'Python') {
      const modules = Array.from(code.matchAll(/^(?:from|import)\s+(\w+)/gm), m =>
        m[1] === 'sklearn' ? 'scikit-learn' : m[1]).filter(name => name !== 'math');
      if ([...new Set(modules)].sort().join() !== [...artifact.packages].sort().join()) {
        errors.push(`${id} package list differs from Python imports`);
      }
    }
  }
  return errors;
}
