"""Summarize one offline assignment review batch. Never copy free-text answers or reviewer notes."""
import argparse
import csv
import json
import re
from collections import Counter
from pathlib import Path

DIMS = ['数据判断', '定量推理', '证据使用', '决策沟通']
FIELDS = [*DIMS, '重大方向错误', '判断依据']
SCORES = ['批号', '评阅人', '作品号', *FIELDS]
DECISIONS = ['批号', '作品号', '甲原判', '乙原判', *FIELDS, '复核人代号', '量表需修订']
COHORTS = {'demo': '虚构演练', 'pilot': '试点', 'rollout': '扩展批次'}
MISSING = {'absent': '未完成', 'technical': '技术原因', 'pending': '尚未到期', 'other': '其他'}
PHASES = {'main': '首测', 'transfer': '迁移'}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def roster(root):
    data = json.loads((root / 'owner/roster.json').read_text(encoding='utf-8'))
    require(data['schema'] == 1 and data['cohort'] in COHORTS and re.fullmatch(r'B-[a-f0-9-]{18}', data['packet'])
            and re.fullmatch(r'[CF][0-9]{2,3}', data['caseId']) and data['people'], '批次信息有误')
    for key in ('declined', 'withdrawn', 'version'):
        require(type(data[key]) is int and data[key] >= int(key == 'version'), '人数或题版无效')
    works, people = set(), set()
    for person in data['people']:
        code = person['code']
        require(re.fullmatch(r'P\d{3,8}', code) and code not in people, '学员编号重复或无效')
        people.add(code)
        for phase in PHASES:
            row = person[phase]
            if 'missing' in row:
                require(len(row) == 1 and row['missing'] in MISSING, '缺失状态无效')
                continue
            wid = row['work']
            require(re.fullmatch(r'W-[a-f0-9-]{18}', wid) and wid not in works, '作品号重复或无效')
            works.add(wid)
            require(all(type(row[k]) is bool or row[k] is None for k in ('seen', 'hinted')), '接触史有误')
            if phase == 'transfer':
                require(type(row['day']) is int and row['day'] >= 0, '间隔无效')
    return data, works


def rating(cells, location):
    if not any(cells):
        return None
    require(all(s in ('0', '1', '2') for s in cells[:4]) and cells[4] in ('是', '否') and cells[5],
            location + ' 四项分数应为 0、1、2，重大错误应填是或否，须有依据。未评请全部留空')
    return (*map(int, cells[:4]), cells[4])


def read_sheet(file, packet, expected, reviewer=None, originals=None):
    grades = {}
    with file.open(encoding='utf-8-sig', newline='') as stream:
        rows = csv.reader(stream, strict=True)
        header = SCORES if reviewer else DECISIONS
        require(next(rows, None) == header, '表头不匹配')
        for n, row in enumerate(rows, 2):
            location = (reviewer or '裁决') + f' 第 {n} 行'
            cells = [v.strip() for v in row]
            require(len(cells) == len(header) and cells[0] == packet, location + ' 列数或批号不符')
            wid = cells[2 if reviewer else 1]
            require(wid in expected and wid not in grades, location + ' 作品号无效或重复')
            if reviewer:
                require(cells[1] == reviewer, location + ' 评阅人不符')
                grades[wid] = rating(cells[3:], location)
            else:
                require(cells[2:4] == originals[wid], location + ' 原判已变，请重新生成分歧表')
                grades[wid] = rating(cells[4:10], location)
                if grades[wid]:
                    require(cells[10] and cells[11] in ('是', '否'), location + ' 缺复核人或量表修订标记')
                else:
                    require(not any(cells[10:]), location + ' 裁决不完整')
    require(set(grades) == expected, '作品行缺失，未评时应保留空白行')
    return grades


def describe(values):
    counts = Counter(values)
    return '、'.join(f'{v} 共 {counts[v]} 份' for v in sorted(counts)) or '无可用记录'


def summarize(data, a, b, final):
    people = data['people']
    n = len(people)
    lines = [
        '# 专题作品双评记录 · ' + COHORTS[data['cohort']],
        f"批号 {data['packet']} · {data['caseId']} · v{data['version']}",
        ('公开练习' if data['caseId'].startswith('C') else '单独发放的离线题') +
        '。本报告只能描述本批数据，不能证明此前未见，不据此推断教学效果。',
        f"曾同意 {n + data['withdrawn']} 人，撤回 {data['withdrawn']} 人，当前同意 {n} 人，未同意 {data['declined']} 人。",
        '未评、未完成和待裁决均不填零。下表的原始一致数只取双方均已独立给分的作品。',
    ]
    for phase, label in PHASES.items():
        rows = [p[phase] for p in people]
        ids = [r['work'] for r in rows if 'work' in r]
        paired = [i for i in ids if a[i] and b[i]]
        resolved = [i for i in ids if final[i]]
        missing = Counter(r['missing'] for r in rows if 'missing' in r)
        lines.extend([
            '## ' + label,
            f'交回 {len(ids)}/{n}，甲已评 {sum(bool(a[i]) for i in ids)}，乙已评 {sum(bool(b[i]) for i in ids)}，'
            f'双评 {len(paired)}，原判有分歧 {sum(a[i] != b[i] for i in paired)}，已定稿 {len(resolved)}。',
            '，'.join(f'{title} {missing[key]}' for key, title in MISSING.items()) + '。',
            '',
            '| 维度 | 原判一致 | 甲给分分布 | 乙给分分布 | 定稿分布 |',
            '|---|---|---|---|---|',
        ])
        for j, name in enumerate(FIELDS[:5]):
            agreed = sum(a[i][j] == b[i][j] for i in paired)
            dist = [describe(scores[i][j] for i in ids if scores[i]) for scores in (a, b, final)]
            lines.append(f'| {name} | {agreed}/{len(paired)} | ' + ' | '.join(dist) + ' |')
        lines.append('')
        for key, title in [('seen', '提前接触'), ('hinted', '使用提示')]:
            statuses = Counter(r[key] for r in rows if 'work' in r)
            lines.append(f'{title} {statuses[True]}，没有 {statuses[False]}，未知 {statuses[None]}。')
        if phase == 'transfer':
            lines.append('实际间隔天数分布　' + describe(r['day'] for r in rows if 'work' in r))

    complete = [(p['main'], p['transfer']) for p in people if 'work' in p['main'] and 'work' in p['transfer']]
    day14 = [(x, y) for x, y in complete if y['day'] == 14]
    eligible = [(x, y) for x, y in day14 if all(r[k] is False for r in (x, y) for k in ('seen', 'hinted'))]
    pairs = [(final[x['work']], final[y['work']]) for x, y in eligible if final[x['work']] and final[y['work']]]
    lines.extend([
        '## 第 14 天配对',
        f'两次均交回 {len(complete)}/{n}，其中第 14 天 {len(day14)}，两次均明确未提前见题且未用提示 {len(eligible)}，'
        f'有两份定稿可配对 {len(pairs)}。',
        '同一学员迁移总分减首测总分的差值分布　' +
        describe(sum(y[:4]) - sum(x[:4]) for x, y in pairs),
        '重大方向错误单列，不因合计分数而自动通过。0/0 表示没有可比较的记录。',
    ])
    return '\n'.join(('\n' + s + '\n') if s.startswith('#') else s for s in lines).lstrip() + '\n'


def report(root, dest, decisions):
    data, works = roster(root)
    packet = data['packet']
    a, b = [read_sheet(root / f'reviewer-{i}/scores.csv', packet, works, reviewer)
            for i, reviewer in enumerate(('甲', '乙'), 1)]
    disputes = {i: ['/'.join(map(str, sheet[i])) for sheet in (a, b)]
                for i in sorted(works) if a[i] and b[i] and a[i] != b[i]}
    rulings = read_sheet(decisions, packet, set(disputes), originals=disputes) if decisions else {}
    final = {i: a[i] if a[i] == b[i] else rulings.get(i) for i in works}
    text = summarize(data, a, b, final)
    dest.mkdir(mode=0o700)
    (dest / 'summary.md').write_text(text, encoding='utf-8')
    with (dest / 'decisions.csv').open('x', encoding='utf-8-sig', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(DECISIONS)
        for wid, original in disputes.items():
            if not final[wid]:
                writer.writerow([packet, wid, *original, *([''] * 8)])
    with (dest / 'pending.csv').open('x', encoding='utf-8-sig', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(['批号', '作品号', '甲未评', '乙未评'])
        for wid in sorted(works):
            if not (a[wid] and b[wid]):
                writer.writerow([packet, wid, '否' if a[wid] else '是', '否' if b[wid] else '是'])


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('packet', type=Path)
    cli.add_argument('--out', type=Path, required=True)
    cli.add_argument('--decisions', type=Path)
    args = cli.parse_args()
    try:
        report(args.packet, args.out, args.decisions)
    except FileExistsError:
        cli.error('目标已存在，拒绝覆盖')
    except (OSError, KeyError, TypeError, csv.Error, UnicodeError, json.JSONDecodeError):
        cli.error('请检查批次目录、清单、CSV 编码和字段格式')
    except ValueError as exc:
        cli.error(str(exc))
