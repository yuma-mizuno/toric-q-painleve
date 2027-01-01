"""Recompute all web catalogue JSON files from data/seeds.csv.

Standard library only (Python >= 3.10). Works for any genus g >= 1 without
hardcoded genus limits or class counts.

Usage:
    python scripts/build_data.py
    python scripts/build_data.py --seeds path/to/seeds.csv --out path/to/out
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import sys
import time
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from math import atan2, gcd, isqrt, tau
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from lattice import (  # noqa: E402
    det,
    determinant,
    dot,
    dynkin,
    dynkin_from_basis,
    exceptional,
    geometry,
    kernel,
    quotient_by_radical,
    root_sort_key,
    short_basis,
)
from numbering import identity, labelled  # noqa: E402

ROOT = SCRIPTS_DIR.parent
DEFAULT_SEEDS = ROOT / "data" / "seeds.csv"
DEFAULT_OUT = ROOT / "public" / "data"

# Unimodular SL(2, Z) basis-change candidates modulo 90-degree rotations
DISPLAY_BASES = [
    (a, b, c, d)
    for a in range(13)
    for b in range(13)
    for c in range(-12, 13)
    for d in range(-12, 13)
    if a * d - b * c == 1
]


def sublattice_orthogonal(basis: list[list[int]], forms: list[tuple[int, ...]]):
    """Integral orthogonal complement of forms inside span(basis)."""
    B = [list(v) for v in basis]
    for f in forms:
        while True:
            vals = [dot(f, b) for b in B]
            nz = [j for j, v in enumerate(vals) if v]
            if not nz:
                break
            j = min(nz, key=lambda idx: abs(vals[idx]))
            if len(nz) == 1:
                B.pop(j)
                break
            for i, v in enumerate(vals):
                if i != j and v:
                    q = v // vals[j]
                    B[i] = [a - q * b for a, b in zip(B[i], B[j])]
    return [[-dot(x, y) for y in B] for x in B], B


def choose_display_basis(seed: list[tuple[int, int, int]]) -> list[int]:
    """Select an SL(2, Z) visual basis that widens minimal ray gaps and keeps norms small."""
    dirs = sorted({(a, b) for a, b, _ in seed})

    def score(t: tuple[int, int, int, int]):
        a, b, c, d = t
        vecs = [(a * x + b * y, c * x + d * y) for x, y in dirs]
        angles = sorted(atan2(y, x) for x, y in vecs)
        gap = min(u - v for u, v in zip(angles[1:] + [angles[0] + tau], angles))
        size = sum(x * x + y * y for x, y in vecs) / len(vecs)
        return (min(gap, 1.3) - 0.013 * size + (0.12 if t == (1, 0, 0, 1) else 0.0), gap, -size)

    best = max(DISPLAY_BASES, key=score)
    a, b, c, d = best
    rots = (best, (c, d, -a, -b), (-a, -b, -c, -d), (-c, -d, a, b))
    chosen = min(rots, key=lambda u: sum(abs(x - y) for x, y in zip(u, (1, 0, 0, 1))))
    return list(chosen)


def format_L(L: list[int] | tuple[int, ...]) -> str:
    if not L:
        return ""
    head = str(L[0])
    tail = list(L[1:])
    if not tail:
        return head
    runs: list[str] = []
    i = 0
    while i < len(tail):
        val = tail[i]
        j = i + 1
        while j < len(tail) and tail[j] == val:
            j += 1
        count = j - i
        runs.append(f"{val}^{{{count}}}" if count > 1 else str(val))
        i = j
    return f"{head}; " + ", ".join(runs)


def _process_chunk(rows: list[dict[str, str]]):
    out = []
    for row in rows:
        g = int(row.get("genus", 1))
        seed = [tuple(map(int, a.split())) for a in row["seed"].split("|")]
        assert g >= 1, f"Invalid genus {g} for {row['id']}"
        assert g > 1 or gcd(*(a[2] for a in seed)) == 1
        q_euler = sum(d * d for _, _, d in seed) - sum(
            det(x, y) * x[2] * y[2]
            for i, x in enumerate(seed)
            for y in seed[i + 1 :]
        )
        assert q_euler == 2 - 2 * g, f"Genus mismatch for {row['id']}"

        L, C = geometry(seed, g)
        n = len(C)
        assert all(dot(c, c) <= -2 for c in C) or n == 1
        assert all(
            dot(a, b) == ((i - j) % n == 1) + ((j - i) % n == 1)
            for i, a in enumerate(C)
            for j, b in enumerate(C)
            if i < j
        )
        s = gcd(*(det(x, y) for x in seed for y in seed))

        if g == 1:
            assert L == (3,) + (1,) * 9 and all(dot(L, x) == 0 for x in C)
            assert [dot(c, c) for c in C] == ([-2] * n if n > 1 else [0])
            _, B_raw = kernel(C)
            B = quotient_by_radical(B_raw, L)
            G, B = short_basis(B) if B else ([], [])
            rk, disc = len(G), (determinant(G) if G else 1)
            typ, roots = dynkin_from_basis(G, B)
            Q = [[-dot(u, v) for v in roots] for u in roots]
            T, U = sublattice_orthogonal(B, roots)
            before = determinant(T) if T else 1
            T, U = short_basis(U) if U else ([], [])
            assert (determinant(T) if T else 1) == before
            assert len(T) + len(Q) == rk
            assert all(dot(x, y) == 0 for x in U for y in roots)
            detT = determinant(T) if T else 1
            detQ = determinant(Q) if Q else 1
            glue = isqrt(detQ * detT // disc)
            assert glue >= 1 and glue**2 * disc == detQ * detT
        else:
            G, B = kernel([L] + C)
            rk, disc = len(G), (determinant(G) if G else 1)
            typ, roots = dynkin(L, C, g)
            Q = [[-dot(u, v) for v in roots] for u in roots]
            T, U = kernel([L] + C + roots)
            before = determinant(T) if T else 1
            T, U = short_basis(U) if U else ([], [])
            assert (determinant(T) if T else 1) == before
            assert len(T) + len(Q) == rk
            assert all(dot(x, y) == 0 for x in U for y in roots)
            detT = determinant(T) if T else 1
            detQ = determinant(Q) if Q else 1
            glue = isqrt(detQ * detT // disc)
            assert glue >= 1 and glue**2 * disc == detQ * detT

        assert rk == len(seed) - 3

        counts = [0] * n
        if g > 1:
            for x in exceptional(L, g):
                hit = -1
                for idx, c in enumerate(C):
                    d = dot(x, c)
                    if d < 0 or (d > 0 and (d != 1 or hit != -1)):
                        hit = -2
                        break
                    if d == 1:
                        hit = idx
                if hit >= 0:
                    counts[hit] += 1
                elif hit == -1:
                    raise AssertionError("Exceptional curve with D.E = 1 had zero hits")
            cycle_pairs = [(dot(c, c), k) for c, k in zip(C, counts)]
            b_sq, e_cnt = min(
                tuple(zip(*(z[i:] + z[:i])))
                for z in (cycle_pairs, cycle_pairs[::-1])
                for i in range(n)
            )
        else:
            b_sq, e_cnt = tuple(dot(c, c) for c in C), (0,) * n

        L_key = (-L[0], tuple(-x for x in L[1:]))
        key = (g, len(L), L_key, -len(seed), s, root_sort_key(typ, len(roots)), disc, b_sq, e_cnt)

        perm = next(
            p
            for i in range(n)
            for step in (1, -1)
            if (p := [(i + j * step) % n for j in range(n)])
            and tuple(dot(C[k], C[k]) for k in p) == b_sq
            and tuple(counts[k] for k in p) == e_cnt
        )

        tag = row["id"]
        ident = identity(g, L, C, s)
        sort_key = key + (ident,)

        mat_record = {
            "L": list(L),
            "C": [C[k] for k in perm],
            "R_gram": G,
            "R_basis": B,
            "simple_roots": [list(r) for r in roots],
            "Q_gram": Q,
            "T_basis": U,
            "T_gram": T,
        }
        entry = {
            "id": tag,
            "g": g,
            "rho": len(L),
            "n": n,
            "m": len(seed),
            "s": s,
            "sq": list(b_sq),
            "cnt": list(e_cnt),
            "roots": typ,
            "rkR": rk,
            "detR": disc,
            "rkQ": len(Q),
            "rkT": len(T),
            "detT": detT,
            "h": glue,
            "L": list(L),
            "Ltex": format_L(L),
            "seed": [list(v) for v in seed],
            "disp": choose_display_basis(seed),
        }
        out.append((sort_key, entry, mat_record))
    return out


def build_catalogue(seeds_path: Path, out_dir: Path, workers: int | None = None) -> None:
    if not __debug__:
        raise RuntimeError("Run Python without -O so all mathematical assertions are checked.")
    t0 = time.perf_counter()
    with seeds_path.open("r", encoding="utf-8-sig", newline="") as f:
        raw_rows = list(csv.DictReader(f))

    labelled_rows = list(labelled(raw_rows))
    n_workers = workers if workers is not None else max(1, os.cpu_count() or 1)

    records = []
    matrices_all: dict[str, dict] = {}

    if n_workers <= 1 or len(labelled_rows) < 200:
        chunks = [labelled_rows]
        results = [_process_chunk(chunks[0])]
    else:
        chunk_size = max(50, min(200, len(labelled_rows) // (n_workers * 3) + 1))
        chunks = [labelled_rows[i : i + chunk_size] for i in range(0, len(labelled_rows), chunk_size)]
        with ProcessPoolExecutor(max_workers=n_workers) as pool:
            results = list(pool.map(_process_chunk, chunks))

    for chunk_out in results:
        for sort_key, entry, mat_record in chunk_out:
            tag = entry["id"]
            assert tag not in matrices_all, f"Duplicate id {tag}"
            matrices_all[tag] = mat_record
            records.append((sort_key, entry))

    records.sort(key=lambda item: item[0])
    idents = [item[0][-1] for item in records]
    assert len(set(idents)) == len(idents), "Duplicate mutation classes detected!"

    entries = [item[1] for item in records]
    entries_by_genus: dict[int, list[dict]] = defaultdict(list)
    matrices_by_genus: dict[int, dict[str, dict]] = defaultdict(dict)
    for e in entries:
        entries_by_genus[e["g"]].append(e)
        matrices_by_genus[e["g"]][e["id"]] = matrices_all[e["id"]]

    out_dir.mkdir(parents=True, exist_ok=True)
    for old_file in (
        list(out_dir.glob("matrices-g*.json"))
        + list(out_dir.glob("catalogue-g*.json"))
        + [out_dir / "catalogue.json", out_dir / "catalogue-meta.json"]
    ):
        if old_file.exists():
            old_file.unlink()

    genera = sorted(entries_by_genus)
    meta = {
        "genera": genera,
        "total": len(entries),
        "counts": {str(g): len(entries_by_genus[g]) for g in genera},
        "firstId": {str(g): entries_by_genus[g][0]["id"] for g in genera},
        "lastId": {str(g): entries_by_genus[g][-1]["id"] for g in genera},
        "rhoOptions": {
            "ALL": sorted({e["rho"] for e in entries}),
            **{str(g): sorted({e["rho"] for e in entries_by_genus[g]}) for g in genera},
        },
        "rkROptions": {
            "ALL": sorted({e["rkR"] for e in entries}),
            **{str(g): sorted({e["rkR"] for e in entries_by_genus[g]}) for g in genera},
        },
        "indexOptions": {
            "ALL": sorted({e["s"] for e in entries}),
            **{str(g): sorted({e["s"] for e in entries_by_genus[g]}) for g in genera},
        },
    }

    meta_path = out_dir / "catalogue-meta.json"
    meta_path.write_text(
        json.dumps(meta, separators=(",", ":"), ensure_ascii=False),
        encoding="utf-8",
    )
    elapsed = time.perf_counter() - t0
    print(f"Wrote {len(entries):,} classes across g={genera[0]}..{genera[-1]} -> {meta_path.name} ({meta_path.stat().st_size:,} bytes) in {elapsed:.1f}s")
    for g in genera:
        cp = out_dir / f"catalogue-g{g}.json"
        cp.write_text(
            json.dumps(entries_by_genus[g], separators=(",", ":"), ensure_ascii=False),
            encoding="utf-8",
        )
        mp = out_dir / f"matrices-g{g}.json"
        mp.write_text(
            json.dumps(matrices_by_genus[g], separators=(",", ":"), ensure_ascii=False),
            encoding="utf-8",
        )
        print(
            f"  g={g}: {len(entries_by_genus[g]):6,} classes -> "
            f"{cp.name} ({cp.stat().st_size:,} B), {mp.name} ({mp.stat().st_size:,} B)"
        )


def main() -> None:
    if not __debug__:
        raise SystemExit("Error: run Python without -O so all mathematical assertions are checked.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seeds", type=Path, default=DEFAULT_SEEDS, help="Path to seeds.csv")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="Output directory for JSON files")
    parser.add_argument("--workers", type=int, default=None, help="Worker process count")
    args = parser.parse_args()
    build_catalogue(args.seeds, args.out, workers=args.workers)


if __name__ == "__main__":
    main()
