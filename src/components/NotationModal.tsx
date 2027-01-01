import { useEffect } from 'react';
import type { Lang } from '../types';
import { t } from '../i18n';
import { MathTex, RichMath } from './MathTex';

interface NotationModalProps {
  open: boolean;
  lang: Lang;
  totalClasses: number;
  onClose: () => void;
}

export function NotationModal({ open, lang, totalClasses, onClose }: NotationModalProps) {
  const tr = t(lang);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isJa = lang === 'ja';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isJa ? '記号・規約' : 'Notation & Conventions'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-head">
          <div>
            <span className="layer-tag">
              <RichMath text={tr.notationTag(totalClasses)} />
            </span>
            <h2 className="layer-title">
              <RichMath text={tr.notationTitle} />
            </h2>
          </div>
          <button className="btn btn-sm" onClick={onClose}>
            {tr.closeModal}
          </button>
        </div>

        <div className="modal-body">
          {/* 1. Weighted Seed, Mutation & Genus */}
          <section className="notation-sec">
            <h4>
              <RichMath
                text={
                  isJa
                    ? '1. 重み付き種子・全正値性・変異類・種数'
                    : '1. Weighted Seeds, Total Positivity, Mutation Classes & Genus'
                }
              />
            </h4>
            <p className="notation-p">
              <RichMath
                text={
                  isJa
                    ? '向き付き階数 $2$ 格子 $N = \\mathbb Z^2$（双対 $M$）と有限集合 $I$（$m = |I|$）に対し, $N \\otimes \\mathbb Q$ を張る原始ベクトル $v_i \\in N$（重複可）, 正整数重み $d_i$（$\\sum_i d_i v_i = 0$）, および中心 $t_i \\in \\mathbb G_m$ を与える. 境界指標 $\\beta_i = \\det(v_i, -) \\in M$, 交換行列 $\\varepsilon_{ij} = \\det(v_i, v_j)$. 任意の有限回の変異 $\\mu_k$ の後もすべての重みが正であるとき全正値といい, 変異・頂点の付け替え・向きの反転も許す格子同型で移り合う全体をその変異類と呼ぶ. $d \\mapsto kd$ は $g \\mapsto 1 + k^2(g-1)$ と変換するため, 種数 $g = 1$ に限り $\\gcd_i d_i = 1$ とする.'
                    : 'On an oriented rank-$2$ lattice $N = \\mathbb Z^2$ (dual $M$) and finite index set $I$ ($m = |I|$), a weighted seed assigns primitive vectors $v_i \\in N$ spanning $N \\otimes \\mathbb Q$ (repetitions allowed), positive weights $d_i \\in \\mathbb Z_{>0}$ ($\\sum_i d_i v_i = 0$), and centers $t_i \\in \\mathbb G_m$, with $\\beta_i = \\det(v_i, -) \\in M$ and exchange matrix $\\varepsilon_{ij} = \\det(v_i, v_j)$. It is totally positive if all weights remain positive after every finite sequence of mutations $\\mu_k$; its mutation class is the equivalence class under mutations, vertex relabelings, and lattice isomorphisms (including orientation-reversing ones). Scaling $d \\mapsto kd$ sends $g \\mapsto 1 + k^2(g-1)$, so $\\gcd_i d_i = 1$ is required only in genus $1$.'
                }
              />
            </p>
            <p className="notation-p" style={{ marginTop: 6 }}>
              <RichMath
                text={
                  isJa
                    ? '$d_i v_i$ を反時計回りに繋ぐと装飾付きニュートン多角形 $P$（同じ向きの重みが辺の格子長の分割を定める）が得られ, 種数は $g = 1 + \\operatorname{Area}(P) - \\tfrac{1}{2}\\sum_i d_i^2 = \\operatorname{int}(P) - \\sum_i \\binom{d_i}{2}$ で与えられる. ブローアップ $\\pi\\colon Y \\to \\bar Y$ により定まる曲面 $(Y, D)$ 上の nef 因子類 $L := \\pi^* H_\\Delta - \\sum_i d_i E_i \\in \\operatorname{Pic}(Y)$（$L\\cdot D_j = 0,\\; L\\cdot E_i = d_i,\\; L^2 = 2g - 2$；$g = 1$ では $L = D = -K_Y$）がスペクトル曲線類を与え, この種子データが de Rham モジュライ $\\mathcal M_{\\mathrm{dR}}$ を定める.'
                    : 'Joining $d_i v_i$ head to tail in counterclockwise order gives the decorated Newton polygon $P$ (weights along each direction partition the lattice length of that edge), with genus $g = 1 + \\operatorname{Area}(P) - \\tfrac{1}{2}\\sum_i d_i^2 = \\operatorname{int}(P) - \\sum_i \\binom{d_i}{2}$. On the blowup surface $\\pi\\colon Y \\to \\bar Y$ with boundary $D$, the nef divisor class $L := \\pi^* H_\\Delta - \\sum_i d_i E_i \\in \\operatorname{Pic}(Y)$ ($L\\cdot D_j = 0,\\; L\\cdot E_i = d_i,\\; L^2 = 2g - 2$; for $g = 1$, $L = D = -K_Y$) gives the spectral curve class, and the weighted seed data determines the de Rham moduli space $\\mathcal M_{\\mathrm{dR}}$.'
                }
              />
            </p>
            <div className="qconn-eq">
              <MathTex
                display
                tex={`q = \\prod_{i=1}^m (-t_i)^{-d_i}, \\qquad (v', d', t') = \\mu_k(v, d, t)`}
              />
              <MathTex
                display
                tex={`\\begin{aligned} v'_k &= -v_k, & d'_k &= \\sum_i [\\varepsilon_{ik}]_+ d_i - d_k, & t'_k &= t_k^{-1}, \\\\ v'_i &= v_i + [\\varepsilon_{ik}]_+ v_k, & d'_i &= d_i, & t'_i &= (-t_k)^{[\\varepsilon_{ik}]_+} t_i \\quad (i \\ne k) \\end{aligned}`}
              />
            </div>
          </section>

          {/* 2. Boundary Cycle, Invariants & Symmetry Lattices */}
          <section className="notation-sec">
            <h4>
              <RichMath
                text={
                  isJa
                    ? '2. 境界サイクル・不変量・対称性格子（第 1 層）'
                    : '2. Boundary Cycle, Invariants & Symmetry Lattices (Layer 1)'
                }
              />
            </h4>
            <p className="notation-p">
              <RichMath
                text={
                  isJa
                    ? '自己交点数 $-1$ の滑らかな境界成分をすべて収縮した曲面 $Y$ に対し, $\\rho = \\operatorname{rk}\\operatorname{Pic}(Y)$ をピカール数, $s = [N : \\sum_i \\mathbb Z v_i]$ を飽和指数とする. 簡約した平面基底で $L = (a; m_1, \\dots, m_r)$ は $aH - \\sum m_j E_j$ を表し, 肩の数字は繰り返し回数である. 境界サイクル図は残る成分 $D_1, \\dots, D_n$ を左端から時計回りに描いたもので, ループは結節点をもつ既約境界, 白丸は $D_j^2 = -2$, それ以外の円内の数は $-D_j^2$, 円外の数は $e_j$（$0$ は省略；$g = 1$ では空）を表す.'
                    : 'After contracting all smooth boundary components of self-intersection $-1$, let $\\rho = \\operatorname{rk}\\operatorname{Pic}(Y)$ be the Picard number and $s = [N : \\sum_i \\mathbb Z v_i]$ the saturation index. In the reduced plane basis, $L = (a; m_1, \\dots, m_r)$ denotes $aH - \\sum m_j E_j$, with superscripts indicating repetitions. The boundary cycle diagram depicts the remaining components $D_1, \\dots, D_n$ clockwise from the leftmost circle: a loop is an irreducible nodal boundary, a white circle indicates $D_j^2 = -2$, any other circle shows $-D_j^2$ inside, and the number outside is $e_j$ (omitting zeros; empty range in $g = 1$).'
                }
              />
            </p>
            <div className="qconn-eq">
              <MathTex
                display
                tex={`\\begin{aligned} e_j &= \\#\\{E \\in \\operatorname{Pic}(Y) \\mid E^2 = -1,\\; 1 \\le L\\cdot E < g,\\; E\\cdot D_k = \\delta_{jk}\\}, \\\\ R_0 &= \\{x \\in \\operatorname{Pic}(Y) \\mid x\\cdot L = 0,\\; x\\cdot D_j = 0\\;(1 \\le j \\le n)\\} \\end{aligned}`}
              />
            </div>
            <p className="notation-p" style={{ marginTop: 6 }}>
              <RichMath
                text={
                  isJa
                    ? '$g = 1$ では $R = R_0 / \\mathbb Z L$, $g \\ge 2$ では $R = R_0$ とし, 交点形式の符号を反転した正定値形式 $-x\\cdot y$ を入れる. ルート系 $\\Phi = \\{x \\in R \\mid -x^2 = 2\\}$, ルート格子 $Q = \\mathbb Z\\Phi$, 直交補格子 $T = Q^\\perp \\cap R$, 貼り合わせ指数 $h = [R : Q \\oplus T]$ を定め, $T$ はグラム行列 $G_T$ で表示する（$h = 1$ なら $R = Q \\oplus T$, $\\Phi = \\varnothing$ なら $T = R$）.'
                    : 'Set $R = R_0 / \\mathbb Z L$ for $g = 1$ and $R = R_0$ for $g \\ge 2$, equipped with the positive-definite form $-x\\cdot y$. Let $\\Phi = \\{x \\in R \\mid -x^2 = 2\\}$ be the root system, $Q = \\mathbb Z\\Phi$, $T = Q^\\perp \\cap R$, and $h = [R : Q \\oplus T]$ the glue index, with $T$ presented by its Gram matrix $G_T$ ($h = 1 \\implies R = Q \\oplus T$; $\\Phi = \\varnothing \\implies T = R$).'
                }
              />
            </p>
          </section>

          {/* 3. Catalogue Numbering & Order */}
          <section className="notation-sec">
            <h4>
              <RichMath
                text={
                  isJa
                    ? '3. カタログ番号と掲載順'
                    : '3. Catalogue Numbering & Order'
                }
              />
            </h4>
            <p className="notation-p">
              <RichMath
                text={
                  isJa
                    ? '各変異類の ID は「種数 $g$ − 種数内通し番号」（各種数で桁数を統一）で表す. 各種数内の掲載順は, ピカール数 $\\rho$ の昇順, 簡約 $L$ の辞書式降順, 頂点数 $m$ の降順（境界成分数 $n$ の昇順）, 飽和指数 $s$ の昇順, ルート系 $\\Phi$ の階数降順（同階数は既約成分の階数降順, 同階数では $E > D > A$）, $\\det R$ の昇順, 二面体対称性のもとで辞書式最小な $((D_j^2), (e_j))$ の昇順, 最後に境界成分の標準形の辞書式昇順に従う.'
                    : 'Each mutation class ID has the form "genus $g$ - serial number" (zero-padded uniformly within each genus). Within each genus, entries are ordered by: Picard number $\\rho$ asc, reduced $L$ lex desc, vertex count $m$ desc (boundary count $n$ asc), saturation index $s$ asc, root system $\\Phi$ by rank desc (components by rank desc, $E > D > A$ for equal ranks), $\\det R$ asc, lexicographically minimal $((D_j^2), (e_j))$ over dihedral symmetries asc, and finally the boundary component normal form lex asc.'
                }
              />
            </p>
          </section>

          {/* 4. Quantum Torus & Filtered Module W */}
          <section className="notation-sec">
            <h4>
              <RichMath
                text={
                  isJa
                    ? '4. 量子トーラス $\\mathcal A$ とフィルトレーション付き加群 $W$（射影によらない標準対象）'
                    : '4. Quantum Torus $\\mathcal A$ & Filtered Module $W$ (Projection-Independent Object)'
                }
              />
            </h4>
            <p className="notation-p">
              <RichMath
                text={
                  isJa
                    ? '底環 $R$ 上の量子トーラス $\\mathcal A$ の左加群 $W$ に, 各半直線 $\\rho$ ごとの減少フィルトレーション $P_\\rho^j$（$Z_m P_\\rho^j = P_\\rho^{j + m(v_\\rho)}$）と $P_\\rho^0 / P_\\rho^1$ 上の $Z_{\\beta_\\rho} = t_i$ の旗・安定性を課したモジュライを $\\mathcal M_{\\mathrm{dR}}$ とする.'
                    : 'The de Rham moduli space $\\mathcal M_{\\mathrm{dR}}$ parametrizes stable left $\\mathcal A$-modules $W$ with exhaustive decreasing ray filtrations $P_\\rho^j$ ($Z_m P_\\rho^j = P_\\rho^{j + m(v_\\rho)}$) and $Z_{\\beta_\\rho} = t_i$ flags on $P_\\rho^0 / P_\\rho^1$.'
                }
              />
            </p>
            <div className="qconn-eq">
              <MathTex
                display
                tex={`\\begin{aligned} \\mathcal A &= \\bigoplus_{m \\in M} R Z_m, \\qquad e(m) = \\mathbf 1_{m \\notin 2M}, \\\\ Z_m Z_n &= q^{(-\\det(m,n) - e(m) - e(n) + e(m+n))/2}\\, Z_{m+n} \\end{aligned}`}
              />
              <MathTex
                display
                tex={`\\operatorname{Hilb}^g(U) \\;\\dashleftarrow\\; \\mathcal M_{\\mathrm{dR}} \\;\\xrightarrow{\\;x \\in M\\;}\\; \\bigl\\{(V, \\Psi)\\bigr\\}`}
              />
            </div>
          </section>

          {/* 5. Primitive Character Projection & Toric q-Connection */}
          <section className="notation-sec">
            <h4>
              <RichMath
                text={
                  isJa
                    ? '5. 原始指標 $x \\in M$ による $q$-接続（$V \\dashrightarrow \\sigma^* V$）と 4 条件'
                    : '5. Toric $q$-Connection by Primitive Character $x \\in M$ ($V \\dashrightarrow \\sigma^* V$) & 4 Conditions'
                }
              />
            </h4>
            <p className="notation-p">
              <RichMath
                text={
                  isJa
                    ? '原始元 $x \\in M$ を $1$ つ選ぶと, $\\mathcal A$ の次数分解 $\\mathcal A = \\bigoplus_n \\mathcal A_n$ が定まる. $\\mathbb P^1_X$ 上の階数 $r$, 次数 $1$ のベクトル束 $V$（$H := V|_{\\mathbb G_m}$）と左 $\\Lambda$-線形有理同型 $\\Psi$ が（補基底の選択によらない）内在的な $q$-接続である. 補基底 $y$（$\\det(x, y) = 1$）を $1$ つ選ぶと $\\sigma^* H \\simeq \\mathcal A_1 \\otimes_\\Lambda H$ により $A_y\\colon V \\dashrightarrow \\sigma^* V$ として表せる（$y\' = y + k x$ で $A_{y\'} = X^{-k} A_y$, $V$ や局所条件は不変）.'
                    : 'Choosing one primitive $x \\in M$ determines the grading $\\mathcal A = \\bigoplus_n \\mathcal A_n$. An intrinsic $q$-connection is a rank-$r$, degree-$1$ bundle $V$ on $\\mathbb P^1_X$ ($H := V|_{\\mathbb G_m}$) with a left $\\Lambda$-linear rational isomorphism $\\Psi$. Any oriented complement $y$ ($\\det(x,y) = 1$) identifies $\\sigma^* H \\simeq \\mathcal A_1 \\otimes_\\Lambda H$ and represents $\\Psi$ as $A_y\\colon V \\dashrightarrow \\sigma^* V$ ($y\' = y + k x$ gives $A_{y\'} = X^{-k} A_y$ with $V$ and all local data unchanged).'
                }
              />
            </p>
            <div className="qconn-eq">
              <MathTex
                display
                tex={`\\begin{aligned} X &= q Z_x, \\quad b_i = x(v_i), \\quad a_i = y(v_i), \\quad r = \\sum_{b_i > 0} b_i d_i, \\\\ \\Lambda &= \\mathcal A_0 = R[X^{\\pm 1}], \\quad \\mathcal A_n = \\bigoplus_{\\det(x, m) = n} R Z_m \\end{aligned}`}
              />
              <MathTex
                display
                tex={`\\Psi\\colon H \\dashrightarrow \\mathcal A_1 \\otimes_\\Lambda H,\\qquad \\det(x,y)=1 \\implies A_y\\colon V \\dashrightarrow \\sigma^* V\\;\\;(\\sigma(X)=qX)`}
              />
            </div>
            <ol className="notation-list" style={{ marginTop: 8 }}>
              <li>
                <strong>
                  <RichMath text={isJa ? '原点 $X = 0$（$b_i > 0,\\; z = X$）' : 'Origin $X = 0$ ($b_i > 0,\\; z = X$)'} />
                </strong>
                ：{isJa ? '完備化が ' : 'Formal completion isomorphic to '}
                <MathTex tex={`\\bigoplus_{b_i > 0} {\\big(\\mathcal A/\\mathcal A(Z_{\\beta_i} - t_i)\\big)^{\\wedge}_{\\ge 0}}^{\\oplus d_i}`} />
                <RichMath
                  text={
                    isJa
                      ? '（補基底 $y$ の形式 $q$-差分加群として $(V|_{R[[z]]},\\, A_y) \\simeq \\bigoplus \\mathrm{Cyc}_{b_i, a_i}(t_i^{-1})^{\\oplus d_i}$）.'
                      : ' (as a formal $q$-difference module in complement $y$: $(V|_{R[[z]]},\\, A_y) \\simeq \\bigoplus \\mathrm{Cyc}_{b_i, a_i}(t_i^{-1})^{\\oplus d_i}$).'
                  }
                />
              </li>
              <li>
                <strong>
                  <RichMath text={isJa ? '無限遠点 $X = \\infty$（$b_i < 0,\\; z = X^{-1}$）' : 'Infinity $X = \\infty$ ($b_i < 0,\\; z = X^{-1}$)'} />
                </strong>
                ：{isJa ? '完備化が ' : 'Formal completion isomorphic to '}
                <MathTex tex={`\\bigoplus_{b_i < 0} {\\big(\\mathcal A/\\mathcal A(Z_{\\beta_i} - t_i)\\big)^{\\wedge}_{\\ge b_i}}^{\\oplus d_i}`} />
                <RichMath
                  text={
                    isJa
                      ? '（補基底 $y$ の形式 $q$-差分加群として $(V|_{R[[z]]},\\, A_y) \\simeq \\bigoplus \\mathrm{Cyc}_{-b_i, a_i}(t_i)^{\\oplus d_i}$）.'
                      : ' (as a formal $q$-difference module in complement $y$: $(V|_{R[[z]]},\\, A_y) \\simeq \\bigoplus \\mathrm{Cyc}_{-b_i, a_i}(t_i)^{\\oplus d_i}$).'
                  }
                />
              </li>
              <li>
                <strong>
                  <RichMath
                    text={
                      isJa
                        ? '垂直特異点（$b_i = 0,\\; \\beta_i = \\pm x$）'
                        : 'Vertical singularities ($b_i = 0,\\; \\beta_i = \\pm x$)'
                    }
                  />
                </strong>
                ：
                <RichMath
                  text={
                    isJa
                      ? '局所環 $\\mathcal O_{\\mathbb P^1, t_i^{\\pm 1}}$ 上で $A_y(X)$ の相対 Smith 指数が $(\\pm 1)^{d_i},\\; 0^{r - d_i}$（複号同順）, 他の有限非零点で正則かつ可逆（$y$ によらず不変）.'
                      : 'Over $\\mathcal O_{\\mathbb P^1, t_i^{\\pm 1}}$, $A_y(X)$ has relative Smith exponents $(\\pm 1)^{d_i},\\; 0^{r - d_i}$ (matching signs), and is regular invertible elsewhere in $\\mathbb G_m$ (independent of $y$).'
                  }
                />
              </li>
              <li>
                <strong>{isJa ? '傾き安定性' : 'Slope stability'}</strong>：
                <RichMath
                  text={
                    isJa
                      ? '任意の $0$ でない真の不変飽和部分束 $V_E \\subset V$ で $\\deg V_E / \\operatorname{rk} V_E < 1/r$（$0 \\le e \\le d,\\; e \\ne 0, d,\\; \\sum_i e_i v_i = 0 \\implies \\prod_{i=1}^m (-t_i)^{-e_i} \\notin q^{\\mathbb Z_{>0}}$ で自動成立）.'
                      : 'For every proper nonzero invariant saturated subbundle $V_E \\subset V$: $\\deg V_E / \\operatorname{rk} V_E < 1/r$ (automatic whenever $0 \\le e \\le d,\\; e \\ne 0, d,\\; \\sum_i e_i v_i = 0 \\implies \\prod_{i=1}^m (-t_i)^{-e_i} \\notin q^{\\mathbb Z_{>0}}$).'
                  }
                />
              </li>
            </ol>
            <div className="qconn-eq" style={{ marginTop: 6 }}>
              <MathTex
                display
                tex={`\\begin{aligned} \\mathrm{Cyc}_{m,a}(\\gamma) &:= \\bigl(R[[u]],\\; A_y\\colon R((u)) \\xrightarrow{\\sim} \\sigma^* R((u))\\bigr), \\qquad R[[u]] = \\bigoplus_{h=0}^{m-1} R[[z]]u^h\\;(u^m = z), \\\\ A_y(u^h) &= c\\,u^{h-a}\\;\\bigl(0\\le h < m,\\; c^m = \\gamma,\\; R((z))\\text{${isJa ? '-線形' : '-linear'}},\\; \\sigma(z) = q^\\varepsilon z\\bigr), \\\\ m = 1 &\\implies \\mathrm{Cyc}_{1,a}(\\gamma) = \\bigl(R[[z]],\\; \\gamma z^{-a}\\bigr) \\qquad (\\varepsilon = +1\\text{ at } X = 0,\\; \\varepsilon = -1\\text{ at } X = \\infty) \\end{aligned}`}
              />
            </div>
            <p className="notation-p" style={{ marginTop: 8 }}>
              <RichMath
                text={
                  isJa
                    ? '$\\max_i |b_i| = 1$ のとき射影は不分岐である. $\\det A_y^{(0)}(X),\\; \\det A_y^{(\\infty)}(X) = q^{-1}\\det A_y^{(0)}(X)$ は $\\det V \\simeq \\mathcal O(1)$ の $X = 0, \\infty$ での自明化に関する行列式を表す. 局所傾き型 $\\mathcal S_y = \\bigl([a_i/b_i\\,;\\, d_i] \\mid [a_i/(-b_i)\\,;\\, d_i] \\mid \\pm d_i\\bigr)$ は原点・無限遠点の各傾きと重み, および垂直特異点の符号付き重み（正が零点, 負が極）をまとめたものである.'
                    : 'The projection is unramified when $\\max_i |b_i| = 1$. The determinants $\\det A_y^{(0)}(X)$ and $\\det A_y^{(\\infty)}(X) = q^{-1}\\det A_y^{(0)}(X)$ are expressed in the standard $0 / \\infty$ trivializations of $\\det V \\simeq \\mathcal O(1)$. The local slope type $\\mathcal S_y = \\bigl([a_i/b_i\\,;\\, d_i] \\mid [a_i/(-b_i)\\,;\\, d_i] \\mid \\pm d_i\\bigr)$ collects the slopes and weights at $X = 0$ and $X = \\infty$ together with signed vertical multiplicities ($+d_i$ for zeros, $-d_i$ for poles).'
                }
              />
            </p>
          </section>

          {/* 6. Generic Splitting & Hilbert Scheme */}
          <section className="notation-sec">
            <h4>
              <RichMath
                text={
                  isJa
                    ? '6. 稠密開集合上の分裂型と $\\operatorname{Hilb}^g(U)$ 対応'
                    : '6. Generic Splitting & $\\operatorname{Hilb}^g(U)$ Correspondence'
                }
              />
            </h4>
            <p className="notation-p">
              <RichMath
                text={
                  isJa
                    ? '滑らかな $2g$ 次元モジュライ空間 $\\mathcal M_{\\mathrm{dR}}$ の稠密開集合 $\\mathcal M_{\\mathrm{dR}}^\\circ = \\{H^1(\\mathbb P^1, V(-\\infty)) = 0\\}$ 上では $V \\cong \\mathcal O(1) \\oplus \\mathcal O^{\\oplus(r-1)}$ であり, 同じ周期の可換曲面内部 $U = Y \\setminus D$ の点のヒルベルトスキームと $\\mathcal M_{\\mathrm{dR}}^\\circ \\simeq \\mathcal H^\\circ = \\{Z \\in \\operatorname{Hilb}^g(U) : R\\Gamma(Y, I_Z(L - D)) = 0\\}$ で同型（$g = 1$ では全域で $\\mathcal M_{\\mathrm{dR}} \\simeq U$）. スペクトル多角形 $\\Delta \\subset M_{\\mathbb R}$ は $(x, y)$ 座標で $P$ を $90^\\circ$ 回転して得られる双対格子多角形であり, 特性方程式 $\\det(I - Y A_y(X)) = \\sum_{(i,j)\\in\\Delta} c_{i,j} X^i Y^j$ の単項式台を与える.'
                    : 'On the dense open locus $\\mathcal M_{\\mathrm{dR}}^\\circ = \\{H^1(\\mathbb P^1, V(-\\infty)) = 0\\}$ of the smooth $2g$-dimensional moduli space $\\mathcal M_{\\mathrm{dR}}$, $V \\cong \\mathcal O(1) \\oplus \\mathcal O^{\\oplus(r-1)}$ and $\\mathcal M_{\\mathrm{dR}}^\\circ \\simeq \\mathcal H^\\circ = \\{Z \\in \\operatorname{Hilb}^g(U) : R\\Gamma(Y, I_Z(L - D)) = 0\\} \\subset \\operatorname{Hilb}^g(U)$ (full isomorphism $\\mathcal M_{\\mathrm{dR}} \\simeq U$ for $g = 1$). The spectral polygon $\\Delta \\subset M_{\\mathbb R}$ is obtained from $P$ by $90^\\circ$ rotation in the $(x, y)$ coordinates and gives the monomial support of $\\det(I - Y A_y(X)) = \\sum_{(i,j)\\in\\Delta} c_{i,j} X^i Y^j$.'
                }
              />
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
