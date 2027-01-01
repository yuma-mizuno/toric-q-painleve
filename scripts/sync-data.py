"""Sync catalogue.csv, display.csv, and matrices.json into compact web JSON files."""
from __future__ import annotations

import csv
import json
from collections import defaultdict
from pathlib import Path

import sys

ROOT = Path(__file__).resolve().parents[1]
SRC = (
    Path(sys.argv[1]).resolve()
    if len(sys.argv) > 1
    else ROOT.parent / "qPainleve" / "research" / "toric_seed_catalogue"
)
OUT = ROOT / "public" / "data"


def parse_seed(raw: str) -> list[list[int]]:
    out = []
    for part in raw.split("|"):
        b, a, d = map(int, part.strip().split())
        out.append([b, a, d])
    return out


def format_L(L: list[int]) -> str:
    if not L:
        return ""
    head = str(L[0])
    tail = L[1:]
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


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    with (SRC / "display.csv").open("r", encoding="utf-8-sig", newline="") as f:
        display_map: dict[str, list[int]] = {}
        for row in csv.DictReader(f):
            display_map[row["id"]] = [
                int(row["a"]),
                int(row["b"]),
                int(row["c"]),
                int(row["d"]),
            ]

    with (SRC / "matrices.json").open("r", encoding="utf-8-sig") as f:
        matrices: dict[str, dict] = json.load(f)

    entries = []
    matrices_by_genus: dict[int, dict[str, dict]] = defaultdict(dict)

    with (SRC / "catalogue.csv").open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            cid = row["id"]
            g = int(row["genus"])
            seed = parse_seed(row["seed"])
            mat = matrices[cid]
            squares = [int(x) for x in row["squares"].split()]
            counts = [int(x) for x in row["counts"].split()]
            entries.append(
                {
                    "id": cid,
                    "g": g,
                    "rho": int(row["rho"]),
                    "n": int(row["n"]),
                    "m": len(seed),
                    "s": int(row["index"]),
                    "sq": squares,
                    "cnt": counts,
                    "roots": row["roots"],
                    "rkR": int(row["rank_R"]),
                    "detR": int(row["det_R"]),
                    "rkQ": int(row["rank_Q"]),
                    "rkT": int(row["rank_T"]),
                    "detT": int(row["det_T"]),
                    "h": int(row["glue_index"]),
                    "L": mat["L"],
                    "Ltex": format_L(mat["L"]),
                    "seed": seed,
                    "disp": display_map.get(cid, [1, 0, 0, 1]),
                }
            )
            matrices_by_genus[g][cid] = mat

    cat_path = OUT / "catalogue.json"
    cat_path.write_text(
        json.dumps(entries, separators=(",", ":"), ensure_ascii=False),
        encoding="utf-8",
    )
    for g, bucket in sorted(matrices_by_genus.items()):
        p = OUT / f"matrices-g{g}.json"
        p.write_text(
            json.dumps(bucket, separators=(",", ":"), ensure_ascii=False),
            encoding="utf-8",
        )

    print(
        f"Synced {len(entries)} entries -> {cat_path.name} ({cat_path.stat().st_size:,} bytes)"
    )
    for g in sorted(matrices_by_genus):
        p = OUT / f"matrices-g{g}.json"
        print(f"  g={g}: {len(matrices_by_genus[g])} entries ({p.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
