import { useEffect, useRef, useState } from 'react';
import type { Lang, Vec2 } from '../types';
import type { QConnectionData } from '../math/qConnection';
import { normalizePrimitive, type NotableCharacter } from '../math/seed';
import { t } from '../i18n';
import { MathTex, RichMath } from './MathTex';
import { Tip } from './Tip';

interface QConnectionPanelProps {
  q: QConnectionData;
  genus: number;
  lang: Lang;
  notableCharacters: NotableCharacter[];
  activeJ: number | null;
  onHoverJ: (j: number | null) => void;
  onClickJ: (j: number, target?: EventTarget | null) => void;
  onSetCharX: (x: Vec2) => void;
  onSetShiftK: (k: number) => void;
}

export function QConnectionPanel({
  q,
  genus,
  lang,
  notableCharacters,
  activeJ,
  onHoverJ,
  onClickJ,
  onSetCharX,
  onSetShiftK,
}: QConnectionPanelProps) {
  const tr = t(lang);

  const [pInput, setPInput] = useState<string>(String(q.charX[0]));
  const [qInput, setQInput] = useState<string>(String(q.charX[1]));
  const [charErr, setCharErr] = useState<string | null>(null);
  const lastAppliedRef = useRef<string>(`${q.charX[0]},${q.charX[1]}`);

  // Keep inputs synchronized whenever charX changes externally (e.g. preset click, fan drag, entry change)
  useEffect(() => {
    const key = `${q.charX[0]},${q.charX[1]}`;
    if (key !== lastAppliedRef.current) {
      lastAppliedRef.current = key;
      setPInput(String(q.charX[0]));
      setQInput(String(q.charX[1]));
      setCharErr(null);
    }
  }, [q.charX[0], q.charX[1]]);

  const parseStrictInt = (raw: string): number | null => {
    const s = raw.trim();
    if (!/^[+-]?\d+$/.test(s)) return null;
    const n = Number(s);
    return Number.isSafeInteger(n) ? n : null;
  };

  const commitInputs = (rawP: string, rawQ: string, normalizeDisplay: boolean) => {
    const p = parseStrictInt(rawP);
    const qv = parseStrictInt(rawQ);
    if (p === null || qv === null) {
      if (normalizeDisplay) {
        setCharErr(tr.invalidChar);
      }
      return;
    }
    const norm = normalizePrimitive(p, qv);
    if (!norm) {
      setCharErr(tr.invalidChar);
      return;
    }
    setCharErr(null);
    lastAppliedRef.current = `${norm[0]},${norm[1]}`;
    if (normalizeDisplay) {
      setPInput(String(norm[0]));
      setQInput(String(norm[1]));
    }
    onSetCharX(norm);
  };

  const handleInputChange = (which: 'p' | 'q', raw: string) => {
    const nextP = which === 'p' ? raw : pInput;
    const nextQ = which === 'q' ? raw : qInput;
    if (which === 'p') setPInput(raw);
    else setQInput(raw);
    commitInputs(nextP, nextQ, false);
  };

  const stepCoord = (which: 'p' | 'q', delta: 1 | -1) => {
    const curP = parseStrictInt(pInput) ?? q.charX[0];
    const curQ = parseStrictInt(qInput) ?? q.charX[1];
    const nextP = String(which === 'p' ? curP + delta : curP);
    const nextQ = String(which === 'q' ? curQ + delta : curQ);
    setPInput(nextP);
    setQInput(nextQ);
    commitInputs(nextP, nextQ, false);
  };

  const parsedP = parseStrictInt(pInput);
  const parsedQ = parseStrictInt(qInput);
  const isInputScaled =
    parsedP !== null &&
    parsedQ !== null &&
    (parsedP !== 0 || parsedQ !== 0) &&
    (parsedP !== q.charX[0] || parsedQ !== q.charX[1]);

  const specPts = q.spectralMonomials;
  const maxX = specPts.length ? Math.max(...specPts.map((p) => p[0])) : 1;
  const maxY = specPts.length ? Math.max(...specPts.map((p) => p[1])) : 1;

  return (
    <div>
      {/* Primitive-Character Projection & Complement Controls */}
      <div className="proj-controls">
        <span className="proj-row-label">
          <RichMath text={tr.charPresets} />
        </span>
        <div className="proj-row">
          {notableCharacters.map((nc) => {
            const isCur = nc.x[0] === q.charX[0] && nc.x[1] === q.charX[1];
            return (
              <button
                key={nc.key}
                className="btn btn-sm"
                aria-pressed={isCur}
                onClick={() => onSetCharX(nc.x)}
              >
                <RichMath text={lang === 'ja' ? nc.labelJa : nc.labelEn} />
              </button>
            );
          })}
        </div>

        <span className="proj-row-label">
          <Tip id="charX"><RichMath text={tr.customChar} /></Tip>
        </span>
        <div className="proj-row">
          <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            (
            <span className="num-stepper">
              <input
                className="num-stepper-input"
                value={pInput}
                inputMode="numeric"
                aria-label="Primitive character p"
                onChange={(e) => handleInputChange('p', e.target.value)}
                onBlur={() => commitInputs(pInput, qInput, true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitInputs(pInput, qInput, true);
                  else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    stepCoord('p', 1);
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    stepCoord('p', -1);
                  }
                }}
              />
              <span className="num-stepper-btns">
                <button
                  type="button"
                  className="num-stepper-btn"
                  aria-label="Increment p"
                  onClick={() => stepCoord('p', 1)}
                >
                  ▲
                </button>
                <button
                  type="button"
                  className="num-stepper-btn"
                  aria-label="Decrement p"
                  onClick={() => stepCoord('p', -1)}
                >
                  ▼
                </button>
              </span>
            </span>
            ,
            <span className="num-stepper">
              <input
                className="num-stepper-input"
                value={qInput}
                inputMode="numeric"
                aria-label="Primitive character q"
                onChange={(e) => handleInputChange('q', e.target.value)}
                onBlur={() => commitInputs(pInput, qInput, true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitInputs(pInput, qInput, true);
                  else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    stepCoord('q', 1);
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    stepCoord('q', -1);
                  }
                }}
              />
              <span className="num-stepper-btns">
                <button
                  type="button"
                  className="num-stepper-btn"
                  aria-label="Increment q"
                  onClick={() => stepCoord('q', 1)}
                >
                  ▲
                </button>
                <button
                  type="button"
                  className="num-stepper-btn"
                  aria-label="Decrement q"
                  onClick={() => stepCoord('q', -1)}
                >
                  ▼
                </button>
              </span>
            </span>
            )
          </span>
          {isInputScaled && (
            <span className="proj-note">
              <MathTex tex={`\\to x = (${q.charX[0]}, ${q.charX[1]})`} />
            </span>
          )}
          {charErr && (
            <span style={{ color: 'var(--y-highlight)', fontWeight: 600, fontSize: 12 }}>
              <RichMath text={charErr} />
            </span>
          )}
        </div>

        {/* Complement Choice (coordinate gauge y = y_0 + k x) */}
        <span className="proj-row-label">
          <Tip id="complement"><RichMath text={tr.complementShift} /></Tip>
        </span>
        <div className="proj-row">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <MathTex tex="k =" />
            <span className="num-stepper">
              <span className="num-stepper-val" aria-live="polite">
                {q.shiftK}
              </span>
              <span className="num-stepper-btns">
                <button
                  type="button"
                  className="num-stepper-btn"
                  aria-label="Increment k"
                  onClick={() => onSetShiftK(q.shiftK + 1)}
                >
                  ▲
                </button>
                <button
                  type="button"
                  className="num-stepper-btn"
                  aria-label="Decrement k"
                  onClick={() => onSetShiftK(q.shiftK - 1)}
                >
                  ▼
                </button>
              </span>
            </span>
          </span>
          <button
            className="btn btn-sm"
            disabled={q.shiftK === 0}
            onClick={() => onSetShiftK(0)}
          >
            <MathTex tex="k = 0" />
          </button>
          <span style={{ fontSize: 13, fontWeight: 600 }}>
            <MathTex tex={`y = (${q.compY[0]}, ${q.compY[1]})`} />
          </span>
          <span className="proj-note">
            <RichMath text={tr.complementNote} />
          </span>
        </div>
      </div>

      {/* KPI Strip (All Intrinsic to x Alone) */}
      <div className="kpi-strip">
        <div className="kpi-card">
          <div className="kpi-label">
            <Tip id="rankR"><RichMath text={tr.rankR} /></Tip>
          </div>
          <div className="kpi-val">{q.r}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <Tip id="degV"><RichMath text={tr.degVLabel} /></Tip>
          </div>
          <div className="kpi-val">
            1
            <span className="kpi-val-sub">
              <MathTex
                tex={
                  q.r === 1
                    ? '\\mathcal O(1)'
                    : q.r === 2
                      ? '\\mathcal O(1)\\oplus\\mathcal O'
                      : `\\mathcal O(1)\\oplus\\mathcal O^{\\oplus ${q.r - 1}}`
                }
              />
            </span>
          </div>
          <div className="kpi-sub">
            {tr.slopeStablePrefix}: <MathTex tex={`\\deg V_E / \\operatorname{rk} V_E < 1/${q.r}`} />
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <Tip id="vertical"><RichMath text={tr.verticalF} /></Tip>
          </div>
          <div className="kpi-val">
            {q.f}
            {q.f > 0 && (
              <span className="kpi-val-sub">
                {lang === 'ja'
                  ? `(零点 ${q.fZeroCount} / 極 ${q.fPoleCount})`
                  : `(${q.fZeroCount} zero / ${q.fPoleCount} pole)`}
              </span>
            )}
          </div>
          {q.invalidVertical.length > 0 && (
            <div className="kpi-warn">
              <RichMath text={tr.emptyLocusWarn} />
            </div>
          )}
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <Tip id="moduli">{tr.moduliLabel}</Tip>
          </div>
          <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 5 }}>
            <MathTex tex={`\\dim\\mathcal M_{\\mathrm{dR}} = ${2 * genus},\\; \\gcd(d) = ${q.dGcd}`} />
          </div>
          <div className="kpi-sub">
            <MathTex tex={`\\max_i |b_i| = ${q.maxAbsB}`} />
            {q.maxAbsB === 1 && (lang === 'ja' ? '（不分岐）' : ' (unramified)')}
          </div>
        </div>
      </div>

      {/* Main q-Connection Formulas Grid (100% Entry- and x-Specific Data) */}
      <div className="qconn-grid">
        <div className="qconn-block">
          <h4>
            <span className="role-pip" style={{ background: 'var(--y-origin)' }} />
            <Tip id="origin"><RichMath text={tr.originSection} /></Tip>
          </h4>
          <div className="qconn-eq">
            <MathTex tex={q.originIntrinsicTex} display activeJ={activeJ} onHoverJ={onHoverJ} onClickJ={onClickJ} />
            <MathTex tex={q.originFormalTex} display activeJ={activeJ} onHoverJ={onHoverJ} onClickJ={onClickJ} />
          </div>
        </div>

        <div className="qconn-block">
          <h4>
            <span className="role-pip" style={{ background: 'var(--y-inf)' }} />
            <Tip id="infinity"><RichMath text={tr.infSection} /></Tip>
          </h4>
          <div className="qconn-eq">
            <MathTex tex={q.infIntrinsicTex} display activeJ={activeJ} onHoverJ={onHoverJ} onClickJ={onClickJ} />
            <MathTex tex={q.infFormalTex} display activeJ={activeJ} onHoverJ={onHoverJ} onClickJ={onClickJ} />
          </div>
        </div>

        <div className="qconn-block is-wide">
          <h4>
            <span className="role-pip" style={{ background: 'var(--y-finite)' }} />
            <Tip id="vertical"><RichMath text={tr.finiteSection} /></Tip>
          </h4>
          <div className="qconn-eq">
            <MathTex tex={q.finiteSingTex} display activeJ={activeJ} onHoverJ={onHoverJ} onClickJ={onClickJ} />
          </div>
        </div>

        <div className="qconn-block is-wide">
          <h4>
            <Tip id="period"><RichMath text={tr.periodSection} /></Tip>
          </h4>
          <div className="qconn-eq">
            <MathTex tex={q.periodTex} display activeJ={activeJ} onHoverJ={onHoverJ} onClickJ={onClickJ} />
          </div>
        </div>

        <div className="qconn-block is-wide">
          <h4>
            <Tip id="det"><RichMath text={tr.detSection} /></Tip>
          </h4>
          <div className="qconn-eq">
            <MathTex tex={q.detTex} display activeJ={activeJ} onHoverJ={onHoverJ} onClickJ={onClickJ} />
            <MathTex tex={q.detInfTex} display activeJ={activeJ} onHoverJ={onHoverJ} onClickJ={onClickJ} />
          </div>
        </div>

        <div className="qconn-block is-wide">
          <h4>
            <Tip id="localType"><RichMath text={tr.localTypeSection} /></Tip>
          </h4>
          <div className="qconn-eq">
            <MathTex tex={q.localTypeTex} display activeJ={activeJ} onHoverJ={onHoverJ} onClickJ={onClickJ} />
          </div>
        </div>

        <div className="qconn-block is-wide">
          <h4>
            <Tip id="hilbert"><RichMath text={tr.hilbertSection} /></Tip>
          </h4>
          <div className="hilbert-row">
            <div className="hilbert-eqs">
              <div className="qconn-eq">
                <MathTex tex={q.hilbertTex} display />
                <MathTex
                  tex={`\\det\\bigl(I - Y A_y(X)\\bigr) = \\sum_{(i,j)\\in\\Delta} c_{i,j}\\,X^i Y^j\\qquad (0\\le j\\le ${q.r})`}
                  display
                />
              </div>
            </div>
            <div className="spectral-fig">
              {specPts.length > 0 && specPts.length <= 260 && (
                <svg
                  viewBox={`0 0 ${Math.max(150, (maxX + 2) * 16)} ${Math.max(70, (maxY + 2) * 16)}`}
                  style={{ width: Math.min(280, Math.max(130, (maxX + 2) * 16)), height: 'auto', display: 'block' }}
                  role="img"
                  aria-label="Spectral curve monomial support"
                >
                  {specPts.map(([ix, iy], k) => (
                    <circle
                      key={k}
                      cx={16 + ix * 16}
                      cy={(maxY + 1) * 16 - iy * 16}
                      r="3.2"
                      fill="var(--y-accent)"
                    />
                  ))}
                </svg>
              )}
              <div className="spectral-caption">
                <RichMath text={tr.spectralCaption(q.spectralCount, q.spectralInterior)} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
