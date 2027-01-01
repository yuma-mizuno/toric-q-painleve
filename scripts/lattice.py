"""Construct and order the marked Picard data of the supplied seeds."""
from fractions import Fraction
from functools import lru_cache
from math import ceil, floor, gcd, isqrt, sqrt
import re


def det(u, v):
    return u[0]*v[1] - u[1]*v[0]


def dot(x, y):
    return x[0]*y[0] - sum(a*b for a, b in zip(x[1:], y[1:]))


def geometry(seed, g):
    # The input is already cyclically sorted. Take the support function of
    # the polygon, then express its divisor in the total-transform basis.
    vertices = [(0, 0)]
    for a, b, d in seed:
        assert d > 0 and gcd(a, b) == 1
        x, y = vertices[-1]
        vertices.append((x+a*d, y+b*d))
    assert vertices[-1] == (0, 0)

    def h(u):
        return -min(det(u, z) for z in vertices)

    fan = [(1, 0), (0, 1), (-1, -1)]
    L = [sum(map(h, fan))]
    C = [[1], [1], [1]]
    for a, b, _ in seed:
        u = a, b
        while u not in fan:
            i = next(i for i, v in enumerate(fan)
                     if det(v, u) > 0 and det(u, fan[(i+1) % len(fan)]) > 0)
            j = (i+1) % len(fan)
            w = tuple(x+y for x, y in zip(fan[i], fan[j]))
            L.append(h(fan[i])+h(fan[j])-h(w))
            for k, c in enumerate(C):
                c.append(int(k in (i, j)))
            C.insert(i+1, [0]*(len(L)-1)+[-1])
            fan.insert(i+1, w)
    for a, b, d in seed:
        L.append(d)
        for u, c in zip(fan, C):
            c.append(int(u == (a, b)))
    assert dot(L, L) == 2*g-2 and all(dot(L, c) == 0 for c in C)

    # Pull back the cycle after each corner contraction.
    while len(C) > 1:
        i = next((i for i, c in enumerate(C) if dot(c, c) == -1), None)
        if i is None:
            break
        e = C.pop(i)
        for j, c in enumerate(C):
            t = dot(c, e)
            C[j] = [a+t*b for a, b in zip(c, e)]

    # Simultaneous plane reduction of L and the component classes.
    while True:
        order = [0]+sorted(range(1, len(L)), key=L.__getitem__, reverse=True)
        L, *C = [[v[i] for i in order] for v in [L]+C]
        if L[0] >= sum(L[1:4]):
            break
        for v in [L]+C:
            inc = v[0]-sum(v[1:4])
            for i in range(4):
                v[i] += inc
    rho = len(seed)+len(C)-2
    assert min(L[:rho]) > 0 and not any(L[rho:])
    assert all(not any(c[rho:]) for c in C)
    C = [c[:rho] for c in C]
    assert list(map(sum, zip(*C))) == [3]+[1]*(rho-1)
    return tuple(L[:rho]), C


@lru_cache(None)
def exceptional(L, g, roots=False):
    # E = aH - sum t_i E_i. D.E=1, E^2=-1, L.E=k imply
    # sum t_i=3a-1, sum t_i^2=a^2+1, sum m_i t_i=na-k.
    n, s = L[0], 2*g-2
    r = len(L)-1
    w = [sum(L[j:]) for j in range(r+2)]
    v = [sum(t*t for t in L[j:]) for j in range(r+2)]

    def extend(x, p, q, t):
        j = len(x)
        l = r+1-j
        if not l:
            if p == q == t == 0:
                yield x
            return
        if p*p > l*q or t*t > v[j]*q:
            return
        # Gram determinant of (ones, remaining weights, remaining coefficients).
        if v[j]*p*p - 2*w[j]*p*t + l*t*t > q*(v[j]*l-w[j]**2):
            return
        for b in range(-isqrt(q), isqrt(q)+1):
            yield from extend(x+(b,), p-b, q-b*b, t-b*L[j])

    result = []
    # For roots use D.E=L.E=0 and E^2=-2 instead.
    h, degree = (2, 0) if roots else (1, 1)
    for k in ([0] if roots else range(1, g)):
        # Cauchy gives (na-k)^2 <= (n^2-s)(a^2+1).
        bound = (n*k + isqrt((n*n-s)*(k*k+s*h)))//s
        for a in range(-bound, bound+1):
            result.extend(extend((a,), 3*a-degree, a*a+h, n*a-k))
    return result


def kernel(forms):
    """Integral orthogonal complement by unimodular Euclidean operations."""
    basis = [list(v) for v in zip(*[[int(i == j) for i in range(len(forms[0]))]
                                     for j in range(len(forms[0]))])]
    for f in forms:
        while True:
            vals = [dot(f, b) for b in basis]
            j = min((j for j, v in enumerate(vals) if v), key=lambda j: abs(vals[j]))
            if sum(v != 0 for v in vals) == 1:
                basis.pop(j)
                break
            for i, v in enumerate(vals):
                if i != j and v:
                    q = v//vals[j]
                    basis[i] = [a-q*b for a, b in zip(basis[i], basis[j])]
    return [[-dot(x, y) for y in basis] for x in basis], basis


def short_basis(basis):
    """Use integral basis operations that strictly decrease the sum of norms."""
    basis = list(basis)
    while True:
        basis.sort(key=lambda u: -dot(u, u))
        changed = False
        for i, u in enumerate(basis):
            for j in range(i+1, len(basis)):
                v = basis[j]
                k = (2*(-dot(u, v))-dot(u, u))//(-2*dot(u, u))
                w = [x-k*y for x, y in zip(v, u)]
                if dot(w, w) > dot(v, v):
                    basis[j] = w
                    changed = True
        if not changed:
            return [[-dot(x, y) for y in basis] for x in basis], basis


def determinant(G):
    H = [r[:] for r in G]
    last = 1
    for i, row in enumerate(H):
        assert row[i] > 0
        for r in H[i+1:]:
            for j in range(i+1, len(H)):
                num = row[i]*r[j] - r[i]*row[j]
                assert num % last == 0
                r[j] = num//last
        last = row[i]
    return last


def quotient_by_radical(basis, rad):
    """Drop primitive vector rad from Z-basis via unimodular operations."""
    m = len(basis)
    dim = len(rad)
    M = [[Fraction(basis[j][i]) for j in range(m)] + [Fraction(rad[i])] for i in range(dim)]
    r = 0
    for col in range(m):
        p = next((i for i in range(r, dim) if M[i][col] != 0), None)
        if p is None:
            continue
        M[r], M[p] = M[p], M[r]
        val = M[r][col]
        M[r] = [x / val for x in M[r]]
        for i in range(dim):
            if i != r and M[i][col] != 0:
                fac = M[i][col]
                M[i] = [M[i][j] - fac * M[r][j] for j in range(m + 1)]
        r += 1
    c = [int(M[i][m]) for i in range(m)]
    assert [sum(c[j] * basis[j][i] for j in range(m)) for i in range(dim)] == list(rad)
    B = [list(v) for v in basis]
    while sum(x != 0 for x in c) > 1:
        j = min((j for j, v in enumerate(c) if v), key=lambda j: abs(c[j]))
        for i in range(m):
            if i != j and c[i]:
                q = c[i] // c[j]
                c[i] -= q * c[j]
                B[j] = [a + q * b for a, b in zip(B[j], B[i])]
    idx = next(i for i, v in enumerate(c) if v)
    assert abs(c[idx]) == 1
    B.pop(idx)
    return B


def classify_roots(positive):
    simple = positive - {tuple(i + j for i, j in zip(a, b)) for a in positive for b in positive}
    adj = {a: {b for b in simple if dot(a, b) == 1} for a in simple}
    types = []
    left = simple.copy()
    while left:
        comp = {min(left)}
        while diff := set.union(*(adj[a] for a in comp)) - comp:
            comp |= diff
        left -= comp
        forks = [a for a in comp if len(adj[a]) == 3]
        n, name = len(comp), 'A'
        if forks:
            f, = forks
            arms = []
            for v in adj[f]:
                prev, h = f, 1
                while adj[v] - {prev}:
                    prev, v = v, next(iter(adj[v] - {prev}))
                    h += 1
                arms.append(h)
            name = 'D' if sorted(arms)[:2] == [1, 1] else 'E'
        types.append((name, n))
    assert 2 * len(positive) == sum(n * (n + 1) if t == 'A' else 2 * n * (n - 1) if t == 'D'
                                    else {6: 72, 7: 126, 8: 240}[n] for t, n in types)
    tmap = {'E': 0, 'D': 1, 'A': 2}
    return ('+'.join(t + str(n) for t, n in sorted(types, key=lambda x: (-x[1], tmap[x[0]]))) or '0'), sorted(simple)


def dynkin(L, C, g):
    positive = {a for a in exceptional(L, g, True)
                if a > (0,)*len(a) and all(dot(a, c) == 0 for c in C)}
    return classify_roots(positive)


def dynkin_from_basis(G, basis):
    """Find all norm-2 roots in positive-definite lattice (G, basis) and classify."""
    n_b = len(basis)
    if n_b == 0:
        return '0', []
    R_c = [[0.0] * n_b for _ in range(n_b)]
    for i in range(n_b):
        for j in range(i, n_b):
            s = G[i][j] - sum(R_c[t][i] * R_c[t][j] for t in range(i))
            R_c[i][j] = sqrt(s) if i == j else s / R_c[i][i]
    v = [0] * n_b
    positive_coords = []

    def dfs(i, rem):
        if i < 0:
            if sum(v[a] * G[a][b] * v[b] for a in range(n_b) for b in range(n_b)) == 2:
                if tuple(v) > (0,) * n_b:
                    positive_coords.append(tuple(v))
            return
        off = sum(R_c[i][j] * v[j] for j in range(i + 1, n_b))
        rad = sqrt(max(0.0, rem + 1e-9)) / R_c[i][i]
        for x in range(ceil(-off / R_c[i][i] - rad - 1e-9), floor(-off / R_c[i][i] + rad + 1e-9) + 1):
            v[i] = x
            nv = R_c[i][i] * x + off
            if nv * nv <= rem + 1e-6:
                dfs(i - 1, rem - nv * nv)

    dfs(n_b - 1, 2.0)
    dim = len(basis[0])
    coord_to_vec = {c: tuple(sum(c[j] * basis[j][i] for j in range(n_b)) for i in range(dim))
                    for c in positive_coords}
    pos_set = set(positive_coords)
    simple_coords = sorted(pos_set - {tuple(a[k] + b[k] for k in range(n_b))
                                      for a in pos_set for b in pos_set})
    simple = [coord_to_vec[c] for c in simple_coords]
    adj = {a: {b for b in simple if dot(a, b) == 1} for a in simple}
    types = []
    left = set(simple)
    while left:
        comp = {min(left)}
        while diff := set.union(*(adj[a] for a in comp)) - comp:
            comp |= diff
        left -= comp
        forks = [a for a in comp if len(adj[a]) == 3]
        n, name = len(comp), 'A'
        if forks:
            f, = forks
            arms = []
            for u in adj[f]:
                prev, h = f, 1
                while adj[u] - {prev}:
                    prev, u = u, next(iter(adj[u] - {prev}))
                    h += 1
                arms.append(h)
            name = 'D' if sorted(arms)[:2] == [1, 1] else 'E'
        types.append((name, n))
    assert 2 * len(pos_set) == sum(n * (n + 1) if t == 'A' else 2 * n * (n - 1) if t == 'D'
                                   else {6: 72, 7: 126, 8: 240}[n] for t, n in types)
    tmap = {'E': 0, 'D': 1, 'A': 2}
    return ('+'.join(t + str(n) for t, n in sorted(types, key=lambda x: (-x[1], tmap[x[0]]))) or '0'), sorted(simple)


def root_sort_key(typ, rank_Q):
    """Order root systems by descending total rank, then components by rank desc and E > D > A."""
    if typ == '0':
        return (0, ())
    tmap = {'E': 0, 'D': 1, 'A': 2}
    parsed = sorted(
        (-int(m.group(2)), tmap[m.group(1)])
        for tok in typ.split('+')
        if (m := re.fullmatch(r'([ADE])(\d+)', tok))
    )
    return (-rank_Q, tuple(parsed))


def boundary_cycle(L, C, g):
    """Return lexicographically minimal ((D_j^2), (e_j)) over dihedral symmetries."""
    if g == 1:
        return tuple(dot(c, c) for c in C), (0,)*len(C)
    counts = [0]*len(C)
    for e in exceptional(L, g):
        hit = -1
        for idx, c in enumerate(C):
            d = dot(e, c)
            if d < 0 or (d > 0 and (d != 1 or hit != -1)):
                hit = -2
                break
            if d == 1:
                hit = idx
        if hit >= 0:
            counts[hit] += 1
        elif hit == -1:
            raise AssertionError("Exceptional curve with D.E = 1 had zero hits")
    cycle = [(dot(c, c), k) for c, k in zip(C, counts)]
    return min(tuple(zip(*(z[i:]+z[:i]))) for z in (cycle, cycle[::-1])
               for i in range(len(z)))


def ordering(row, model=None, sym=None):
    """Symmetry-first catalogue sort key: rho, -L, -m, s, Phi, det R, (D_j^2), (e_j)."""
    g = int(row['genus'])
    seed = [tuple(map(int, item.split())) for item in row['seed'].split('|')]
    index = gcd(*(det(u, v) for u in seed for v in seed))
    L, C = geometry(seed, g) if model is None else model
    b, t = boundary_cycle(L, C, g)
    if sym is None:
        if g == 1:
            _, B_raw = kernel(C)
            B = quotient_by_radical(B_raw, L)
            G, B = short_basis(B) if B else ([], [])
            disc = determinant(G) if G else 1
            typ, roots = dynkin_from_basis(G, B)
        else:
            G, _ = kernel([L]+C)
            disc = determinant(G) if G else 1
            typ, roots = dynkin(L, C, g)
        rank_Q = len(roots)
    else:
        typ, rank_Q, disc = sym
    L_key = (-L[0], tuple(-x for x in L[1:]))
    return (g, len(L), L_key, -len(seed), index, root_sort_key(typ, rank_Q), disc, b, t)
