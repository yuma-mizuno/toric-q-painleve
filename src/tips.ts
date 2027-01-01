import type { Lang } from './types';

export type TipKey =
  | 'tipsBtn'
  | 'g'
  | 'L'
  | 'rho'
  | 'm'
  | 'n'
  | 's'
  | 'indices'
  | 'roots'
  | 'rkR'
  | 'detR'
  | 'lattices'
  | 'gramT'
  | 'boundary'
  | 'sq'
  | 'polygon'
  | 'polyArea'
  | 'polyInt'
  | 'charX'
  | 'complement'
  | 'rankR'
  | 'degV'
  | 'vertical'
  | 'moduli'
  | 'origin'
  | 'infinity'
  | 'period'
  | 'det'
  | 'localType'
  | 'hilbert';

const TIPS: Record<TipKey, { en: string; ja: string }> = {
  tipsBtn: {
    en: 'Toggle short hover explanations for mathematical terms and symbols.',
    ja: '数学用語や記号にホバーしたときの簡潔な説明表示を切り替えます.',
  },
  g: {
    en: 'Genus $g = 1 + L^2/2$; expected moduli dimension is $\\dim\\mathcal M_{\\mathrm{dR}} = 2g$.',
    ja: '種数 $g = 1 + L^2/2$. モジュライ空間の予想次元は $\\dim\\mathcal M_{\\mathrm{dR}} = 2g$.',
  },
  L: {
    en: 'Nef divisor class $L = \\pi^* H_\\Delta - \\sum d_i E_i$ in reduced plane basis $(a; m_1,\\dots,m_r)$.',
    ja: '簡約平面基底で表した nef 因子類 $L = aH - \\sum m_j E_j$（スペクトル曲線類）.',
  },
  rho: {
    en: 'Picard number $\\rho = \\operatorname{rk}\\operatorname{Pic}(Y)$ after contracting smooth $(-1)$ boundary curves ($\\rho = m+n-2$ for $g\\ge 2$).',
    ja: '滑らかな $(-1)$ 境界成分を収縮した曲面 $Y$ のピカール数 $\\rho = \\operatorname{rk}\\operatorname{Pic}(Y)$.',
  },
  m: {
    en: 'Number of quiver vertices $m = |I|$ (weighted points blown up on the toric boundary).',
    ja: '箙の頂点数 $m = |I|$（境界上でブローアップする重み付き点の個数）.',
  },
  n: {
    en: 'Number of boundary components $D_1,\\dots,D_n$ remaining after contracting smooth $(-1)$ components.',
    ja: '滑らかな $(-1)$ 成分を収縮した後に残る境界成分 $D_1,\\dots,D_n$ の本数.',
  },
  s: {
    en: 'Saturation index $s = [N : \\sum_i \\mathbb Z v_i]$ of the sublattice spanned by primitive rays.',
    ja: '原始ベクトル $v_i$ が生成する部分格子の指数 $s = [N : \\sum_i \\mathbb Z v_i]$.',
  },
  indices: {
    en: 'Saturation index $s = [N : \\sum \\mathbb Z v_i]$ and glue index $h = [R : Q \\oplus T]$.',
    ja: '飽和指数 $s = [N : \\sum \\mathbb Z v_i]$ と貼り合わせ指数 $h = [R : Q \\oplus T]$.',
  },
  roots: {
    en: 'Root system $\\Phi = \\{x \\in R \\mid -x^2 = 2\\}$ inside the symmetry lattice $R$.',
    ja: '対称性格子 $R$ 内のルート系 $\\Phi = \\{x \\in R \\mid -x^2 = 2\\}$.',
  },
  rkR: {
    en: 'Rank of the symmetry lattice $R = \\langle L, D_1,\\dots,D_n\\rangle^\\perp$ (mod $\\mathbb Z L$ for $g=1$); equals $m-3$.',
    ja: '対称性格子 $R$ の階数（$g=1$ は $\\mathbb Z L$ で割る）. 常に $\\operatorname{rk} R = m - 3$.',
  },
  detR: {
    en: 'Discriminant $\\det R$ of the positive-definite form $-x\\cdot y$ on $R$.',
    ja: '正定値形式 $-x\\cdot y$ に関する対称性格子 $R$ の行列式（判別式）.',
  },
  lattices: {
    en: 'Symmetry lattice $R$, root lattice $Q = \\mathbb Z\\Phi$, and orthogonal complement $T = Q^\\perp \\cap R$.',
    ja: '対称性格子 $R$, ルート格子 $Q = \\mathbb Z\\Phi$, 直交補格子 $T = Q^\\perp \\cap R$.',
  },
  gramT: {
    en: 'Gram matrix $G_T$ of the root-free complement $T = Q^\\perp \\cap R$ under $-x\\cdot y$.',
    ja: 'ルートを含まない直交補格子 $T = Q^\\perp \\cap R$ のグラム行列（$-x\\cdot y$）.',
  },
  boundary: {
    en: 'Components $D_1,\\dots,D_n$ clockwise from left: inside $= -D_j^2$ (white $= 2$), outside $= e_j$.',
    ja: '左端から時計回りの境界成分 $D_j$：円内が $-D_j^2$（白丸は $2$）, 円外が例外曲線数 $e_j$.',
  },
  sq: {
    en: 'Negated self-intersections $(-D_j^2)$ of the boundary cycle, minimal over dihedral symmetries.',
    ja: '境界サイクルの各成分の自己交点数 $(-D_j^2)$（二面体対称性のもとで辞書式最小）.',
  },
  polygon: {
    en: 'Lattice polygon $P$ obtained by joining $d_i v_i$ counterclockwise; edge ticks partition each edge by $d_i$.',
    ja: '$d_i v_i$ を反時計回りに繋いだ格子多角形 $P$. 各辺の分割が重み $d_i$ を表す.',
  },
  polyArea: {
    en: 'Euclidean area $\\operatorname{Area}(P)$; gives $g = 1 + \\operatorname{Area}(P) - \\tfrac{1}{2}\\sum d_i^2$.',
    ja: '多角形の面積 $\\operatorname{Area}(P)$. $g = 1 + \\operatorname{Area}(P) - \\tfrac{1}{2}\\sum d_i^2$.',
  },
  polyInt: {
    en: 'Interior lattice points $\\#(\\operatorname{int} P \\cap N)$; gives $g = \\operatorname{int}(P) - \\sum \\binom{d_i}{2}$.',
    ja: '内部格子点数 $\\#(\\operatorname{int} P \\cap N)$. $g = \\operatorname{int}(P) - \\sum \\binom{d_i}{2}$.',
  },
  charX: {
    en: 'Primitive character $x \\in M$ choosing the $\\mathbb P^1_X$ projection $X = q Z_x$ and $q$-connection $(V, \\Psi)$.',
    ja: '$\\mathbb P^1_X$ への射影 $X = q Z_x$ と $q$-接続 $(V, \\Psi)$ を定める原始指標 $x \\in M$.',
  },
  complement: {
    en: 'Oriented complement $y = y_0 + kx$ ($\\det(x,y)=1$) for writing $A_y$; shifting $k$ rescales $A_{y\'} = X^{-k} A_y$.',
    ja: '$A_y$ を書くための補基底 $y = y_0 + kx$（$\\det(x,y)=1$）. $k$ を変えると $A_{y\'} = X^{-k} A_y$.',
  },
  rankR: {
    en: 'Rank of the vector bundle $V$ on $\\mathbb P^1_X$: $r = \\sum_{x(v_i)>0} x(v_i) d_i$.',
    ja: '$\\mathbb P^1_X$ 上のベクトル束 $V$ の階数 $r = \\sum_{x(v_i)>0} x(v_i) d_i$.',
  },
  degV: {
    en: 'Degree $\\deg V = 1$; generically $V \\cong \\mathcal O(1) \\oplus \\mathcal O^{\\oplus(r-1)}$ with slope stability.',
    ja: '束の次数 $\\deg V = 1$. 稠密開集合上で $V \\cong \\mathcal O(1) \\oplus \\mathcal O^{\\oplus(r-1)}$.',
  },
  vertical: {
    en: 'Vertices with $x(v_i) = 0$; they produce finite nonzero zeros ($t_i$) and poles ($t_i^{-1}$) of $A_y(X)$ in $\\mathbb G_m$.',
    ja: '$x(v_i) = 0$ の頂点. $\\mathbb G_m$ 上の有限非零点 $t_i$（零点）や $t_i^{-1}$（極）に対応する.',
  },
  moduli: {
    en: 'Dimension $\\dim\\mathcal M_{\\mathrm{dR}} = 2g$, weight $\\gcd(d)$, and ramification bound $\\max_i |b_i|$ ($1$ = unramified).',
    ja: 'モジュライ次元 $2g$, 重みの $\\gcd(d)$, 分岐度 $\\max_i |b_i|$（$1$ なら不分岐）.',
  },
  origin: {
    en: 'Formal $q$-difference module at $X = 0$ ($z = X$) determined by rays with $b_i = x(v_i) > 0$.',
    ja: '$b_i = x(v_i) > 0$ の半直線が定める原点 $X = 0$（$z = X$）での形式 $q$-差分加群.',
  },
  infinity: {
    en: 'Formal $q$-difference module at $X = \\infty$ ($z = X^{-1}$) determined by rays with $b_i = x(v_i) < 0$.',
    ja: '$b_i = x(v_i) < 0$ の半直線が定める無限遠点 $X = \\infty$（$z = X^{-1}$）での形式 $q$-差分加群.',
  },
  period: {
    en: 'Multiplicative $q$-shift parameter $q = \\prod_i (-t_i)^{-d_i}$ determined by the blowup centers $t_i$.',
    ja: 'ブローアップ中心 $t_i$ が定める $q$-シフトの周期関係 $q = \\prod_i (-t_i)^{-d_i}$.',
  },
  det: {
    en: 'Determinant of $A_y(X)$ in the standard $0 / \\infty$ trivializations of $\\det V \\simeq \\mathcal O(1)$.',
    ja: '$\\det V \\simeq \\mathcal O(1)$ の $X = 0, \\infty$ での自明化における $A_y(X)$ の行列式.',
  },
  localType: {
    en: 'Summary $(X=0 \\mid X=\\infty \\mid \\ker x)$ of slopes $[a_i/|b_i|; d_i]$ and signed vertical weights ($+$ zero, $-$ pole).',
    ja: '原点・無限遠点の傾き $[a_i/|b_i|; d_i]$ と垂直特異点の符号付き重み（$+$ 零点 / $-$ 極）の一覧.',
  },
  hilbert: {
    en: 'Birational match $\\mathcal M_{\\mathrm{dR}}^\\circ \\simeq \\mathcal H^\\circ \\subset \\operatorname{Hilb}^g(U)$ and spectral polygon $\\Delta$ supporting $\\det(I - Y A_y(X))$.',
    ja: '$\\operatorname{Hilb}^g(U)$ との双有理対応と, 特性方程式 $\\det(I - Y A_y(X))$ の台を与える双対多角形 $\\Delta$.',
  },
};

export function getTipText(key: TipKey, lang: Lang): string {
  return TIPS[key][lang];
}
