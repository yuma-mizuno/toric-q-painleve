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
          {/* 1. Seed, Period, Mutation */}
          <section className="notation-sec">
            <h4>
              <RichMath
                text={
                  isJa
                    ? '1. 重み付き種子・因子類 $L$・周期・変異'
                    : '1. Weighted Seed, Divisor Class $L$, Period & Mutation'
                }
              />
            </h4>
            <p className="notation-p">
              <RichMath
                text={
                  isJa
                    ? '向き付き階数 $2$ 格子 $N$、双対 $M$ に対し、原始元 $v_i \\in N$ と正整数 $d_i$（$\\sum_i d_i v_i = 0$、$d$ の原始性不要）および中心 $t_i \\in \\mathbb G_m$ を与える。境界指標 $\\beta_i = \\det(v_i, -) \\in M$、交換行列 $\\varepsilon_{ij} = \\det(v_i, v_j)$、種数 $g = 1 + \\operatorname{Area}(P) - \\tfrac{1}{2}\\sum_i d_i^2 = \\operatorname{int}(P) - \\sum_i \\binom{d_i}{2}$。ブローアップ $\\pi\\colon Y \\to \\bar Y$ により定まる曲面 $(Y, D)$ 上の nef 因子類 $L := \\pi^* H_\\Delta - \\sum_i d_i E_i \\in \\operatorname{Pic}(Y)$（第 1 層の $L$；$L\\cdot D_j = 0,\\; L\\cdot E_i = d_i,\\; L^2 = 2g - 2$；$g = 1$ では $L = D = -K_Y$）がスペクトル曲線類を与え、この種子データが de Rham モジュライ $\\mathcal M_{\\mathrm{dR}}$ を定める。'
                    : 'On an oriented rank-$2$ lattice $N$ with dual $M$, a weighted seed consists of primitive $v_i \\in N$, weights $d_i \\in \\mathbb Z_{>0}$ ($\\sum_i d_i v_i = 0$, no primitivity required), and centers $t_i \\in \\mathbb G_m$, with $\\beta_i = \\det(v_i, -) \\in M$, $\\varepsilon_{ij} = \\det(v_i, v_j)$, and $g = 1 + \\operatorname{Area}(P) - \\tfrac{1}{2}\\sum_i d_i^2 = \\operatorname{int}(P) - \\sum_i \\binom{d_i}{2}$. On the blowup surface $\\pi\\colon Y \\to \\bar Y$ with boundary $D$, the nef divisor class $L := \\pi^* H_\\Delta - \\sum_i d_i E_i \\in \\operatorname{Pic}(Y)$ (the $L$ shown in Layer 1; $L\\cdot D_j = 0,\\; L\\cdot E_i = d_i,\\; L^2 = 2g - 2$; for $g = 1$, $L = D = -K_Y$) gives the spectral curve class, and the weighted seed data determines the de Rham moduli space $\\mathcal M_{\\mathrm{dR}}$.'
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

          {/* 2. Quantum Torus & Filtered Module W */}
          <section className="notation-sec">
            <h4>
              <RichMath
                text={
                  isJa
                    ? '2. 量子トーラス $\\mathcal A$ とフィルトレーション付き加群 $W$（射影によらない標準対象）'
                    : '2. Quantum Torus $\\mathcal A$ & Filtered Module $W$ (Projection-Independent Object)'
                }
              />
            </h4>
            <p className="notation-p">
              <RichMath
                text={
                  isJa
                    ? '底環 $R$ 上の量子トーラス $\\mathcal A$ の左加群 $W$ に、各半直線 $\\rho$ ごとの減少フィルトレーション $P_\\rho^j$（$Z_m P_\\rho^j = P_\\rho^{j + m(v_\\rho)}$）と $P_\\rho^0 / P_\\rho^1$ 上の $Z_{\\beta_\\rho} = t_i$ の旗・安定性を課したモジュライを $\\mathcal M_{\\mathrm{dR}}$ とする。'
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

          {/* 3. Primitive Character Projection & Degree-1 q-Connection */}
          <section className="notation-sec">
            <h4>
              <RichMath
                text={
                  isJa
                    ? '3. 原始指標 $x \\in M$ による次数 $1$ の $q$-接続（$V \\dashrightarrow \\sigma^* V$）'
                    : '3. Degree-1 $q$-Connection by Primitive Character $x \\in M$ ($V \\dashrightarrow \\sigma^* V$)'
                }
              />
            </h4>
            <p className="notation-p">
              <RichMath
                text={
                  isJa
                    ? '原始元 $x \\in M$ を $1$ つ選ぶと、$\\mathcal A$ の次数分解 $\\mathcal A = \\bigoplus_n \\mathcal A_n$ が定まる。$\\mathbb P^1_X$ 上の階数 $r$、次数 $1$ のベクトル束 $V$（$H := V|_{\\mathbb G_m}$）と左 $\\Lambda$-線形有理同型 $\\Psi$ が（補基底の選択によらない）内在的な $q$-接続である。補基底 $y$（$\\det(x, y) = 1$）を $1$ つ選ぶと $\\sigma^* H \\simeq \\mathcal A_1 \\otimes_\\Lambda H$ により $A_y\\colon V \\dashrightarrow \\sigma^* V$ として表せる（$y\' = y + k x$ で $A_{y\'} = X^{-k} A_y$、$V$ や局所条件は不変）。'
                    : 'Choosing one primitive $x \\in M$ determines the grading $\\mathcal A = \\bigoplus_n \\mathcal A_n$. An intrinsic $q$-connection is a rank-$r$, degree-$1$ bundle $V$ on $\\mathbb P^1_X$ ($H := V|_{\\mathbb G_m}$) with a left $\\Lambda$-linear rational isomorphism $\\Psi$. Any oriented complement $y$ ($\\det(x,y) = 1$) identifies $\\sigma^* H \\simeq \\mathcal A_1 \\otimes_\\Lambda H$ and represents $\\Psi$ as $A_y\\colon V \\dashrightarrow \\sigma^* V$ ($y\' = y + k x$ gives $A_{y\'} = X^{-k} A_y$ with $V$ and all local data unchanged).'
                }
              />
            </p>
            <div className="qconn-eq">
              <MathTex
                display
                tex={`\\begin{aligned} X &= q Z_x, \\quad b_i = x(v_i), \\quad r = \\sum_{b_i > 0} b_i d_i, \\\\ \\Lambda &= \\mathcal A_0 = R[X^{\\pm 1}], \\quad \\mathcal A_n = \\bigoplus_{\\det(x, m) = n} R Z_m \\end{aligned}`}
              />
              <MathTex
                display
                tex={`\\Psi\\colon H \\dashrightarrow \\mathcal A_1 \\otimes_\\Lambda H,\\qquad \\det(x,y)=1 \\implies A_y\\colon V \\dashrightarrow \\sigma^* V\\;\\;(\\sigma(X)=qX)`}
              />
            </div>
          </section>

          {/* 4. The 4 Defining Conditions */}
          <section className="notation-sec">
            <h4>
              <RichMath
                text={
                  isJa
                    ? '4. モジュライ $\\mathcal M_{\\mathrm{dR}}$ を定める 4 条件（一般周期での表示）'
                    : '4. Four Defining Conditions of $\\mathcal M_{\\mathrm{dR}}$ (Generic-Period Form)'
                }
              />
            </h4>
            <ol className="notation-list">
              <li>
                <strong>
                  <RichMath text={isJa ? '原点 $X = 0$（$b_i > 0,\\; z = X$）' : 'Origin $X = 0$ ($b_i > 0,\\; z = X$)'} />
                </strong>
                ：{isJa ? '完備化が ' : 'Formal completion isomorphic to '}
                <MathTex tex={`\\bigoplus_{b_i > 0} {\\big(\\mathcal A/\\mathcal A(Z_{\\beta_i} - t_i)\\big)^{\\wedge}_{\\ge 0}}^{\\oplus d_i}`} />
                <RichMath
                  text={
                    isJa
                      ? '（補基底 $y$ の正則ゲージ同値類で $A_y \\sim_q \\bigoplus \\mathrm{Cyc}_{b_i, a_i}(t_i^{-1})^{\\oplus d_i}$）。'
                      : ' (regular-gauge class in complement $y$: $A_y \\sim_q \\bigoplus \\mathrm{Cyc}_{b_i, a_i}(t_i^{-1})^{\\oplus d_i}$).'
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
                      ? '（補基底 $y$ の正則ゲージ同値類で $A_y \\sim_q \\bigoplus \\mathrm{Cyc}_{-b_i, a_i}(t_i)^{\\oplus d_i}$）。'
                      : ' (regular-gauge class in complement $y$: $A_y \\sim_q \\bigoplus \\mathrm{Cyc}_{-b_i, a_i}(t_i)^{\\oplus d_i}$).'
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
                      ? '$X = t_i^{\\pm 1}$ で $A_y$ の相対 Smith 指数が $(\\pm 1)^{d_i},\\; 0^{r - d_i}$（複号同順）、他の有限非零点で正則かつ可逆（$y$ によらず不変）。'
                      : '$X = t_i^{\\pm 1}$ with relative Smith exponents $(\\pm 1)^{d_i},\\; 0^{r - d_i}$ (matching signs) for $A_y$, regular invertible elsewhere (independent of $y$).'
                  }
                />
              </li>
              <li>
                <strong>{isJa ? '傾き安定性' : 'Slope stability'}</strong>：
                <RichMath
                  text={
                    isJa
                      ? '任意の $0$ でない真の不変飽和部分束 $V_E \\subset V$ で $\\deg V_E / \\operatorname{rk} V_E < 1/r$（$0 \\le e \\le d,\\; e \\ne 0, d,\\; \\sum_i e_i v_i = 0 \\implies \\prod_{i=1}^m (-t_i)^{-e_i} \\notin q^{\\mathbb Z_{>0}}$ で自動成立）。'
                      : 'For every proper nonzero invariant saturated subbundle $V_E \\subset V$: $\\deg V_E / \\operatorname{rk} V_E < 1/r$ (automatic whenever $0 \\le e \\le d,\\; e \\ne 0, d,\\; \\sum_i e_i v_i = 0 \\implies \\prod_{i=1}^m (-t_i)^{-e_i} \\notin q^{\\mathbb Z_{>0}}$).'
                  }
                />
              </li>
            </ol>
            <div className="qconn-eq" style={{ marginTop: 6 }}>
              <MathTex
                display
                tex={`\\begin{aligned} \\mathrm{Cyc}_{m,a}(\\gamma) &:= \\bigl(R[[u]],\\; A_y\\colon R((u)) \\xrightarrow{\\sim} \\sigma^* R((u))\\bigr), \\qquad R[[u]] = \\bigoplus_{h=0}^{m-1} R[[z]]u^h\\;(u^m = z), \\\\ A_y(u^h) &= c\\,u^{h-a}\\;\\bigl(0\\le h < m,\\; c^m = \\gamma,\\; R((z))\\text{${isJa ? '-線形' : '-linear'}},\\; \\sigma(z) = q^\\varepsilon z\\bigr), \\\\ m = 1 &\\implies A_y = \\gamma z^{-a} \\end{aligned}`}
              />
            </div>
          </section>

          {/* 5. Derived Properties & Hilbert Scheme */}
          <section className="notation-sec">
            <h4>
              <RichMath
                text={
                  isJa
                    ? '5. 稠密開集合上の分裂型と $\\operatorname{Hilb}^g(U)$ 対応'
                    : '5. Generic Splitting & $\\operatorname{Hilb}^g(U)$ Correspondence'
                }
              />
            </h4>
            <p className="notation-p">
              <RichMath
                text={
                  isJa
                    ? '滑らかな $2g$ 次元モジュライ空間 $\\mathcal M_{\\mathrm{dR}}$ の稠密開集合 $\\mathcal M_{\\mathrm{dR}}^\\circ = \\{H^1(\\mathbb P^1, V(-\\infty)) = 0\\}$ 上では $V \\cong \\mathcal O(1) \\oplus \\mathcal O^{\\oplus(r-1)}$ であり、同じ周期の可換曲面内部 $U = Y \\setminus D$ の点のヒルベルトスキームと $\\mathcal M_{\\mathrm{dR}}^\\circ \\simeq \\mathcal H^\\circ = \\{Z \\in \\operatorname{Hilb}^g(U) : R\\Gamma(Y, I_Z(L - D)) = 0\\}$ で同型（$g = 1$ では全域で $\\mathcal M_{\\mathrm{dR}} \\simeq U$）。'
                    : 'On the dense open locus $\\mathcal M_{\\mathrm{dR}}^\\circ = \\{H^1(\\mathbb P^1, V(-\\infty)) = 0\\}$ of the smooth $2g$-dimensional moduli space $\\mathcal M_{\\mathrm{dR}}$, $V \\cong \\mathcal O(1) \\oplus \\mathcal O^{\\oplus(r-1)}$ and $\\mathcal M_{\\mathrm{dR}}^\\circ \\simeq \\mathcal H^\\circ = \\{Z \\in \\operatorname{Hilb}^g(U) : R\\Gamma(Y, I_Z(L - D)) = 0\\} \\subset \\operatorname{Hilb}^g(U)$ (full isomorphism $\\mathcal M_{\\mathrm{dR}} \\simeq U$ for $g = 1$).'
                }
              />
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
