# 07　复核环境、步骤与计算示例

[总览](README.md) · [开发计划](06-roadmap.md)

## 基线

审查对象为 [bdc95a9f7b3589b56fb9e777d9b8d57f89645394](https://github.com/SlowMorningBear/PMx_edu/commit/bdc95a9f7b3589b56fb9e777d9b8d57f89645394)，复核日期 2026-12-29 UTC。使用 Linux、Node.js 24.22.3、npm 11.19.1、Python 3.12.14、NumPy 2.3.5、Python Playwright 1.62.0、Chromium 156.0.8078.79。所有交互复核使用干净浏览器上下文和本地 `dist`，没有向线上站点提交数据。资料来源为公开网页和数据库。

在含有该提交的克隆中，可用单独工作树重现原版，不影响开发中的分支。先打开本页并把需要的代码块保存到工作树之外的测试目录。当前文档在基线之后添加。

```bash
git worktree add --detach ../PMx-audit-baseline bdc95a9f7b3589b56fb9e777d9b8d57f89645394
cd ../PMx-audit-baseline
npm ci
npm run verify:all
npm run test:e2e
```

`verify:all` 包括资料库、数学校验、单元测试、类型检查和构建。E2E 是独立命令，需可写浏览器目录和本机 Chrome 或 Chromium。原始程序未预装 NumPy 或 Python Playwright 作为运行依赖，只有本页的额外检查用到它们。依赖公告可用 `npm audit --json` 和 `npm audit --omit=dev --json` 另查，结果随公告库变化。

## 数据与复测口径

| 数据表 | 主键与范围 | 用途 |
|---|---|---|
| [cases.csv](data/cases.csv) | 118 个案例编号 | 汇总案例、滑块、公式、盲审基线、课件静态依赖和书目差异。0 项偏差不表示整课验收通过 |
| [sliders.csv](data/sliders.csv) | 案例编号与初始控件顺序 | 91 条有偏差的范围控件。比较 HTML 初始属性与 DOM 当前值，数值误差阈值 10⁻⁸ |
| [engines.csv](data/engines.csv) | 40 个 simulatorType | 脚本断言、对应测试入口、建议检查、独立沙盒的无障碍与屏宽记录。每个测试链接定位相关用例起点 |
| [pubmed.csv](data/pubmed.csv) | 224 个引用 ID | 同一 PMID 可多次引用。保留原书目、NCBI 元数据、差异类型和源码定位 |
| [guidances.csv](data/guidances.csv) | 56 个指南 ID | 第一条可点击链接。年月按页面和卡片各自记录 |
| [applications.csv](data/applications.csv) | 先例与编号组合 | 71 行含六条无六位编号记录。按完整申请号去重统计，附产品核对和查询入口 |

统计时将 `C01` 到 `C118` 依 `order` 排序。专题来自 `curriculumTracks.ts`，每个案例唯一归属一个专题。模拟器类型取 `act3Quantitative.simulatorType`。CSV 使用 UTF-8，原始年份和接口文本保留为审计快照。后续版本建议新建快照，不直接覆盖本次数据。

### 第三方资料复核

1. 遍历 `library/{cases,guidances,precedents}` 下 JSON 的 `citations`。从 `pubmed.ncbi.nlm.nih.gov` 链接提取 PMID，去重后分批查询 [NCBI ESummary 示例](https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=39506370,40021612&retmode=json)。对照 `title`、`authors[0].name`、`pubdate`、`epubdate`。HTML 解码、Unicode NFKD、忽略大小写和非字母数字后检查题名与作者，再人工复核缩略写法、作者位置和明显页码差异。
2. 按资料库实际按钮目标访问每个指南的 `citations[0].url`，缓存重复网址。对 FDA 页面检查标题、页面月份和案卷号。重定向、目录页和实际文件分开记录。引用内容是否足以支持正文需要另行审阅。
3. 对 58 个先例的 `applicationNumber` 提取 `(ANDA|NDA|BLA)` 加空格及六位数字，按完整号查 [Drugs@FDA 示例](https://api.fda.gov/drug/drugsfda.json?search=application_number:NDA214665)。保留产品名、原申请日期，再按 STN 核对四个 CBER 产品。不要用一个原申请日期代表不同补充申请的时间。

### 原版校验器的反例

只在可丢弃的第二份临时副本中测试。保留目录结构，使用原脚本以及相同依赖。将 C01 的另一个主选项 verdict 设为 OPTIMAL、第一条引文 URL 设为 `https://example.invalid/`、首个 latex 换为不存在的数学命令，并将 C01 台账项改为 GUIDANCE、DRAFT。以副本为工作目录运行原校验脚本。本次组合测试返回 0。建议在后续 CI 中将五个条件各设为单独的负例，网络可达性与结构检查分别测试。

## 可复制的复核代码

以下是文档内的只读检查示例，均以仓库根为当前目录。输出用于核对基线，不作为永久测试预期。修复后应按各节的不变量判定，避免将原有错误固化。滑块脚本在脚本所在目录写两份 CSV，请放在独立的临时目录。使用 Node.js 24，`tsx` 由本项目的 `npm ci` 提供。

| 文件名 | 命令示例，假设文件位于相邻 audit-tools 目录 | 预期观察 |
|---|---|---|
| scan_content.py | `python3 ../audit-tools/scan_content.py` | 118、392 命中及 60 次位置轮转 |
| check_sliders.py | `python3 ../audit-tools/check_sliders.py .` | 118 案、499 个控件、91 个差异 |
| campaign_sandbox.py | `python3 ../audit-tools/campaign_sandbox.py` | 40 路由、167 个滑块、126 个无名称，检查工坊横向溢出 |
| campaign_snippets.py | `python3 ../audit-tools/campaign_snippets.py` | 静态检查外部依赖与文件类型，41 是下限 |
| math_cases.mjs | `node --import tsx ../audit-tools/math_cases.mjs` | 食物效应、全越界、相等速率、GOF、MCP-Mod、稳态 |
| math_foundations.mjs | `node --import tsx ../audit-tools/math_foundations.mjs` | 直接传值检查 C109–C112，包含控件无法选到的值 |
| math_fwer.py | `python3 ../audit-tools/math_fwer.py` | 在指定假设下估计门槛的家族错误率 |
| campaign_check.mjs | `node ../audit-tools/campaign_check.mjs` | QC、900 局、阶段结论、PMR 计数 |
| campaign_ui.py | `python3 ../audit-tools/campaign_ui.py` | 通过点击和后退复核锁定状态、计分和种子。Linux 例中 Chromium 位于 /usr/bin/chromium |

以下各节可以展开，复制代码块并以标题所列文件名保存。

<details>
<summary>scan_content.py</summary>

```python
"""在仓库根目录运行。只检查既有课程，写出统计到标准输出。"""
from pathlib import Path
from collections import Counter
import json, re
cases=sorted((json.loads(p.read_text()) for p in Path('library/cases').glob('*.json')),key=lambda c:c['order'])
main=[c['act2Decision']['options'] for c in cases]
mini=[i['miniDecision']['options'] for c in cases for i in c['programDossier']['lifecycleIssues']]
def visible(o,k):
    s=o[k]
    return (re.sub(r'[（(]最优解[）)]','',s).strip() if k=='label' else s)
def lengths(options,k):
    return [len(visible(o,k)) for o in options]
def hit(options,k):
    n=lengths(options,k)
    return options[n.index(max(n))]['verdict']=='OPTIMAL'
if __name__=='__main__':
    for items,key in [(main,'summaryZh'),(mini,'label')]:
        n=[lengths(opts,key) for opts in items]
        print(key,len(items),'hit',sum(hit(opts,key) for opts in items),
              'tied for longest',sum(l.count(max(l))>1 for l in n),
              'optimal per question',Counter(sum(o['verdict']=='OPTIMAL' for o in opts) for opts in items))
    print('C59-C118 cycle hits',sum(opts[i%4]['verdict']=='OPTIMAL' for i,opts in enumerate(main) if i>=58))
    print('difficulty',Counter(c['difficulty'] for c in cases))
    print('languages', Counter(s['language'] for c in cases for s in c['act3Quantitative']['codeSnippets']))
    print('Q&A',Counter(q['provenanceTag'] for c in cases for q in c['programDossier']['regulatoryPushbackQA']))
    print('simulators',len({c['act3Quantitative']['simulatorType'] for c in cases}))
    print('experiments',sum(len(c['act3Quantitative']['guidedExperimentsZh']) for c in cases))
```

</details>

<details>
<summary>check_sliders.py</summary>

```python
"""Run after npm run build. Requires Python Playwright and Chromium.
python3 check_sliders.py /path/to/PMx_edu
"""
import csv, json, shutil, sys, threading, os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def serve(root):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root/'dist')))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return server,'http://127.0.0.1:%s/'%server.server_port

def launch(pw):
    return pw.chromium.launch(executable_path=os.getenv('CHROME_PATH') or shutil.which('chromium') or shutil.which('google-chrome'))

def check(root):
    documents=sorted([json.loads(p.read_text()) for p in (root/'library/cases').glob('*.json')],key=lambda c:c['order'])
    server,url=serve(root)
    errors=[]
    rows=[]
    summary=[]
    with sync_playwright() as pw:
        browser=launch(pw)
        page=browser.new_page(viewport={'width':1440,'height':900})
        page.on('pageerror',lambda err: errors.append((page.url,str(err))))
        for c in documents:
            cid=c['id']
            a=c['act3Quantitative']
            name=a['simulatorType']
            page.goto(url+'#/case/'+cid+'/act3',wait_until='domcontentloaded')
            page.wait_for_function("""label => {
                const text=document.body.innerText;
                return text.includes(label) && !text.includes('正在按需加载定量模拟引擎')
            }""",arg=a['simulatorPreset']['labelZh'],timeout=10000)
            page.wait_for_timeout(90)
            sliders=page.locator('input[type=range]').evaluate_all("""els => els.map(e => [e.parentElement.innerText.trim().split('\\n')[0].slice(0,95),e.getAttribute('value'),e.value,e.min,e.max,e.step])""")
            counts={'越界':0,'步长不符':0}
            for index,(label,attr,val,lo,hi,step) in enumerate(sliders,1):
                expected=float(attr)
                if abs(expected-float(val))<1e-8:
                    continue
                reason='越界' if not float(lo)<=expected<=float(hi) else '步长不符'
                counts[reason]+=1
                rows.append([cid,name,index,label,attr,val,lo,hi,step,reason])
            formulas=page.locator('.katex').count()
            bad=page.locator('.katex-error').count()
            summary.append([cid,name,len(sliders),*counts.values(),formulas,bad])
            print(*summary[-1],flush=True)
        print('Browser',browser.version,'page errors',errors)
        browser.close()
    server.shutdown()
    for file,headers,data in [('slider-differences.csv',['案例','模拟器','顺序','控件文字','React写入值','浏览器实际值','最小值','最大值','步长','原因'],rows),('case-scan.csv',['案例','模拟器','初始可见滑块','越界','步长不符','KaTeX公式','渲染错误'],summary)]:
        with Path(__file__).with_name(file).open('w',newline='',encoding='utf-8-sig') as f:
            writer=csv.writer(f)
            writer.writerow(headers)
            writer.writerows(data)
    print('cases',len(summary),'sliders',sum(r[2] for r in summary),'mismatches',len(rows),'affected cases',len(set(r[0] for r in rows)))
    for typ in ['越界','步长不符']:
        print(typ,len([r for r in rows if r[-1]==typ]),len(set(r[0] for r in rows if r[-1]==typ)))
if __name__=='__main__':
    check(Path(sys.argv[1]).resolve())
```

</details>

<details>
<summary>campaign_sandbox.py</summary>

```python
"""在 PMx_edu 根目录完成 npm run build 后用 Python Playwright、Chromium 运行。仅加载 dist，阻止外部网络。"""
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
from shutil import which
import re

def respond(route):
    url = urlsplit(route.request.url)
    if url.netloc != 'pmx.test':
        return route.abort()
    f = Path('dist') / (url.path.lstrip('/') or 'index.html')
    if not f.resolve().is_relative_to(Path('dist').resolve()) or not f.is_file():
        return route.abort()
    route.fulfill(path=f)

def dims(page):
    return page.evaluate('''() => [innerWidth,document.documentElement.scrollWidth,document.documentElement.scrollHeight]''')

def rows(page):
    return page.evaluate('''() => [...document.querySelectorAll('main .grid > *')].filter(e => e.getBoundingClientRect().right>innerWidth).slice(0,12).map(e=>[e.tagName,Math.round(e.getBoundingClientRect().width),e.innerText.slice(0,14),e.className.slice(0,30)])''')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), headless=True)
    page = browser.new_page(viewport={'width':390, 'height':844})
    page.route('**/*',respond)
    page.set_default_timeout(5000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('https://pmx.test/#/sandbox/pmx_clinic')
    page.get_by_text('QC-01',exact=True).first.wait_for()
    page.wait_for_timeout(300)
    print('QC',dims(page),rows(page))
    for group in ['Sandbox Mode', 'PMx Clinic Modes']:
        tabs = page.get_by_role('tablist',name=group).get_by_role('tab')
        tabs.first.focus()
        tabs.first.press('ArrowRight')
        print(group,'ArrowRight',tabs.evaluate_all('els=>els.map(e=>[e===document.activeElement,e.getAttribute("aria-selected"),e.tabIndex,e.getAttribute("aria-controls")])'))
    tabs.first.press('Tab')
    tabs.nth(1).press('Enter')
    page.locator('pre').first.wait_for()
    print('NONMEM',dims(page),rows(page),'tabpanels',page.get_by_role('tabpanel').count())
    cards = re.findall(r"\{ type: '(.*?)', caseId: '.*?', category: '.*?', titleZh: '(.*?)',", Path('web/src/pages/SandboxLabView.tsx').read_text(encoding='utf-8'))
    assert len(cards)==40
    checks=[]
    for engine,title in cards:
        page.goto('https://pmx.test/#/sandbox/'+engine,wait_until='domcontentloaded')
        page.get_by_role('heading',level=2,name=title,exact=True).first.wait_for()
        page.wait_for_function("""() => !document.body.innerText.includes('正在按需加载定量模拟引擎')""")
        page.wait_for_timeout(90)
        n=page.get_by_role('slider').count()
        missing=page.get_by_role('slider',name='',exact=True).count()
        controls = page.locator('h2').first.locator('../..').locator('div.space-y-3').first
        controls.wait_for()
        text=controls.inner_text()
        checks.append((engine,n,missing,dims(page)[1],len(text),bool(re.search('NaN|undefined|Infinity',text))))
        if engine in ('tce_mabel_sud','fih_starting_dose_translator'):
            print(engine,'ARIA',page.get_by_role('slider').first.aria_snapshot() if n else 'N/A')
    print('Count, sliders, unlabeled sliders, affected routes',len(checks),sum(i[1] for i in checks),sum(i[2] for i in checks),sum(i[2]>0 for i in checks))
    print('Overflow at 390',[(i[0],i[3]) for i in checks if i[3]>390])
    print('No sliders, short content, or NaN/undefined/Infinity',[i for i in checks if i[1]==0 or i[4]<40 or i[5]])
    print('Page errors',errors)
    print('Details',checks)
    browser.close()
```

</details>

<details>
<summary>campaign_snippets.py</summary>

```python
"""从 PMx_edu 根目录运行。只读静态检查，不执行教学代码，不验证科学有效性。"""
import ast
import builtins
from collections import Counter
import json
from pathlib import Path
import re
import symtable

# 人工确认的外部对象，仅作为下限。将来提供脚本内初始化后需复核。
known_r_inputs = {
    'C06': ['cqtc_df'],
    'C27': ['phase2b_df'],
    'C46': ['pet_df'],
    'C51': ['trial_arm', 'eca_raw', 'trial_pkpd'],
    'C54': ['isr_df', 'ddi_107_full', 'ddi_107_raw_autointegration', 'flagged_6_runs'],
}


def nested_tables(scope):
    yield scope
    for child in scope.get_children():
        yield from nested_tables(child)


def unbound_python(code, name):
    ast.parse(code, name)
    scope = symtable.symtable(code, name, 'exec')
    defined = {s.get_name() for s in scope.get_symbols() if s.is_assigned() or s.is_imported()}
    refs = {s.get_name() for t in nested_tables(scope) for s in t.get_symbols() if s.is_global() and s.is_referenced()}
    return sorted(refs - defined - set(dir(builtins)))


counts = Counter()
groups = {}
affected = set()
paths = sorted(Path('library/cases').glob('*.json'), key=lambda f: int(f.name[1:].split('-')[0]))
for path in paths:
    case = json.loads(path.read_text(encoding='utf-8'))
    cid = case['id']
    for snip in case['act3Quantitative']['codeSnippets']:
        lang, code = snip['language'], snip['code']
        counts[lang] += 1
        reason = None
        if lang == 'Python':
            missing = unbound_python(code, str(path))
            if missing:
                reason = 'Python 引用未定义的全局名'
                print(cid, missing)
        elif lang == 'mrgsolve (R)' and code.lstrip().startswith('$PARAM'):
            reason = 'mrgsolve 模型文本，当前下载扩展名为 .R'
        elif lang == 'NONMEM':
            match = re.search(r'^\$DATA\s+(\S+)', code, re.M)
            if not match:
                reason = 'NONMEM 缺少 $DATA'
            elif not any(Path('.').rglob(match[1])):
                reason = 'NONMEM 指定的输入文件不在仓库'
                print(cid, match[1])
        elif lang.startswith('R '):
            missing = [key for key in known_r_inputs.get(cid, [])
                       if re.search(r'\b' + key + r'\b', code)
                       and not re.search(r'\b' + key + r'\s*(?:<-|=(?!=))', code)]
            if missing:
                reason = 'R 依赖外部对象（人工复核的下限）'
                print(cid, missing)
        if reason:
            groups.setdefault(reason, []).append(cid)
            affected.add(cid)
print('语言分布', dict(counts))
for reason, ids in groups.items():
    print(reason, len(ids), ','.join(ids))
print('当前下载文件或空白环境需要额外步骤的案例数下限（含教学片段与模型骨架）', len(affected))
```

</details>

<details>
<summary>math_cases.mjs</summary>

```js
// 仅复核当前仓库的教学模型。请在仓库根目录执行 node --import tsx /path/to/math_cases.mjs
// 读取原始案例预设，输出数值与规则冲突，绝非用药指导。
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const engine = file => import(pathToFileURL(process.cwd() + '/web/src/engine/pkpd/' + file + '.ts'));
const { simulateMabRegimenBridge } = await engine('coreOncologyDdi');
const { evaluateFoodAndFormulationBridge, simulateLaiFlipFlopTail } = await engine('bridgingSpecialtyPkpd');
const { evaluateMcpModDoseFinding, simulateFihSadMadEscalation } = await engine('frontierAndFih');
const { evaluatePopPkGofDiagnostics } = await engine('pmxMastery');
const files = readdirSync('library/cases');
function preset(id) {
  const file = files.find(f => f.startsWith(id + '-'));
  const data = JSON.parse(readFileSync('library/cases/' + file, 'utf8'));
  return data.act3Quantitative.simulatorPreset.params;
}
const report = {};
report.food = ['C48','C113'].map(id => {
  const p = preset(id);
  const r = evaluateFoodAndFormulationBridge(p);
  const cases = r.scenarios.slice(1).map(({aucRatio,withinWindow}) => ({aucRatio,withinWindow}));
  return {id,lower:p.efficacyFloorRatio,upper:p.safetyCeilingRatio,cases,
    unrestricted:r.recommendedLabelStrategy === 'NO_FOOD_RESTRICTION',
    allWithinWindow:cases.every(x=>x.withinWindow)};
});
const sad = simulateFihSadMadEscalation({
  startDose_mg:20, escalationScheme:'TWO_FOLD_STANDARD', powerBeta:1,
  halfLife_hr:24, dosingInterval_hr:24, noaelAucCap_ugHrMl:50
});
report.limit = {first:sad.cohorts[0], allOverLimit:sad.cohorts.every(x=>x.breachesCap),
  stoppingCohortIndex:sad.stoppingCohortIndex,returnedMax:sad.maxSafeCohortDose_mg};
const lai = preset('C21');
const k = Math.log(2)/10;
report.equalRates = {
  day7:[9,10,11].map(el => {
    const r = simulateLaiFlipFlopTail({...lai,absorptionHalfLife_days:10,eliminationHalfLife_days:el});
    return {eliminationHalfLife:el,model:r.series.find(x=>x.day===7).conc_ngMl};
  }),
  // 两个速率相同，取解析极限。V=12 L，mg/L 转 ng/mL，时间单位为天。
  expectedDay7AtEqualRates:lai.dose_mg/12*1000*k*7*Math.exp(-k*7)
};
const base = evaluatePopPkGofDiagnostics({structuralModel:'ONE_CMT',absorptionModel:'FIRST_ORDER',
  residualModel:'ADDITIVE',subpopModel:'UNIMODAL'});
const alt = evaluatePopPkGofDiagnostics({structuralModel:'TWO_CMT',absorptionModel:'ALAG_TRANSIT',
  residualModel:'PROPORTIONAL_COMBINED',subpopModel:'MIXTURE_PM'});
report.gof = [base,alt].map(r => ({ofv:r.ofv,delta:r.deltaOfvVsBase,
  expectedDeltaFromDisplayedValues:Number((r.ofv-base.ofv).toFixed(1))}));
function mcp(p) {
  const r = evaluateMcpModDoseFinding({...p, ed50_mg:p.ed50});
  return {maxMcpTStat:r.maxMcpTStat,cutoff:r.criticalValue,maxPairwiseTStat:r.maxPairwiseTStat,
    pairwiseCutoff:r.pairwiseCriticalValue,pocConfirmed:r.pocConfirmed,med:r.estimatedMed_mg};
}
report.mcp = {
  C65_preset:mcp(preset('C65')),
  C65_experiment1:mcp({...preset('C65'),emaxEffect:16,targetDelta:11}),
  C116_preset:mcp(preset('C116')),
  cutoffExample:mcp({trueShape:'EMAX',emaxEffect:11,ed50:35,nPerArm:45,residualSd:24,targetDelta:9})
};
report.steadyState = ['C05','C22','C36','C90','C106'].map(id => {
  const p = preset(id);
  const r = simulateMabRegimenBridge(p);
  const cl = p.clRef_Lday * (p.bodyWeight_kg/75)**0.6;
  // 线性模型达到周期稳态时，平均浓度由质量守恒决定。
  const exact = p.refDose_mg/(cl * p.refInterval_days);
  return {id,refInterval:p.refInterval_days,testInterval:p.testInterval_days,modelRef:r.ref.cavgSs_ugMl,
    expectedRef:exact,errorPct:100*(r.ref.cavgSs_ugMl/exact - 1)};
});
console.log(JSON.stringify(report,null,2));
```

</details>

<details>
<summary>math_foundations.mjs</summary>

```js
// 从仓库根目录运行 node --import tsx /path/to/math_foundations.mjs
// 仅复核教学示例。此处直接传参，绕过了滑块，故不代表网页可以选择所有测试值。
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const engine = file => import(pathToFileURL(process.cwd() + '/web/src/engine/pkpd/' + file + '.ts'));
const { evaluateIchM12Ddi } = await engine('coreOncologyDdi');
const { evaluateFoodAndFormulationBridge } = await engine('bridgingSpecialtyPkpd');
const { evaluateOrganImpairmentLabeling } = await engine('biologicsSpecialPop');
const { evaluatePopPkGofDiagnostics } = await engine('pmxMastery');
const files = readdirSync('library/cases');
function preset(id) {
  const file = files.find(f => f.startsWith(id + '-'));
  return JSON.parse(readFileSync('library/cases/' + file, 'utf8')).act3Quantitative.simulatorPreset.params;
}
const report = {};
let spec = preset('C109');
report.C109 = [{},{structuralModel:'TWO_CMT'},{residualModel:'PROPORTIONAL_COMBINED'},
  {absorptionModel:'ALAG_TRANSIT'},{subpopModel:'MIXTURE_PM'}].map(change => {
    spec = {...spec,...change};
    const result = evaluatePopPkGofDiagnostics(spec);
    return {change,ofv:result.ofv,delta:result.deltaOfvVsBase};
  });
report.C110 = [{},{dose_mg:10},{kiU_uM:50}].map(change => {
  const {r1Gut} = evaluateIchM12Ddi({...preset('C110'),...change});
  return {change,r1Gut};
});
const start = preset('C111');
report.C111 = [start.highFatFoodFactor,4.4,4.5,4.6].map(highFatFoodFactor => {
  const r = evaluateFoodAndFormulationBridge({...start,highFatFoodFactor});
  return {highFatFoodFactor,sameCategoryAsPreset:r.recommendedLabelStrategy ===
    evaluateFoodAndFormulationBridge(start).recommendedLabelStrategy};
});
const organ = preset('C112');
report.C112 = [organ.fuImpaired,.12].map(fuImpaired => {
  const r = evaluateOrganImpairmentLabeling({...organ,fuImpaired});
  const {totalAucRatio,unboundAucRatio} = r.rows.find(x => x.group.includes('Child-Pugh B'));
  return {fuImpaired,totalAucRatio,unboundAucRatio};
});
console.log(JSON.stringify(report,null,2));
```

</details>

<details>
<summary>math_fwer.py</summary>

```python
"""仅复核教学模拟器的临界值。使用 Python 3 和 NumPy，运行 python3 math_fwer.py。

与 web/src/engine/pkpd/frontierAndFih.ts 第 30、49–76 行相同的固定设计。
检验单侧零假设下 P(max T > 2.18)。不取用真实实验或患者资料。
此处考查把 2.18 当作检验门槛是否校准，不是测量网页自身的误报率。
"""
import json
import numpy as np

d = np.array([0., 10., 30., 100., 300.])
f = np.vstack([d / (30 + d),
               d**3 / (60**3 + d**3),
               np.maximum(0., d/150 - .52*(d/150)**2),
               d / 300])
f -= f.mean(axis=1)[:, None]
c = f / np.linalg.norm(f, axis=1)[:, None]
seed = 202604
n_rep = 2_000_000
rng = np.random.default_rng(seed)
# 零假设下，独立同方差正态组均数标准化后均为 N(0,1)，组间均衡。
# 所有对比共用同一组均数及合并残差标准差，保留模型间的相关性。
max_z = np.empty(n_rep)
batch = 50_000
for start in range(0, n_rep, batch):
    max_z[start:start+batch] = (rng.normal(size=(batch, d.size)) @ c.T).max(axis=1)

def evaluate(values, df):
    estimated = float((values > 2.18).mean())
    return {'df': df, 'estimated_fwer': estimated,
            'mc_standard_error': (estimated * (1-estimated) / n_rep)**.5,
            'critical_value_for_alpha_0.025': float(np.quantile(values, .975))}

out = [evaluate(max_z, 'known sigma')]
for n in [25, 45, 120]:
    df = d.size * (n - 1)
    out.append(evaluate(max_z / np.sqrt(rng.chisquare(df, n_rep) / df), df))
print(json.dumps({'numpy':np.__version__, 'seed':seed, 'repetitions':n_rep,
                  'critical_value_under_review':2.18, 'results':out}, indent=2))
```

</details>

<details>
<summary>campaign_check.mjs</summary>

```js
// 在 PMx_edu 根目录，用 Node.js 24 运行 node /path/to/campaign_check.mjs。
// 只读观察工具。分母、阈值及计分规则取自仓库，不能替代独立科学验证。
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const engine = name => import(pathToFileURL(resolve('web/src/engine', name + '.ts')).href);
const c = await engine('campaignEngine');
const p = await engine('pmxClinicEngine');

// 逐题固定所选行，只改变处置方案。汇总满分下的反馈值。
const qc = p.DIRTY_DATA_LABS.map(lab => {
  const rows = lab.rows.filter(r => r.isCorrupted).map(r => r.rowId);
  const results = lab.fixOptions.map(o => p.evaluateDirtyDataLab(lab, rows, o.id));
  const { score, rawNca: raw, repairedNca: rep } = results.find(x => x.fixOptimal);
  return {
    lab: lab.code, score,
    choices: results.length,
    distinctNCA: new Set(results.map(x => JSON.stringify(x.repairedNca))).size,
    'CL/F 原始→修复→目标': [raw.clOverF_Lhr, rep.clOverF_Lhr, lab.expectedClOverF_Lhr].join(' → '),
    '半衰期 原始→修复→目标': [raw.tHalf_hr, rep.tHalf_hr, lab.expectedTHalf_hr].join(' → '),
  };
});
console.table(qc);

// 同 tests/campaignEngine.test.ts 中的 buildOptimalPopPkSpec，保留默认 M1。
function spec({ physics: x }) {
  const has = cause => [x.cohortBConfounder, x.cohortCConfounder].includes(cause);
  return {
    includeWtAllometry: true,
    includeFormulationF1: has('FORMULATION_SHIFT'),
    includeFoodF1: has('FOOD_EFFECT_FED'),
    includeMetabolicOrAdaCl: has('METABOLIC_OR_ADA_CL_SHIFT') || has('NONLINEAR_SAT_OR_TMDD'),
    includeRenalOrWeightCl: has('WEIGHT_OR_RENAL_CL_SHIFT'),
    includeCroAssayOffset: has('BIOANALYTICAL_ASSAY_DRIFT'),
  };
}
const counts = { total: 0, blqMismatch: 0, spuriousM3: 0, falseOFVClaim: 0, positiveOFVWithClaim: 0 };
for (const { id } of c.ARCHETYPE_CATALOG) {
  for (let seed = 202600; seed <= 202699; seed++) {
    const asset = c.generateCampaignAsset(id, seed);
    const e = c.evaluateStage3PopPkLab(asset, spec(asset));
    const obs = asset.cohortObservations;
    const n = obs.filter(o => o.blq).length;
    const pct = 100 * n / obs.length;
    counts.total++;
    if (e.blqFractionPct !== Number(pct.toFixed(1))) counts.blqMismatch++;
    if (e.m3Required && pct < 15) counts.spuriousM3++;
    if (e.summaryZh.includes('远超') && e.deltaOfv >= -10.83) {
      counts.falseOFVClaim++;
      if (e.deltaOfv > 0) counts.positiveOFVWithClaim++;
    }
    if (id === 'CD3_TCE' && seed === 202604) console.log(id, seed, 'BLQ', n + '/' + obs.length, '显示', e.blqFractionPct + '%');
    if (id === 'CD3_TCE' && seed === 202600) console.log(id, seed, e.summaryZh.split('，')[0]);
  }
}
console.log('Stage 3', JSON.stringify(counts));

// 直接从 Stage 5 切入。用界面精度反算 ITT，基准为引擎设定的 34%。
const asset = c.generateCampaignAsset('ORAL_KINASE', 202604);
const low = c.simulateStage5DoseArms(asset, c.deriveEvidenceState({ asset })).find(a => a.tier === 'LOW');
const itt = low.efficacyPct * (1 - low.expectedAeDropoutPct * 0.0035);
console.log('ORAL_KINASE 202604 LOW', 'ITT≈' + itt.toFixed(2) + '%', '对照=34%', '推荐 N=' + low.recommendedPhase3N);

// 复现标准模式全流程。给出有据可答的 IR 并按引擎答案审核条款。
function replay(id, extraChoice) {
  const asset = c.generateCampaignAsset(id, 202604);
  const s = { asset };
  s.stage1 = c.evaluateStage1Fih(asset, {
    startingDoseStrategy: 'ALLOMETRIC_BALANCED', escalationDesign: 'ATD_TO_BOIN', samplingStrategy: 'D_OPTIMAL_BALANCED',
  });
  s.stage2 = c.evaluateStage2SadMad(asset, 'OPTIMAL', 'BACKFILL_LOWER_DOSES_PD');
  s.stage3 = c.evaluateStage3PopPkLab(asset, spec(asset), s);
  s.stage4 = c.evaluateStage4Crises(asset, {
    cmcChoice: 'RBA_BRIDGE_POPPK_POOL', clinOpsChoice: 'D_OPTIMAL_ACTUAL_TIME', extraChoice,
  });
  s.stage5 = c.evaluateStage5Optimus(asset, {
    selectedTier: 'MODIFIED', optimusDesign: 'RANDOMIZED_2_DOSE_SEAMLESS',
  }, c.deriveEvidenceState(s));
  s.stage6 = c.evaluateStage6ClinPharm(asset, {
    ddiStrategy: asset.physics.fmMajorPathway < 0.1 ? 'PBPK_WAIVER_ONLY' : 'CLINICAL_DDI_PLUS_PBPK',
    qtcStrategy: asset.physics.hergMarginRatio < 25 ? 'STANDALONE_TQT' : 'CQTC_WAIVER',
    renalStrategy: 'UNBOUND_RENAL_POPPK', hepaticStrategy: 'UNBOUND_HEPATIC_2026',
    pediatricStrategy: 'ICH_E11A_ALLOMETRY_IPSP', mrctStrategy: 'ICH_E17_UNIFIED_PGX',
  }, c.deriveEvidenceState(s));
  const irs = c.generateStage7FdaIrs({ ...s, evidence: c.deriveEvidenceState(s) });
  s.stage7 = c.evaluateStage7FdaIrs(Object.fromEntries(irs.map(i =>
    [i.id, i.canSupportStrongQuantDefense ? 'STRONG_QUANT' : 'CONCEDE_PMR'])), irs);
  const clauses = c.generateUspiRedlineClauses(asset, s.stage5);
  s.uspiAudit = c.evaluateUspiRedlineAudit(clauses, Object.fromEntries(clauses.map(i =>
    [i.id, i.hasQuantitativeDefect ? 'REDLINE_FIX_ERROR' : 'APPROVE_AS_WRITTEN'])));
  // 与 CampaignSimulatorView 中的 HUD 保持一致。测试数据未开启组合模式。
  const total = (base, key) => Object.values(s).reduce((t, v) => t + (v[key] ?? 0), base);
  const trust = (base, key) => Math.max(0, Math.min(100, Math.round(total(base, key))));
  const result = c.computeCampaignScorecard({
    ...s,
    regulatoryTrust: trust(62, 'regTrustDelta'), clinOpsTrust: trust(65, 'clinOpsTrustDelta'),
    modelCredibility: trust(64, 'modelCredibilityDelta'),
    totalMonths: Number(total(0, 'monthsElapsed').toFixed(1)), totalBudgetM: Number(total(0, 'budgetSpentM').toFixed(1)),
  });
  console.log(id, 202604, extraChoice, result.letterGrade + '/' + result.overallScore, result.verdictTitleZh, 'pmrCount=' + result.pmrCount);
  if (s.stage1.clinicalHoldTriggered) console.log(result.evidenceState.causalChainTrace.filter(t => t.stage.startsWith('Stage 1')).map(t => t.eventZh).join(' | '));
}
replay('ORAL_KINASE', 'STRATEGIC_QUANT');
replay('ORAL_KINASE', 'IGNORE_PUSH_THROUGH');
replay('CD3_TCE', 'STRATEGIC_QUANT');
```

</details>

<details>
<summary>campaign_ui.py</summary>

```python
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import re
def respond(r):
    u=urlsplit(r.request.url)
    if u.netloc!='pmx.test':
        return r.abort()
    f=Path('dist') / (u.path.lstrip('/') or 'index.html')
    if not f.resolve().is_relative_to(Path('dist').resolve()) or not f.is_file():
        return r.abort()
    r.fulfill(path=f)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium', headless=True)
    page=b.new_page(viewport={'width':1450, 'height':1050})
    page.route('**/*',respond)
    page.set_default_timeout(5000)
    page.goto('https://pmx.test/#/campaign?archetype=CD3_TCE&seed=202600')
    page.get_by_text('空降 Stage 3 PopPK 工坊').wait_for()
    def state(label):
        print(label,page.url, page.locator('h1').all_inner_texts(), [s for s in page.locator('body').inner_text().splitlines() if re.search('随机物理种子|实测尾相 BLQ|ICH M15：|模型锁定评审回执|携带上游隐患|仿真结果（偏倚|综合 ω=',s)])
    def click(text):
        page.get_by_role('button', name=re.compile(text)).first.click()
    state('initial')
    click('随机新分子')
    page.go_back()
    page.wait_for_timeout(500)
    state('back')
    page.reload()
    click('空降 Stage 3 PopPK 工坊')
    click('启动 8 阶段')
    click('锁定最终 PopPK')
    state('locked')
    for i in [0,3,5]: page.get_by_role('checkbox').nth(i).check()
    state('changed after lock')
    click('进入 Stage 4')
    state('stage 4')
    click('锁定三联危机')
    state('stage 4 locked')
    print([s for s in page.get_by_role('button').all_inner_texts() if '直接' in s or '盲换' in s])
    click('维持原标称剂量直接切入')
    state('stage 4 changed after lock')
    click('进入 Stage 5')
    state('stage 5')
    b.close()
```

</details>
