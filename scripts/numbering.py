"""Assign persistent catalogue numbers independently of the presentation order."""
import csv
import os
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from functools import cmp_to_key
from itertools import groupby
from math import gcd
from pathlib import Path
from lattice import geometry, ordering, dot, det


def reduced_cycle(L, C):
    """Minimize over cyclic order, reversal and the stabilizer of reduced L."""
    blocks = [list(indices) for _, indices in
              groupby(range(1, len(L)), key=L.__getitem__)]

    def normalize(rows):
        while True:
            # Sort the columns of equal weight, then use the remaining simple
            # reflection when its wall contains L and the first pairing is negative.
            cols = [0]
            for block in blocks:
                cols.extend(sorted(block, key=lambda i: tuple(r[i] for r in rows),
                                   reverse=True))
            rows = tuple(tuple(r[i] for i in cols) for r in rows)
            pairings = tuple(r[0]-sum(r[1:4]) for r in rows)
            if L[0] != sum(L[1:4]) or pairings >= (0,)*len(rows):
                return rows
            rows = tuple(tuple(x+k for x in r[:4])+r[4:]
                         for r, k in zip(rows, pairings))

    D = (3,)+(1,)*(len(L)-1)
    return min(normalize(rows[i:]+rows[:i]) for rows in (C, C[::-1])
               for i, c in enumerate(rows) if dot(D, c) < 0)


def identity(g, L, C, index):
    if g == 1:
        return (1, len(C), index)
    return (g, tuple(L), reduced_cycle(L, C))


def entry_number(row):
    """Read an integer number, accepting old registers with a composite id."""
    g = int(row['genus'])
    number = row.get('number')
    if row.get('id'):
        prefix, _, suffix = row['id'].partition('-')
        if prefix != str(g) or not suffix.isdecimal() or (number and int(number) != int(suffix)):
            raise ValueError(f"Conflicting catalogue identifier {row['id']}")
        number = suffix
    if not number or not str(number).isdecimal() or int(number) < 1 or g < 1:
        raise ValueError(f"Invalid catalogue number {number}")
    return int(number)


def labelled(rows):
    """Format the whole register at once, using one width per genus."""
    numbered = [(int(r['genus']), entry_number(r), r) for r in rows]
    widths = defaultdict(lambda: 2)
    for g, n, _ in numbered:
        widths[g] = max(widths[g], len(str(n)))
    for g, n, row in numbered:
        yield dict(row, id=f"{g}-{n:0{widths[g]}d}")


def angle(u, v):
    # Sort counterclockwise without any floating point approximation.
    def half(w):
        return int(w[1] < 0 or (w[1] == 0 and w[0] < 0))
    return half(u)-half(v) or -det(u, v) or v[2]-u[2]


def describe(row):
    """Read an admissible seed and compute its class and display keys."""
    g = int(row['genus'])
    vs = [tuple(map(int, x.split())) for x in row['seed'].split('|')]
    if g < 1 or not vs or any(len(v) != 3 or v[2] <= 0 or gcd(*v[:2]) != 1 for v in vs):
        raise ValueError("Invalid genus, vector or multiplicity")
    vs.sort(key=cmp_to_key(angle))
    if any(sum(v[i]*v[2] for v in vs) for i in (0, 1)):
        raise ValueError("Unbalanced seed")
    index = gcd(*(det(u, v) for u in vs for v in vs))
    if not index or (g == 1 and gcd(*(v[2] for v in vs)) != 1):
        raise ValueError("Expected a spanning seed, primitive in genus one")
    L, C = geometry(vs, g)
    if g == 1:
        if L != (3,)+(1,)*9 or (len(C), index) not in (
                [(i, 1) for i in range(1, 9)]+[(8, 2), (9, 3)]):
            raise ValueError("Unknown genus-one type")
    key = ordering(row, model=(L, C))
    ident = identity(g, L, C, index)
    return ident, key+(ident,), ' | '.join(' '.join(map(str, v)) for v in vs)


def _describe_chunk(rows):
    return [describe(row) for row in rows]


def _describe_all(rows, workers=None):
    rows = list(rows)
    n_workers = workers if workers is not None else max(1, os.cpu_count() or 1)
    if n_workers <= 1 or len(rows) < 400:
        return [describe(row) for row in rows]
    chunk_size = max(50, min(200, len(rows) // (n_workers * 3) + 1))
    chunks = [rows[i : i + chunk_size] for i in range(0, len(rows), chunk_size)]
    out = []
    with ProcessPoolExecutor(max_workers=n_workers) as pool:
        for res in pool.map(_describe_chunk, chunks):
            out.extend(res)
    return out


def extend(previous, additions, workers=None):
    """Keep the entire prior register. Allocate only genuinely new identities."""
    previous = list(previous)
    additions = list(additions)
    assigned, used, pending = {}, set(), {}
    last = defaultdict(int)
    for row, (ident, key, _) in zip(previous, _describe_all(previous, workers=workers)):
        g = ident[0]
        number = entry_number(row)
        if (g, number) in used or ident in assigned:
            raise ValueError(f"Duplicate registered entry {(g, number)}")
        used.add((g, number))
        last[g] = max(last[g], number)
        assigned[ident] = (key, dict(genus=str(g), number=str(number), seed=row['seed']))
    for row, (ident, key, seed) in zip(additions, _describe_all(additions, workers=workers)):
        if row.get('number') or row.get('id'):
            if ident not in assigned or entry_number(row) != int(assigned[ident][1]['number']):
                raise ValueError("Cannot assign an explicit new identifier")
        if ident not in assigned:
            # One representative per class, independent of input row order.
            pending[ident] = min(pending.get(ident, (key, seed)), (key, seed))
    for ident, (key, seed) in sorted(pending.items(), key=lambda item: item[1][0]):
        g = ident[0]
        last[g] += 1
        assigned[ident] = (key, dict(genus=str(g), number=str(last[g]), seed=seed))
    return [row for key, row in sorted(assigned.values(), key=lambda item: item[0])]


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('previous', type=Path)
    parser.add_argument('additions', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if not __debug__:
        parser.error("Use Python without -O to validate lattice computations")
    with args.previous.open(encoding='utf-8-sig', newline='') as old, \
            args.additions.open(encoding='utf-8-sig', newline='') as new:
        rows = extend(csv.DictReader(old), csv.DictReader(new))
    with args.output.open('x', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=['genus', 'number', 'seed'])
        writer.writeheader()
        writer.writerows(rows)
