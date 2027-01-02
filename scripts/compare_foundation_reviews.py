#!/usr/bin/env python3
"""Compare the two original foundation review sheets offline. Keep free text in the originals."""
import argparse
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from typing import NamedTuple


MISSING_REASONS = json.loads(Path(__file__).with_name('foundation_review_rules.json').read_text(
    encoding='utf-8'))['missingReasons']
HEADER = '册号,评阅代号,题号,所选序号或待核,判断依据,其他可能成立的序号,缺失信息或歧义,改写建议,是否见过原题'.split(',')
SEEN = {'是': '是', '见过': '是', '否': '否', '未见过': '否', '没见过': '否',
        '': '未知', '未知': '未知', '不确定': '未知'}


class InvalidReview(Exception):
    pass


class Answer(NamedTuple):
    choice: str = '缺行'
    seen: str = '未知'
    reason: bool = False
    notes: bool = False

    def comparison(self, key):
        if not self.choice.isdigit():
            return '不比较'
        return '一致' if self.choice == key else '不同'


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


def check_material(root, key, allow_legacy):
    version = key['formatVersion']
    if version == 1 and not allow_legacy:
        raise InvalidReview('旧版册号不能校验映射。请与封存原件核对后使用 --allow-legacy，或重新出卷')
    for i in (1, 2):
        folder = root / f'reviewer-{i}'
        parts = (folder / 'questions.md').read_text(encoding='utf-8-sig').split('\n\n', 4)
        if len(parts) != 5 or parts[1] not in (
                f"册号 {key['packetId']}　共 40 题", f"Packet {key['packetId']} · 40 questions"):
            raise InvalidReview('题册封面与册号不符')
        booklet = digest(parts[4].removesuffix('\n'))
        if version == 1:
            if key['packetId'] != 'R-' + booklet[:16]:
                raise InvalidReview('旧版题册内容与册号不符')
            continue
        if booklet != key['bookletSha256']:
            raise InvalidReview('题册内容与封存摘要不符')
        if len(key['htmlSha256']) != 2 or digest((folder / 'review.html').read_text(
                encoding='utf-8-sig')) != key['htmlSha256'][i-1]:
            raise InvalidReview('离线评阅页与封存摘要不符')
    if version == 2:
        mapping = [[q['number'], q['caseId'], q['issueId'], q['revision'],
                    [[c['position'], c['optionId'], c['verdict'], c['correct']] for c in q['choices']]]
                   for q in key['questions']]
        identity = json.dumps([booklet, key['sourceSha256'], mapping], ensure_ascii=False, separators=(',', ':'))
        if key['packetId'] != 'R-' + digest(identity)[:16]:
            raise InvalidReview('题册、来源或评分映射与册号不符，请核对封存原件')


def read_key(root, allow_legacy):
    key = json.loads((root / 'owner/key.json').read_text(encoding='utf-8-sig'))
    if (type(key['formatVersion']) is not int or key['formatVersion'] not in (1, 2)
            or not re.fullmatch(r'R-[0-9a-f]{16}', key['packetId'])
            or not re.fullmatch(r'[0-9a-f]{64}', key['sourceSha256'])):
        raise InvalidReview('映射表版本、册号或来源摘要无效')
    expected = {(f'C{i}', issue) for i in range(105, 113)
                for issue in [None, *(f'C{i}-ISS-{j}' for j in range(1, 5))]}
    questions = {}
    for q in key['questions']:
        number, origin = q['number'], (q['caseId'], q['issueId'])
        if number in questions or origin not in expected or type(q['revision']) is not int or q['revision'] < 1:
            raise InvalidReview('映射表的题号、来源或题版重复或无效')
        expected.remove(origin)
        options = q['choices']
        letters = 'ABCD' if q['issueId'] is None else 'ABC'
        if (len(options) != len(letters)
                or {c['optionId'] for c in options} != {'OPT_' + x for x in letters}
                or any(type(c['position']) is not int for c in options)
                or sorted(c['position'] for c in options) != list(range(1, len(letters) + 1))
                or any(c['verdict'] not in ('OPTIMAL', 'SUBOPTIMAL', 'HIGH_RISK')
                       or c['correct'] is not (c['verdict'] == 'OPTIMAL') for c in options)
                or sum(c['correct'] for c in options) != 1):
            raise InvalidReview('映射表的选项编号或判定无效')
        questions[number] = q
    if expected or set(questions) != {f'Q{i:02}' for i in range(1, 41)}:
        raise InvalidReview('映射表必须覆盖 Q01 至 Q40')
    check_material(root, key, allow_legacy)
    return key['packetId'], key['sourceSha256'], questions, key['formatVersion']


def read_sheet(path, reviewer, packet, questions):
    answers, records = {}, {}
    with path.open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.reader(stream, strict=True)
        if next(reader, None) != HEADER:
            raise InvalidReview(f'{reviewer}的表头与原表不符')
        for row in reader:
            if not row:
                continue
            at = f'{reviewer}表第 {reader.line_num} 行'
            if len(row) != len(HEADER):
                raise InvalidReview(at + '列数不符')
            batch, code, number, choice, reason, other, gap, suggestion, seen = (s.strip() for s in row)
            if batch != packet or code != reviewer:
                raise InvalidReview(at + '册号或评阅代号不符')
            if number not in questions or number in answers:
                raise InvalidReview(at + '题号未知或重复')
            allowed = {str(c['position']) for c in questions[number]['choices']}
            alternatives = [] if other in ('', '无') else re.split(r'[,，、;；/\s]+', other)
            if choice not in allowed | {'', '待核'} or not set(alternatives) <= allowed:
                raise InvalidReview(at + '选项序号无效或超出范围')
            if seen not in SEEN:
                raise InvalidReview(at + '是否见过原题须填是、否、未知或留空')
            records[number] = [cell.strip() for cell in row]
            answers[number] = Answer(choice or '缺答', SEEN[seen], reason not in MISSING_REASONS,
                                     bool(alternatives or gap or suggestion))
    if not answers:
        raise InvalidReview(f'{reviewer}表没有可核对册号的题行')
    # Row order and CSV quoting can change when a reviewer saves the same data again.
    return answers, digest(json.dumps(records, sort_keys=True, ensure_ascii=False))


def read_follow_up(path, rows):
    expected = {row[1]: list(map(str, row[:-4])) for row in rows[1:]}
    done = set()
    with path.open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.reader(stream, strict=True)
        if next(reader, None) != rows[0]:
            raise InvalidReview('复核表头与当前模板不符，请从原表重新生成')
        for record in reader:
            at = f'复核表第 {reader.line_num} 行'
            if len(record) != len(rows[0]) or record[1] not in expected:
                raise InvalidReview(at + '列数有误或题号未知、重复')
            number = record[1]
            if record[:-4] != expected.pop(number):
                raise InvalidReview(at + '原判、原表摘要或题目不符，请核对封存原件')
            filled = [bool(cell.strip()) for cell in record[-4:]]
            if any(filled) and not all(filled):
                raise InvalidReview(at + '须填写全部四栏，尚未复核时请全部留空')
            if all(filled):
                done.add(number)
    if expected:
        raise InvalidReview('复核表缺行，请保留全册题号')
    return done


def compare(root, out, allow_legacy=False, follow_up=None):
    packet, source, questions, version = read_key(root, allow_legacy)
    n = len(questions)
    sheets, stamps = zip(*(read_sheet(root / f'reviewer-{i}/review.csv', name, packet, questions)
                           for i, name in enumerate('甲乙', 1)))
    stamp = 'S-' + digest(''.join(stamps))[:20]
    summary = ['# 基础课评阅对照（负责人留存）', '', f'册号 {packet}　共 {n} 题', '',
               f'来源摘要 {source}', '',
               '仅对照封存表中的选择。此报告不能证明评阅已独立完成，也不评价学习者能力。', '',
               '## 每份表的记录', '',
               '| 代号 | 选序号 | 待核 | 缺答（含缺行） | 缺行 / 全册 | 缺依据 / 已填判断 | 见过 / 明确填报 | 接触未知 |',
               '|---|---|---|---|---|---|---|---|']
    if version == 1:
        summary[4:4] = ['注意　旧版题册仅核对了题面，无法用册号验证评分映射。', '']
    for name, sheet in zip('甲乙', sheets):
        filled = [a for a in sheet.values() if a.choice != '缺答']
        pending = sum(a.choice == '待核' for a in filled)
        declared = [a for a in sheet.values() if a.seen != '未知']
        summary.append(f'| {name} | {len(filled) - pending}/{n} | {pending}/{n} | {n-len(filled)}/{n} | '
                       f'{n-len(sheet)}/{n} | {sum(not a.reason for a in filled)}/{len(filled)} | '
                       f'{sum(a.seen == "是" for a in declared)}/{len(declared)} | {n-len(declared)}/{n} |')

    rows = [['册号', '题号', '原题', '题版', '题库序号', '甲原判', '乙原判', '两人比较', '甲对题库', '乙对题库',
             '甲见过', '乙见过', '复核事项', '原表摘要', '证据定位', '复核结论', '修订理由', '修订版本']]
    counts = Counter()
    paired, flagged = [], []
    for number, q in sorted(questions.items()):
        key = str(next(c['position'] for c in q['choices'] if c['correct']))
        a, b = pair = [sheet.get(number, Answer()) for sheet in sheets]
        flags = []
        for name, answer in zip('甲乙', pair):
            if not answer.choice.isdigit():
                flags.append(name + answer.choice)
            if answer.choice not in ('缺行', '缺答') and not answer.reason:
                flags.append(name + '缺依据')
            if answer.notes:
                flags.append(name + '有补充')
            if answer.seen != '否':
                flags.append(name + ('见过' if answer.seen == '是' else '接触未知'))
        counts['待核'] += any(v.choice == '待核' for v in pair)
        counts['缺答'] += any(v.choice in ('缺行', '缺答') for v in pair)
        counts['见过'] += any(v.seen == '是' for v in pair)
        counts['未知'] += any(v.seen == '未知' for v in pair)
        comparison = '不比较'
        if all(v.choice.isdigit() for v in pair):
            agree = a.choice == b.choice
            both_differ = key not in (a.choice, b.choice)
            comparison = '一致' if agree else '分歧'
            paired.append((agree, both_differ, all(v.reason and v.seen == '否' for v in pair)))
            if not agree or both_differ:
                flags.append('核查分歧' if not agree else '共同异于题库')
        if flags:
            flagged.append(number)
        rows.append([packet, number, q['issueId'] or q['caseId'] + ' 主决策', q['revision'], key,
                     a.choice, b.choice, comparison, a.comparison(key), b.comparison(key),
                     a.seen, b.seen, '、'.join(flags), stamp, '', '', '', ''])

    summary += ['', '## 逐题统计', '',
                '| 可比范围 | 可比题 / 全册 | 两人一致 | 两人分歧 | 两人与题库均不一致 | 同选且异于题库 |',
                '|---|---|---|---|---|---|']
    for label, group in [('双方都选序号', paired), ('且双方均填依据并明确未见', [p for p in paired if p[2]])]:
        size = len(group)
        same = sum(p[0] for p in group)
        different = sum(p[1] for p in group)
        joint = sum(agree and differ for agree, differ, _ in group)
        summary.append(f'| {label} | {size}/{n} | {same}/{size} | {size-same}/{size} | {different}/{size} | {joint}/{size} |')
    summary += ['', '下列各项均按全册计数，同题可重复归类。', '']
    for label, field in [('任一人待核', '待核'), ('任一人缺答或缺行', '缺答'),
                         ('任一人明确见过原题', '见过'), ('任一人未说明是否见过', '未知')]:
        summary.append(f'- {label} {counts[field]}/{n}')
    summary += ['', '已填判断包括序号和待核。待核、缺答、缺行均不参与选项比较。0/0 表示无可比记录。',
                '两人与题库均不一致包括各选不同项的情况。逐题表保留原判，另栏供复核及修订登记，依据与补充内容回原表查阅。']
    done = read_follow_up(follow_up, rows) if follow_up else set()
    pending = [number for number in flagged if number not in done]
    summary += ['', '## 复核登记', '',
                f'有复核事项 {len(flagged)}/{n}，其中已登记四栏 {len(flagged)-len(pending)}/{len(flagged)}。'
                f'全册已登记 {len(done)}/{n}。', '',
                '尚待登记的标记题　' + ('、'.join(pending) or '无'), '',
                '仅核对登记完整性。登记不改变原判、接触史和任何统计，不能补作独立评阅。']
    out.mkdir(mode=0o700)
    with (out / 'summary.md').open('x', encoding='utf-8') as report:
        report.write('\n'.join(summary) + '\n')
    with (out / 'differences.csv').open('x', encoding='utf-8-sig', newline='') as table:
        csv.writer(table).writerows(rows)


def main():
    parser = argparse.ArgumentParser(description='离线对照两份基础课评阅表，不改动原件。')
    parser.add_argument('packet', type=Path, help='生成器创建的批次目录')
    parser.add_argument('--out', type=Path, help='新目录，默认位于批次的 owner/comparison')
    parser.add_argument('--follow-up', type=Path, help='含全部题行和复核登记的 differences.csv 副本')
    parser.add_argument('--allow-legacy', action='store_true', help='仅在人工核对旧版原件后使用，旧册号不能校验映射')
    args = parser.parse_args()
    try:
        compare(args.packet, args.out or args.packet / 'owner/comparison', args.allow_legacy, args.follow_up)
    except InvalidReview as error:
        parser.error(str(error))
    except FileExistsError:
        parser.error('输出目录已存在，拒绝覆盖')
    except (KeyError, TypeError, ValueError, OSError, csv.Error):
        parser.error('无法读取映射表或评阅表，或无法写入新目录。请检查格式及文件权限。')
    print('已生成负责人对照表，原始记录未修改。')


if __name__ == '__main__':
    main()
