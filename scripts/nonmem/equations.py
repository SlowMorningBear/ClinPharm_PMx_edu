"""Read only the algebra used by the course. No eval, executable code or file access.

This is deliberately a small subset. Unsupported computational blocks, statements,
operators, functions or indices must stop the check. Estimation and table directives
are metadata, never a request to fit a model.
"""
import ast
import math
import operator
import re
from collections import defaultdict
from dataclasses import dataclass

from scipy.special import ndtr

FUNCTIONS = {'EXP': math.exp, 'LOG': math.log, 'SQRT': math.sqrt, 'PHI': ndtr,
             'ABS': abs, 'MAX': max, 'MIN': min}
OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
       ast.Div: operator.truediv, ast.Pow: operator.pow, ast.USub: operator.neg,
       ast.UAdd: operator.pos, ast.Eq: operator.eq, ast.NotEq: operator.ne,
       ast.Lt: operator.lt, ast.LtE: operator.le, ast.Gt: operator.gt, ast.GtE: operator.ge}
RELATIONS = {'EQ': '==', 'NE': '!=', 'GT': '>', 'GE': '>=', 'LT': '<',
             'LE': '<=', 'AND': 'and', 'OR': 'or'}
SOLVERS = {(1, 2): 1, (2, 2): 2, (3, 4): 2, (4, 4): 3}
INDEXED = re.compile(r'\b(THETA|ETA|EPS|A|DADT|A_0|P)\(([1-9]\d*)\)')
BLOCKS = {'PROBLEM', 'INPUT', 'DATA', 'SUBROUTINES', 'SUBROUTINE', 'MODEL', 'THETA',
          'OMEGA', 'SIGMA', 'EST', 'ESTIMATION', 'COV', 'COVARIANCE', 'TABLE',
          'PRED', 'PK', 'DES', 'ERROR', 'MIX'}


def expression(node):
    """Build a numeric function from a validated expression tree."""
    if isinstance(node, ast.Name):
        return operator.itemgetter(node.id)
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        return lambda env: node.value
    if isinstance(node, ast.UnaryOp) and type(node.op) in OPS:
        f, a = OPS[type(node.op)], expression(node.operand)
        return lambda env: f(a(env))
    if isinstance(node, ast.BinOp) and type(node.op) in OPS:
        f, a, b = OPS[type(node.op)], expression(node.left), expression(node.right)
        return lambda env: f(a(env), b(env))
    if isinstance(node, ast.Compare) and len(node.ops) == 1 and type(node.ops[0]) in OPS:
        f, a, b = OPS[type(node.ops[0])], expression(node.left), expression(node.comparators[0])
        return lambda env: f(a(env), b(env))
    if isinstance(node, ast.BoolOp):
        f = all if isinstance(node.op, ast.And) else any
        args = [expression(a) for a in node.values]
        return lambda env: f(a(env) for a in args)
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and not node.keywords:
        name = node.func.id
        if name in FUNCTIONS:
            f, args = FUNCTIONS[name], [expression(a) for a in node.args]
            return lambda env: f(*(a(env) for a in args))
        if len(node.args) == 1 and isinstance(node.args[0], ast.Constant):
            label = f'{name}({node.args[0].value})'
            if INDEXED.fullmatch(label) and type(node.args[0].value) is int:
                return operator.itemgetter(label)
    raise ValueError(f'Unsupported expression: {ast.dump(node)}')


def formula(text):
    text = re.sub(r'\.([A-Z]+)\.', lambda m: ' ' + RELATIONS[m[1]] + ' ', text)
    return expression(ast.parse(text.strip(), mode='eval').body)


def assignment(text):
    m = re.fullmatch(r'([A-Z]\w*|(?:DADT|P|A_0)\([1-9]\d*\))\s*=\s*(.+)', text)
    if not m:
        raise ValueError(f'Unsupported statement: {text}')
    key, value = m[1], formula(m[2])
    return lambda env: env.__setitem__(key, value(env))


def statements(lines):
    """Compile nested IFs, including single-line IFs. Only execute the selected branch."""
    commands, stack = [], []
    current = commands
    for text in lines:
        match = re.fullmatch(r'(ELSE\s*)?IF\s*\((.*)\)\s*(THEN|[A-Z][\w()]*\s*=.*)', text)
        if match:
            predicate = formula(match[2])
            if match[3] != 'THEN' and not match[1]:
                current.append((predicate, [assignment(match[3])], []))
                continue
            if match[1]:
                if match[3] != 'THEN' or not stack or stack[-1][1] is None:
                    raise ValueError(text)
                outer, current = stack.pop()
            else:
                outer = current
            yes, no = [], []
            current.append((predicate, yes, no))
            stack.append((outer, no))
            current = yes
        elif text == 'ELSE':
            if not stack or stack[-1][1] is None:
                raise ValueError(text)
            outer, current = stack.pop()
            stack.append((outer, None))
        elif text in ('ENDIF', 'END IF'):
            if not stack:
                raise ValueError(text)
            current, _ = stack.pop()
        else:
            current.append(assignment(text))
    if stack:
        raise ValueError('Missing ENDIF')

    def run(env, block=commands):
        for command in block:
            if isinstance(command, tuple):
                condition, yes, no = command
                run(env, yes if condition(env) else no)
            else:
                command(env)
    return run


def initial(line):
    # Course records carry one theta per line, optionally bounded or fixed.
    text = line.removesuffix('FIX').strip()
    if text.startswith('(') and text.endswith(')'):
        values = [float(x) for x in text[1:-1].split(',')]
        if not 1 <= len(values) <= 3 or sorted(values) != values:
            raise ValueError(line)
        return values[1] if len(values) > 1 else values[0]
    return float(text)


@dataclass
class Model:
    advan: int
    size: int
    theta: tuple
    counts: dict
    blocks: dict
    inputs: list
    fixed: dict
    variances: dict

    def run(self, block, env):
        if block in self.blocks:
            self.blocks[block](env)


def read_model(code):
    sections = defaultdict(list)
    key = None
    for line in code.splitlines():
        line = line.partition(';')[0].strip().upper()
        if not line:
            continue
        if line.startswith('$'):
            key, *rest = line[1:].split(maxsplit=1)
            if key not in BLOCKS:
                raise ValueError(f'Unsupported block: {key}')
            sections.setdefault(key, [])
            line = rest[0] if rest else ''
        if line:
            if key is None:
                raise ValueError(line)
            sections[key].append(line)
    solver = ' '.join(sections['SUBROUTINES'] + sections['SUBROUTINE'])
    if solver:
        m = re.fullmatch(r'ADVAN(\d+)(?:\s+TRANS(\d+)|\s+TOL=\d+)?', solver)
        if not m:
            raise ValueError(solver)
        advan = int(m[1])
        if advan == 13:
            size = sum(line.count('COMP=') for line in sections['MODEL'])
            if not size or not sections['DES'] or m[2]:
                raise ValueError('ADVAN13 requires explicit compartments and derivatives')
        else:
            size = SOLVERS[advan, int(m[2] or 0)]
    else:
        advan = size = 0
    sections_used = {k: lines for k, lines in sections.items()
                     if k in ('PRED', 'PK', 'DES', 'ERROR', 'MIX') and lines}
    if ('ERROR' in sections_used) == ('PRED' in sections_used):
        raise ValueError('Expected one observation model')
    if bool(advan == 13) != ('DES' in sections_used):
        raise ValueError('Inconsistent DES block')
    counts = {name: 0 for name in ('THETA', 'ETA', 'EPS')}
    for name, index in INDEXED.findall('\n'.join(s for lines in sections_used.values() for s in lines)):
        if name in counts:
            counts[name] = max(counts[name], int(index))
    theta = tuple(map(initial, sections['THETA']))
    if theta and len(theta) != counts['THETA']:
        raise ValueError('Inconsistent THETA count')
    variances = {}
    fixed = {'THETA': tuple(s.endswith('FIX') for s in sections['THETA'])}
    for block, effect in (('OMEGA', 'ETA'), ('SIGMA', 'EPS')):
        if not sections[block]:
            continue  # fragments may require external variances
        values = re.sub(r'\s+FIX\b', 'FIX', ' '.join(sections[block])).split()
        variances[block] = tuple(map(initial, values))
        if len(values) != counts[effect] or not all(0 <= v < math.inf for v in variances[block]):
            raise ValueError(f'Invalid diagonal {block}')
        fixed[block] = tuple(v.endswith('FIX') for v in values)
    return Model(advan, size, theta, counts, {k: statements(v) for k, v in sections_used.items()},
                 ' '.join(sections['INPUT']).split(), fixed, variances)
