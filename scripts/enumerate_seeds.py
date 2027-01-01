"""Enumerate all totally positive weighted toric seed mutation classes for g >= 2.

Standard library only (Python >= 3.10). Uses the finite reduced-marking and
boundary-cycle enumeration together with boundary node blowup / toric-model
reconstruction, then extends data/seeds.csv via numbering.extend so all prior
numbers are preserved and new classes are numbered deterministically.

Usage:
    python scripts/enumerate_seeds.py 6 7
    python scripts/enumerate_seeds.py 6 --dry-run
"""
from __future__ import annotations

import argparse
import csv
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from functools import cmp_to_key, lru_cache
from itertools import combinations
from math import isqrt
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from lattice import dot, geometry  # noqa: E402
from numbering import angle, extend, reduced_cycle  # noqa: E402

ROOT = SCRIPTS_DIR.parent
DEFAULT_SEEDS = ROOT / "data" / "seeds.csv"


def markings(g: int):
    """Enumerate all reduced markings L = (a; m_1, ..., m_r) of genus g >= 2."""
    def parts(total: int, squares: int, bound: int):
        if total == squares == 0:
            yield ()
        if not (total <= squares <= total * bound):
            return
        for x in range(1, min(total, isqrt(squares), bound) + 1):
            for tail in parts(total - x, squares - x * x, x):
                yield (x,) + tail

    for a in range(3, 3 * (2 * g - 1) + 1):
        for u in range(1, a):
            for v in range(1, min(u, a - u - 1) + 1):
                for tail in parts(3 * a - u - v, a * a - (2 * g - 2) - u * u - v * v, min(v, a - u - v)):
                    yield (a, u, v) + tail


def components(L: tuple[int, ...]):
    """Enumerate x in L^perp with D.x = -b and x^2 = -2-b."""
    s = dot(L, L)
    norm = [sum(x * x for x in L[i:]) for i in range(len(L) + 1)]
    weights = [sum(L[i:]) for i in range(len(L) + 1)]

    def extend_vec(x: tuple[int, ...], total: int, squares: int, weighted: int):
        i = len(x)
        n = len(L) - i
        if not n:
            if total == squares == weighted == 0:
                yield x
            return
        w, v = weights[i], norm[i]
        if total * total > n * squares or weighted * weighted > v * squares:
            return
        if v * total * total - 2 * w * total * weighted + n * weighted * weighted > squares * (n * v - w * w):
            return
        for t in range(-isqrt(squares), isqrt(squares) + 1):
            yield from extend_vec(x + (t,), total - t, squares - t * t, weighted - t * L[i])

    for b in range(len(L) - 9):
        bound = isqrt(norm[1] * (b + 2) // s)
        for u in range(-bound, bound + 1):
            for x in extend_vec((u,), 3 * u + b, u * u + 2 + b, L[0] * u):
                yield b, x


def cycles(L: tuple[int, ...]):
    """Enumerate all canonical reduced boundary cycles for a reduced marking L."""
    D = (3,) + (1,) * (len(L) - 1)
    candidates = tuple(components(L))
    result = {(D,)}
    ties = tuple(i for i in range(1, len(L) - 1) if L[i] == L[i + 1])
    wall = L[0] == sum(L[1:4])

    @lru_cache(None)
    def choices(cur_ties: tuple[int, ...], cur_wall: bool):
        return [
            (b, x)
            for b, x in candidates
            if all(x[i] >= x[i + 1] for i in cur_ties)
            and (not cur_wall or x[0] >= sum(x[1:4]))
        ]

    def search(chain, rest, budget: int, cur_ties: tuple[int, ...], cur_wall: bool):
        if chain:
            result.add(reduced_cycle(L, chain + (rest,)))
        if len(chain) == len(L) - 2:
            return
        for b, x in choices(cur_ties, cur_wall):
            if b > budget or (not chain and b == 0):
                continue
            if chain and (dot(x, chain[-1]) != 1 or any(dot(x, y) for y in chain[:-1])):
                continue
            search(
                chain + (x,),
                tuple(a - t for a, t in zip(rest, x)),
                budget - b,
                tuple(i for i in cur_ties if x[i] == x[i + 1]),
                cur_wall and x[0] == sum(x[1:4]),
            )

    search((), D, -dot(D, D), ties, wall)
    choices.cache_clear()
    return result


def subdivisions(L: tuple[int, ...], C, steps: int):
    """Blow up successive boundary nodes, counting both branches of a loop."""
    if steps == 0:
        yield L, C
        return
    E = (0,) * len(L) + (-1,)
    for i in range(len(C)):
        j = (i + 1) % len(C)
        rows = [x + (int(k == i) + int(k == j),) for k, x in enumerate(C)]
        rows.insert(i + 1, E)
        yield from subdivisions(L + (0,), rows, steps - 1)


def exceptional_classes(r: int):
    for i in range(1, r + 1):
        yield (0,) + (0,) * (i - 1) + (-1,) + (0,) * (r - i)
    for i, j in combinations(range(1, r + 1), 2):
        yield (1,) + tuple(int(k in (i, j)) for k in range(1, r + 1))


def try_fan(L: tuple[int, ...], C):
    """Undo internal blowups numerically and require a smooth complete fan."""
    if len(C) < 3:
        return None
    chosen, positions = [], []
    r = len(L) - 1
    for e in exceptional_classes(r):
        if dot(L, e) <= 0 or any(dot(e, y) for y in chosen):
            continue
        hits = [dot(e, x) for x in C]
        if min(hits) < 0:
            continue
        assert sum(hits) == 1
        chosen.append(e)
        positions.append(hits.index(1))
        if len(chosen) == r + 3 - len(C):
            break
    else:
        return None
    rays = [(1, 0), (0, 1)]
    for i in [*range(1, len(C)), 0]:
        b = dot(C[i], C[i]) + positions.count(i)
        rays.append(tuple(-x - b * y for x, y in zip(rays[-2], rays[-1])))
    if rays[-2:] != rays[:2]:
        return None
    if sum(u[1] < 0 <= v[1] for u, v in zip(rays, rays[1:])) != 1:
        return None
    return [(*rays[i], dot(L, e)) for i, e in zip(positions, chosen)]


def representative(L: tuple[int, ...], C, max_steps: int = 4):
    for steps in range(max_steps + 1):
        for P, rows in subdivisions(L, C, steps):
            seed = try_fan(P, rows)
            if seed:
                return steps, seed
    raise AssertionError(f"Failed to construct toric model within {max_steps} node blowups for L={L}, n={len(C)}")


def _solve_marking(task: tuple[int, tuple[int, ...], int]):
    g, L, max_steps = task
    t0 = time.perf_counter()
    forms = sorted(cycles(L))
    out_rows = []
    step_counts = [0] * (max_steps + 1)
    for C in forms:
        steps, seed = representative(L, C, max_steps=max_steps)
        step_counts[steps] += 1
        seed.sort(key=cmp_to_key(angle))
        assert sum(x * d for x, _, d in seed) == 0 and sum(y * d for _, y, d in seed) == 0, (g, L, seed)
        # Verify the constructed seed reproduces (L, C) exactly
        L2, C2 = geometry(seed, g)
        assert L2 == L and reduced_cycle(L2, C2) == C, (g, L, C)
        seed_str = " | ".join(" ".join(map(str, v)) for v in seed)
        out_rows.append({"genus": str(g), "seed": seed_str})
    elapsed = time.perf_counter() - t0
    return g, L, out_rows, step_counts, elapsed


def enumerate_genera(genera: list[int], max_steps: int = 4, workers: int | None = None) -> list[dict[str, str]]:
    tasks = [(g, L, max_steps) for g in genera for L in markings(g)]
    all_rows: list[dict[str, str]] = []
    per_genus: dict[int, int] = {g: 0 for g in genera}
    n_workers = workers or max(1, min(os.cpu_count() or 1, len(tasks)))
    with ProcessPoolExecutor(max_workers=n_workers) as pool:
        for g, L, rows, step_counts, elapsed in pool.map(_solve_marking, tasks):
            per_genus[g] += len(rows)
            all_rows.extend(rows)
            print(
                f"g={g} rho={len(L):2d} L={L[:4]}... -> {len(rows):5d} classes "
                f"steps={step_counts} ({elapsed:.2f}s)",
                flush=True,
            )
    for g in genera:
        print(f"Total g={g}: {per_genus[g]:,} classes", flush=True)
    return all_rows


def main() -> None:
    assert __debug__, "Run Python without -O so all mathematical assertions are checked."
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("genera", type=int, nargs="+", help="Genera g >= 2 to enumerate")
    parser.add_argument("--seeds", type=Path, default=DEFAULT_SEEDS, help="Path to existing seeds.csv")
    parser.add_argument("--out", type=Path, default=None, help="Output CSV path (defaults to --seeds)")
    parser.add_argument("--max-steps", type=int, default=4, help="Maximum boundary node blowups")
    parser.add_argument("--workers", type=int, default=None, help="Worker process count")
    parser.add_argument("--dry-run", action="store_true", help="Enumerate and verify without writing seeds.csv")
    args = parser.parse_args()
    if any(g < 2 for g in args.genera):
        parser.error("Only g >= 2 is supported by markings/cycles enumeration (g = 1 is the 10-class table).")

    t0 = time.perf_counter()
    additions = enumerate_genera(args.genera, max_steps=args.max_steps, workers=args.workers)
    if args.dry_run:
        print(f"Dry run complete: {len(additions):,} classes in {time.perf_counter() - t0:.1f}s")
        return

    t1 = time.perf_counter()
    print(f"Registering {len(additions):,} classes with numbering.extend...", flush=True)
    with args.seeds.open("r", encoding="utf-8-sig", newline="") as f:
        previous = list(csv.DictReader(f))
    merged = extend(previous, additions, workers=args.workers)
    print(f"Registration finished in {time.perf_counter() - t1:.1f}s", flush=True)
    out_path = args.out or args.seeds
    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = out_path.with_suffix(".csv.tmp")
    with tmp.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=["genus", "number", "seed"])
        writer.writeheader()
        writer.writerows(merged)
    tmp.replace(out_path)
    print(
        f"Updated {out_path}: {len(previous):,} -> {len(merged):,} classes "
        f"in {time.perf_counter() - t0:.1f}s",
        flush=True,
    )


if __name__ == "__main__":
    main()
