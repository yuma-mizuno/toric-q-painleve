"""Enumerate all mutation classes of totally positive weighted seeds for g >= 2.

Standard library only (Python >= 3.10). Uses the finite reduced-marking and
boundary-cycle enumeration together with boundary node blowup / toric-model
reconstruction, then extends data/seeds.csv via numbering.extend so all prior
numbers are preserved and new classes are numbered deterministically.

Usage:
    python scripts/enumerate_seeds.py 6 7
    python scripts/enumerate_seeds.py 6 --dry-run
    python scripts/enumerate_seeds.py --verify
    python scripts/enumerate_seeds.py 2 3 4 5 --verify
"""
from __future__ import annotations

import argparse
import csv
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from functools import cmp_to_key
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


def next_components(
    L: tuple[int, ...],
    ties_set: frozenset[int],
    wall: bool,
    max_b: int,
    min_b: int,
    chain: tuple[tuple[int, ...], ...],
):
    """Enumerate x in L^perp with D.x = -b, x^2 = -2-b, dot(x, chain[-1]) = 1,
    dot(x, chain[:-1]) = 0, honoring active ties, wall, and Cauchy-Schwarz pruning."""
    s = dot(L, L)
    n_len = len(L)
    norm = [sum(x * x for x in L[i:]) for i in range(n_len + 1)]
    weights = [sum(L[i:]) for i in range(n_len + 1)]
    upper_b = min(max_b, n_len - 10)
    if upper_b < min_b:
        return

    tie_prev = [((i - 1) in ties_set) for i in range(n_len)]
    k_c = len(chain)
    c_norms = [[sum(c[t] * c[t] for t in range(i, n_len)) for i in range(n_len + 1)] for c in chain]
    targets = [0] * (k_c - 1) + ([1] if k_c else [])

    def extend_vec(x: tuple[int, ...], total: int, squares: int, weighted: int, needs: list[int]):
        i = len(x)
        rem = n_len - i
        if not rem:
            if total == squares == weighted == 0 and all(nd == 0 for nd in needs):
                yield x
            return
        w, v = weights[i], norm[i]
        if total * total > rem * squares or weighted * weighted > v * squares:
            return
        if v * total * total - 2 * w * total * weighted + rem * weighted * weighted > squares * (rem * v - w * w):
            return
        for idx in range(k_c):
            nd = needs[idx]
            if nd * nd > c_norms[idx][i] * squares:
                return
        lim = isqrt(squares)
        hi = min(lim, x[-1]) if tie_prev[i] else lim
        lo = -lim
        if wall and i == 3:
            hi = min(hi, x[0] - x[1] - x[2])
        if lo > hi:
            return
        if k_c:
            for t in range(lo, hi + 1):
                yield from extend_vec(
                    x + (t,),
                    total - t,
                    squares - t * t,
                    weighted - t * L[i],
                    [needs[idx] - t * chain[idx][i] for idx in range(k_c)],
                )
        else:
            for t in range(lo, hi + 1):
                yield from extend_vec(x + (t,), total - t, squares - t * t, weighted - t * L[i], needs)

    for b in range(min_b, upper_b + 1):
        bound = isqrt(norm[1] * (b + 2) // s)
        for u in range(-bound, bound + 1):
            init_needs = [u * chain[idx][0] - targets[idx] for idx in range(k_c)]
            for x in extend_vec((u,), 3 * u + b, u * u + 2 + b, L[0] * u, init_needs):
                yield b, x


def cycles(L: tuple[int, ...]):
    """Enumerate all canonical reduced boundary cycles for a reduced marking L."""
    D = (3,) + (1,) * (len(L) - 1)
    result = {(D,)}
    ties = tuple(i for i in range(1, len(L) - 1) if L[i] == L[i + 1])
    wall = L[0] == sum(L[1:4])
    max_budget = -dot(D, D)

    def search(chain, rest, budget: int, cur_ties: tuple[int, ...], cur_wall: bool):
        if chain:
            result.add(reduced_cycle(L, chain + (rest,)))
        if len(chain) == len(L) - 2:
            return
        min_b = 0 if chain else 1
        for b, x in next_components(L, frozenset(cur_ties), cur_wall, budget, min_b, chain):
            search(
                chain + (x,),
                tuple(a - t for a, t in zip(rest, x)),
                budget - b,
                tuple(i for i in cur_ties if x[i] == x[i + 1]),
                cur_wall and x[0] == sum(x[1:4]),
            )

    search((), D, max_budget, ties, wall)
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


def _count_marking_cycles(task: tuple[int, tuple[int, ...]]):
    g, L = task
    return g, L, cycles(L)


def _registered_identities_chunk(rows: list[dict[str, str]]):
    out = []
    for row in rows:
        g = int(row["genus"])
        vs = [tuple(map(int, x.split())) for x in row["seed"].split("|")]
        vs.sort(key=cmp_to_key(angle))
        if sum(x * d for x, _, d in vs) or sum(y * d for _, y, d in vs):
            raise AssertionError(f"Unbalanced registered seed: g={g} number={row.get('number')}")
        L, C = geometry(vs, g)
        out.append((g, L, reduced_cycle(L, C), row.get("number")))
    return out


def verify_register(seeds_path: Path, genera: list[int] | None = None, workers: int | None = None) -> None:
    """Re-enumerate all reduced (L, C) for the selected genera and assert exact bijection with seeds.csv."""
    if not __debug__:
        raise RuntimeError("Run Python without -O so all mathematical assertions are checked.")
    t0 = time.perf_counter()
    with seeds_path.open("r", encoding="utf-8-sig", newline="") as f:
        all_rows = list(csv.DictReader(f))
    if not genera:
        genera = sorted({int(r["genus"]) for r in all_rows if int(r["genus"]) >= 2})
    target_set = set(genera)
    target_rows = [r for r in all_rows if int(r["genus"]) in target_set]

    n_workers = workers or max(1, os.cpu_count() or 1)
    enum_tasks = [(g, L) for g in genera for L in markings(g)]
    enumerated: dict[int, set[tuple[tuple[int, ...], tuple]]] = {g: set() for g in genera}
    with ProcessPoolExecutor(max_workers=min(n_workers, max(1, len(enum_tasks)))) as pool:
        for g, L, cs in pool.map(_count_marking_cycles, enum_tasks):
            for C in cs:
                enumerated[g].add((L, C))

    chunk_size = max(50, min(250, len(target_rows) // (n_workers * 3) + 1))
    chunks = [target_rows[i : i + chunk_size] for i in range(0, len(target_rows), chunk_size)]
    registered: dict[int, set[tuple[tuple[int, ...], tuple]]] = {g: set() for g in genera}
    with ProcessPoolExecutor(max_workers=min(n_workers, max(1, len(chunks)))) as pool:
        for chunk_res in pool.map(_registered_identities_chunk, chunks):
            for g, L, C, num in chunk_res:
                key = (L, C)
                if key in registered[g]:
                    raise AssertionError(f"Duplicate registered class in g={g}, number={num}")
                registered[g].add(key)

    total = 0
    for g in genera:
        if enumerated[g] != registered[g]:
            missing = len(enumerated[g] - registered[g])
            extra = len(registered[g] - enumerated[g])
            raise AssertionError(f"Mismatch in genus {g}: missing={missing}, extra={extra}")
        total += len(registered[g])
        print(f"Verified g={g}: {len(registered[g]):,} classes exact match", flush=True)
    print(f"OK: verified {total:,} classes across g={genera} in {time.perf_counter() - t0:.1f}s", flush=True)


def main() -> None:
    if not __debug__:
        raise SystemExit("Error: run Python without -O so all mathematical assertions are checked.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("genera", type=int, nargs="*", help="Genera g >= 2 to enumerate or verify")
    parser.add_argument("--seeds", type=Path, default=DEFAULT_SEEDS, help="Path to existing seeds.csv")
    parser.add_argument("--out", type=Path, default=None, help="Output CSV path (defaults to --seeds)")
    parser.add_argument("--max-steps", type=int, default=4, help="Maximum boundary node blowups")
    parser.add_argument("--workers", type=int, default=None, help="Worker process count")
    parser.add_argument("--dry-run", action="store_true", help="Enumerate and verify without writing seeds.csv")
    parser.add_argument("--verify", action="store_true", help="Re-enumerate and check exact bijection with seeds.csv")
    args = parser.parse_args()
    if any(g < 2 for g in args.genera):
        parser.error("Only g >= 2 is supported by markings/cycles enumeration (g = 1 is the 10-class table).")

    if args.verify:
        verify_register(args.seeds, args.genera or None, workers=args.workers)
        return
    if not args.genera:
        parser.error("Specify one or more genera g >= 2, or pass --verify.")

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
