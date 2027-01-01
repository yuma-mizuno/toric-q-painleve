import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CatalogueEntry, FanMode, Lang, Mat2, MatrixRecord, Seed, Vec2 } from '../types';
import {
  applySL2,
  buildCharacterOrbit,
  computePolygon,
  findNotableCharacters,
  ID_MAT,
  matFromCharAndComplement,
  mulSL2,
  mutateSeed,
  reduceBasisSL2,
  STD_CHAR,
  stepCharacterOrbit,
  transformCharFromView,
  transformCharToView,
} from '../math/seed';
import { computeQConnection } from '../math/qConnection';
import { t } from '../i18n';
import { BoundaryDiagram } from './BoundaryDiagram';
import { FanDiagram, type MutationAnimInfo } from './FanDiagram';
import { PolygonDiagram } from './PolygonDiagram';
import { QConnectionPanel } from './QConnectionPanel';
import { MathTex, RichMath } from './MathTex';
import { Tip } from './Tip';

interface EntryDetailProps {
  entry: CatalogueEntry;
  lang: Lang;
  prevId: string | null;
  nextId: string | null;
  onBack: () => void;
  onNavigate: (id: string) => void;
}

interface MutationStep {
  vertexIdx: number;
  prevSeed: Seed;
  prevViewMat: Mat2;
  prevCharXBase: Vec2;
  prevShiftK: number;
}

const matrixCache = new Map<number, Record<string, MatrixRecord>>();

export function EntryDetail({
  entry,
  lang,
  prevId,
  nextId,
  onBack,
  onNavigate,
}: EntryDetailProps) {
  const tr = t(lang);

  // Layer 2: representative seed & purely visual basis (anti-collapse)
  const [baseSeed, setBaseSeed] = useState<Seed>(() => entry.seed.map((v) => [...v]));
  const [viewMat, setViewMat] = useState<Mat2>(ID_MAT);
  const [history, setHistory] = useState<MutationStep[]>([]);

  // Layer 3: primitive character x in M (tracked in baseSeed coordinates) + auxiliary complement shift k
  const [charXBase, setCharXBase] = useState<Vec2>(STD_CHAR);
  const [shiftK, setShiftK] = useState<number>(0);

  // Display preferences
  const [fanMode, setFanMode] = useState<FanMode>('circle');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [autoReduce, setAutoReduce] = useState<boolean>(false);
  const [polyReducedOverride, setPolyReducedOverride] = useState<boolean>(false);

  // Unified cross-highlight (hover + pin) and click-mode (default: pin highlight, opt-in: mutate)
  const [hoveredJ, setHoveredJ] = useState<number | null>(null);
  const [pinnedJ, setPinnedJ] = useState<number | null>(null);
  const [mutationMode, setMutationMode] = useState<boolean>(false);
  const activeJ = hoveredJ ?? pinnedJ;
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedLattice, setCopiedLattice] = useState<boolean>(false);
  const [mutationAnim, setMutationAnim] = useState<MutationAnimInfo | null>(null);

  // Viewport scroll anchor: keeps the clicked card/block stationary when mutation changes heights above it
  const scrollAnchorRef = useRef<{ el: Element; top: number } | null>(null);
  const captureScrollAnchor = (target?: EventTarget | null) => {
    if (!(target instanceof Element)) return;
    const anchor = target.closest('.qconn-block, .diagram-box, .layer-section');
    if (anchor) {
      scrollAnchorRef.current = { el: anchor, top: anchor.getBoundingClientRect().top };
    }
  };
  useLayoutEffect(() => {
    const anchor = scrollAnchorRef.current;
    if (!anchor) return;
    scrollAnchorRef.current = null;
    if (!anchor.el.isConnected) return;
    const deltaY = anchor.el.getBoundingClientRect().top - anchor.top;
    if (Math.abs(deltaY) >= 1) {
      window.scrollBy({ top: deltaY, behavior: 'instant' as ScrollBehavior });
    }
  });

  // Clear pinned highlight on Escape
  useEffect(() => {
    if (pinnedJ === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinnedJ(null);
        setHoveredJ(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pinnedJ]);

  // Lazy-loaded lattice matrices for Layer 1
  const [matRecord, setMatRecord] = useState<MatrixRecord | null>(null);

  // Reset state whenever entry changes
  useEffect(() => {
    setBaseSeed(entry.seed.map((v) => [...v]));
    setViewMat(ID_MAT);
    setCharXBase(STD_CHAR);
    setShiftK(0);
    setHistory([]);
    setHoveredJ(null);
    setPinnedJ(null);
    setPolyReducedOverride(false);
    setCopied(false);
    setCopiedLattice(false);
    setMutationAnim(null);

    const cached = matrixCache.get(entry.g);
    if (cached) {
      setMatRecord(cached[entry.id] ?? null);
      return;
    }
    let alive = true;
    fetch(`./data/matrices-g${entry.g}.json`)
      .then((r) => r.json())
      .then((bucket: Record<string, MatrixRecord>) => {
        matrixCache.set(entry.g, bucket);
        if (alive) setMatRecord(bucket[entry.id] ?? null);
      })
      .catch(() => {
        if (alive) setMatRecord(null);
      });
    return () => {
      alive = false;
    };
  }, [entry]);

  // Displayed seed in Layer 2 visual basis, and the SAME primitive character x expressed in that basis
  const viewSeed = useMemo(() => applySL2(baseSeed, viewMat), [baseSeed, viewMat]);
  const charXView = useMemo(() => transformCharToView(charXBase, viewMat), [charXBase, viewMat]);

  const polygon = useMemo(() => computePolygon(viewSeed), [viewSeed]);
  const qData = useMemo(
    () => computeQConnection(viewSeed, charXView, shiftK, entry.g),
    [viewSeed, charXView, shiftK, entry.g]
  );

  const notableCharacters = useMemo(() => findNotableCharacters(viewSeed), [viewSeed]);

  const handleMutate = (vertexIdx: number) => {
    const nextBase = mutateSeed(baseSeed, vertexIdx);
    if (!nextBase) return;
    const nextViewMat = autoReduce ? reduceBasisSL2(nextBase) : viewMat;
    const prevDisplayed = applySL2(baseSeed, viewMat);
    const nextDisplayed = applySL2(nextBase, nextViewMat);
    const prevCharDisplayed = transformCharToView(charXBase, viewMat);
    const nextCharDisplayed = transformCharToView(charXBase, nextViewMat);

    setHistory((prev) => [
      ...prev,
      {
        vertexIdx,
        prevSeed: baseSeed,
        prevViewMat: viewMat,
        prevCharXBase: charXBase,
        prevShiftK: shiftK,
      },
    ]);
    setBaseSeed(nextBase);
    if (autoReduce) {
      setViewMat(nextViewMat);
    }
    setShiftK(0);
    setHoveredJ(null);
    setPinnedJ(null);
    setPolyReducedOverride(false);
    setMutationAnim((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      vertexIdx,
      prevSeed: prevDisplayed,
      nextSeed: nextDisplayed,
      prevCharX: prevCharDisplayed,
      nextCharX: nextCharDisplayed,
    }));
  };

  const handleUndo = () => {
    if (!history.length) return;
    const last = history[history.length - 1];
    const prevDisplayed = applySL2(baseSeed, viewMat);
    const nextDisplayed = applySL2(last.prevSeed, last.prevViewMat);
    const prevCharDisplayed = transformCharToView(charXBase, viewMat);
    const nextCharDisplayed = transformCharToView(last.prevCharXBase, last.prevViewMat);

    setBaseSeed(last.prevSeed);
    setViewMat(last.prevViewMat);
    setCharXBase(last.prevCharXBase);
    setShiftK(last.prevShiftK);
    setHistory((prev) => prev.slice(0, -1));
    setHoveredJ(null);
    setPinnedJ(null);
    setPolyReducedOverride(false);
    setMutationAnim((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      vertexIdx: last.vertexIdx,
      prevSeed: prevDisplayed,
      nextSeed: nextDisplayed,
      prevCharX: prevCharDisplayed,
      nextCharX: nextCharDisplayed,
    }));
  };

  const handleReset = () => {
    setBaseSeed(entry.seed.map((v) => [...v]));
    setViewMat(ID_MAT);
    setCharXBase(STD_CHAR);
    setShiftK(0);
    setHistory([]);
    setHoveredJ(null);
    setPinnedJ(null);
    setPolyReducedOverride(false);
    setMutationAnim(null);
  };

  const handleClickJ = (j: number, target?: EventTarget | null) => {
    if (mutationMode) {
      captureScrollAnchor(target);
      handleMutate(j - 1);
    } else {
      setPinnedJ((prev) => {
        if (prev === j) {
          setHoveredJ(null);
          return null;
        }
        return j;
      });
    }
  };

  const handleSwitchMode = (nextMutate: boolean) => {
    if (nextMutate === mutationMode) return;
    setMutationMode(nextMutate);
    if (nextMutate) {
      setPinnedJ(null);
      setHoveredJ(null);
    }
  };

  const handleClearPin = () => {
    if (pinnedJ !== null) {
      setPinnedJ(null);
      setHoveredJ(null);
    }
  };

  const handleReduceNow = () => {
    if (history.length === 0) {
      setViewMat([entry.disp[0], entry.disp[1], entry.disp[2], entry.disp[3]]);
    } else {
      setViewMat(reduceBasisSL2(baseSeed));
    }
    setPolyReducedOverride(false);
  };

  const characterOrbit = useMemo(() => buildCharacterOrbit(viewSeed), [viewSeed]);

  const handleSetCharXView = (nextXView: Vec2) => {
    setCharXBase(transformCharFromView(nextXView, viewMat));
    setShiftK(0);
  };

  const handleStepCharX = (delta: 1 | -1) => {
    const next = stepCharacterOrbit(characterOrbit, charXView, delta);
    handleSetCharXView(next);
  };

  const handleAlignFanToX = () => {
    const step = matFromCharAndComplement(charXView, qData.compY);
    setViewMat((prev) => mulSL2(step, prev));
    setPolyReducedOverride(false);
  };

  const handleCopySeed = () => {
    const text = JSON.stringify(viewSeed);
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const handleCopyLatticeJson = () => {
    if (!matRecord) return;
    const payload = { id: entry.id, g: entry.g, rho: entry.rho, ...matRecord };
    navigator.clipboard?.writeText(JSON.stringify(payload, null, 2)).then(() => {
      setCopiedLattice(true);
      setTimeout(() => setCopiedLattice(false), 1500);
    });
  };

  const tGramTex = useMemo(() => {
    if (!matRecord || matRecord.T_gram.length === 0) return null;
    const rows = matRecord.T_gram.map((row) => row.join(' & ')).join(' \\\\ ');
    return matRecord.T_gram.length === 1
      ? `(${matRecord.T_gram[0][0]})`
      : `\\begin{pmatrix} ${rows} \\end{pmatrix}`;
  }, [matRecord]);

  const isSquished = polygon.aspectRatio > 3.6;
  const isDirty =
    history.length > 0 ||
    viewMat.join(',') !== ID_MAT.join(',') ||
    charXBase[0] !== STD_CHAR[0] ||
    charXBase[1] !== STD_CHAR[1] ||
    shiftK !== 0;

  return (
    <div>
      {/* Navigation Bar */}
      <div className="detail-nav">
        <div className="detail-hero">
          <button className="btn" onClick={onBack}>
            {tr.backToCatalogue}
          </button>
          <span className="detail-id">{entry.id}</span>
          <span className="badge">
            <MathTex tex={`g = ${entry.g},\\; \\rho = ${entry.rho},\\; m = ${entry.m},\\; n = ${entry.n}`} />
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="btn btn-sm detail-nav-btn"
            disabled={!prevId}
            onClick={() => prevId && onNavigate(prevId)}
          >
            {tr.prevEntry} {prevId ?? ''}
          </button>
          <button
            className="btn btn-sm detail-nav-btn"
            disabled={!nextId}
            onClick={() => nextId && onNavigate(nextId)}
          >
            {nextId ?? ''} {tr.nextEntry}
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* LAYER 1: MUTATION-CLASS INVARIANTS (FIXED)                            */}
      {/* ===================================================================== */}
      <section className="layer-section">
        <div className="layer-header">
          <div>
            <span className="layer-tag">{tr.layer1Tag}</span>
            <h2 className="layer-title">{tr.layer1Title}</h2>
          </div>
          <button
            className="btn btn-sm"
            disabled={!matRecord}
            data-copied={copiedLattice ? 'true' : undefined}
            onClick={handleCopyLatticeJson}
          >
            <span className="btn-swap">
              <span className={copiedLattice ? 'is-hidden' : undefined} aria-hidden={copiedLattice}>
                {tr.copyLatticeJson}
              </span>
              <span className={!copiedLattice ? 'is-hidden' : undefined} aria-hidden={!copiedLattice}>
                {tr.copied}
              </span>
            </span>
          </button>
        </div>
        <div className="layer-body">
          <div className="inv-grid">
            {/* Slot 1: Structured 2×2 Core Invariants */}
            <div className="inv-card inv-card-spec">
              <div className="inv-spec-grid">
                <div className="inv-spec-cell">
                  <span className="inv-spec-label">
                    <Tip id="L"><RichMath text={tr.invLinearSystem} /></Tip>
                  </span>
                  <div className="inv-spec-val">
                    <MathTex tex={`(${entry.Ltex})`} />
                  </div>
                </div>
                <div className="inv-spec-cell">
                  <span className="inv-spec-label">
                    <Tip id="roots"><RichMath text={tr.invRootSystem} /></Tip>
                  </span>
                  <div className="inv-spec-val">
                    <MathTex
                      tex={
                        entry.roots === '0'
                          ? '\\varnothing'
                          : entry.roots.replace(/([A-Z])(\d+)/g, '$1_{$2}')
                      }
                    />
                  </div>
                </div>
                <div className="inv-spec-cell">
                  <span className="inv-spec-label">
                    <Tip id="lattices"><RichMath text={tr.invLattices} /></Tip>
                  </span>
                  <div className="inv-spec-val inv-spec-stack">
                    <span>
                      <MathTex tex={`\\operatorname{rk} R = ${entry.rkR},\\; \\det R = ${entry.detR}`} />
                    </span>
                    <span>
                      <MathTex tex={`\\operatorname{rk} Q = ${entry.rkQ},\\; \\operatorname{rk} T = ${entry.rkT}`} />
                    </span>
                  </div>
                </div>
                <div className="inv-spec-cell">
                  <span className="inv-spec-label">
                    <Tip id="indices"><RichMath text={tr.invIndex} /></Tip>
                  </span>
                  <div className="inv-spec-val">
                    <MathTex tex={`s = ${entry.s},\\; h = ${entry.h}`} />
                  </div>
                </div>
              </div>
            </div>

            {/* Slot 2: Fixed-position Gram Matrix G_T Card */}
            <div className="inv-card inv-card-gt">
              <div className="inv-card-head">
                <span className="inv-card-title">
                  <Tip id="gramT"><RichMath text={tr.invGramT} /></Tip>
                </span>
                <span className="inv-card-meta">
                  <MathTex
                    tex={
                      entry.rkT > 0
                        ? `\\det T = ${entry.detT}`
                        : '\\operatorname{rk} T = 0'
                    }
                  />
                </span>
              </div>
              <div className="inv-card-body">
                {entry.rkT === 0 ? (
                  <span className="muted inv-gt-empty">
                    <MathTex tex="T = 0" />
                  </span>
                ) : tGramTex ? (
                  <div className={`inv-gt-math ${entry.rkT >= 4 ? 'is-compact' : ''}`}>
                    <MathTex tex={tGramTex} />
                  </div>
                ) : (
                  <span className="muted">…</span>
                )}
              </div>
            </div>

            {/* Slot 3: Fixed-width Boundary Cycle Card */}
            <div className="inv-card inv-card-boundary">
              <div className="inv-card-head">
                <span className="inv-card-title">
                  <Tip id="boundary">{tr.boundaryTitle}</Tip>
                </span>
                <span className="inv-card-meta">
                  <MathTex tex={`n = ${entry.n}`} />
                </span>
              </div>
              <div className="inv-card-body">
                <BoundaryDiagram squares={entry.sq} counts={entry.cnt} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* LAYER 2: REPRESENTATIVE GEOMETRY & MUTATIONS                          */}
      {/* ===================================================================== */}
      <section className="layer-section">
        <div className="layer-header">
          <div>
            <span className="layer-tag">
              <RichMath text={tr.layer2Tag} />
            </span>
            <h2 className="layer-title">{tr.layer2Title}</h2>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <button
              className="btn btn-sm"
              aria-pressed={autoReduce}
              onClick={() => setAutoReduce((v) => !v)}
            >
              <span className="btn-swap">
                <span className={autoReduce ? 'is-hidden' : undefined} aria-hidden={autoReduce}>
                  {tr.autoReduce}: OFF
                </span>
                <span className={!autoReduce ? 'is-hidden' : undefined} aria-hidden={!autoReduce}>
                  {tr.autoReduce}: ON
                </span>
              </span>
            </button>
            <button className="btn btn-sm btn-accent" onClick={handleReduceNow}>
              {tr.reduceNow}
            </button>
            <button className="btn btn-sm" disabled={!history.length} onClick={handleUndo}>
              {tr.undoMutation}
            </button>
            <button className="btn btn-sm" disabled={!isDirty} onClick={handleReset}>
              {tr.resetSeed}
            </button>
            <button
              className="btn btn-sm"
              data-copied={copied ? 'true' : undefined}
              onClick={handleCopySeed}
            >
              <span className="btn-swap">
                <span className={copied ? 'is-hidden' : undefined} aria-hidden={copied}>
                  {tr.copySeed}
                </span>
                <span className={!copied ? 'is-hidden' : undefined} aria-hidden={!copied}>
                  {tr.copied}
                </span>
              </span>
            </button>
          </div>
        </div>

        <div className="layer-body">
          {/* Click Mode & Mutation Breadcrumb */}
          <div className="mut-bar">
            <div className="segmented" aria-label="Vertex click mode">
              <button
                aria-pressed={!mutationMode}
                onClick={() => handleSwitchMode(false)}
              >
                {tr.modePin}
              </button>
              <button
                aria-pressed={mutationMode}
                onClick={() => handleSwitchMode(true)}
              >
                <RichMath text={tr.modeMutate} />
              </button>
            </div>
            <span className="mut-sep" aria-hidden="true" />
            <span style={{ fontWeight: 700 }}>{tr.mutationPath}:</span>
            <span className="mut-crumb">{tr.representative}</span>
            {history.map((step, i) => (
              <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span className="muted">→</span>
                <span className="mut-crumb">
                  <MathTex tex={`\\mu_{${step.vertexIdx + 1}}`} />
                </span>
              </span>
            ))}
            {history.length === 0 && (
              <span className="muted" style={{ fontSize: 12.5 }}>
                <RichMath text={mutationMode ? tr.clickToMutate : tr.clickToPin} />
              </span>
            )}
          </div>

          {/* Interactive Fan + Polygon Side by Side */}
          <div className="geom-grid">
            {/* Fan Box */}
            <div className="diagram-box">
              <div className="diagram-box-head">
                <div className="segmented" aria-label="Fan drawing mode">
                  <button
                    aria-pressed={fanMode === 'circle'}
                    onClick={() => setFanMode('circle')}
                  >
                    {tr.fanModeCircle}
                  </button>
                  <button
                    aria-pressed={fanMode === 'lattice'}
                    onClick={() => setFanMode('lattice')}
                  >
                    {tr.fanModeLattice}
                  </button>
                  <button
                    aria-pressed={fanMode === 'uniform'}
                    onClick={() => setFanMode('uniform')}
                  >
                    {tr.fanModeUniform}
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    className="btn btn-sm"
                    aria-pressed={showLabels}
                    onClick={() => setShowLabels((v) => !v)}
                  >
                    {tr.showLabels}
                  </button>
                </div>
              </div>

              <FanDiagram
                seed={viewSeed}
                mode={fanMode}
                charX={charXView}
                activeJ={activeJ}
                onHoverJ={setHoveredJ}
                onClickJ={handleClickJ}
                onClearPin={handleClearPin}
                mutationMode={mutationMode}
                onSetCharX={handleSetCharXView}
                characterOrbit={characterOrbit}
                lang={lang}
                showLabels={showLabels}
                mutationAnim={mutationAnim}
              />

              {/* Legend reflecting current primitive character x (+ / - / 0) */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 6 }}>
                <span className="badge badge-origin">
                  <MathTex tex="x(v_i) > 0" /> : <RichMath text={tr.roleZero} />
                </span>
                <span className="badge badge-inf">
                  <MathTex tex="x(v_i) < 0" /> : <RichMath text={tr.roleInf} />
                </span>
                <span className="badge badge-finite">
                  <MathTex tex="x(v_i) = 0" /> : <RichMath text={tr.roleFinite} />
                </span>
              </div>

              {/* Compact live projection readout & step controls right under the fan */}
              <div className="fan-proj-bar">
                <div className="fan-proj-readout">
                  <span className="fan-proj-label">{tr.projBarLabel}</span>
                  <RichMath
                    text={
                      lang === 'ja'
                        ? `$x = (${charXView[0]}, ${charXView[1]}),\\; r = ${qData.r}$ · 垂直 ${qData.f}`
                        : `$x = (${charXView[0]}, ${charXView[1]}),\\; r = ${qData.r}$ · ${qData.f} vertical`
                    }
                  />
                  {qData.maxAbsB === 1 && qData.invalidVertical.length === 0 && (
                    <span className="badge">{tr.unramifiedTag}</span>
                  )}
                </div>
                <div className="fan-proj-actions">
                  <button
                    className="btn btn-sm"
                    title={tr.stepCCW}
                    aria-label={tr.stepCCW}
                    onClick={() => handleStepCharX(1)}
                  >
                    ↺
                  </button>
                  <button
                    className="btn btn-sm"
                    title={tr.stepCW}
                    aria-label={tr.stepCW}
                    onClick={() => handleStepCharX(-1)}
                  >
                    ↻
                  </button>
                  <button
                    className="btn btn-sm"
                    onClick={() => handleSetCharXView([-charXView[0], -charXView[1]])}
                  >
                    <MathTex tex="-x" />
                  </button>
                  <button
                    className="btn btn-sm"
                    disabled={charXView[0] === 1 && charXView[1] === 0}
                    onClick={handleAlignFanToX}
                  >
                    <RichMath text={tr.alignFanShort} />
                  </button>
                </div>
              </div>
            </div>

            {/* Polygon Box */}
            <div className="diagram-box">
              <div className="diagram-box-head">
                <span className="diagram-box-title">
                  <Tip id="polygon">{tr.polygonTitle}</Tip>
                </span>
                {isSquished && (
                  <button
                    className="btn btn-sm btn-accent"
                    onClick={() => setPolyReducedOverride((v) => !v)}
                  >
                    <span className="btn-swap">
                      <span className={polyReducedOverride ? 'is-hidden' : undefined} aria-hidden={polyReducedOverride}>
                        {`${tr.polygonSquished} · ${tr.polygonShowReduced}`}
                      </span>
                      <span className={!polyReducedOverride ? 'is-hidden' : undefined} aria-hidden={!polyReducedOverride}>
                        {tr.polygonShowCurrent}
                      </span>
                    </span>
                  </button>
                )}
              </div>

              <div className="diagram-canvas">
                <PolygonDiagram
                  seed={viewSeed}
                  charX={charXView}
                  activeJ={activeJ}
                  onHoverJ={setHoveredJ}
                  onClickJ={handleClickJ}
                  onClearPin={handleClearPin}
                  mutationMode={mutationMode}
                  lang={lang}
                  useReduced={polyReducedOverride}
                  mutationAnim={mutationAnim}
                />
              </div>

              <div className="poly-metrics-bar">
                <div className="poly-stat-row">
                  <div className="poly-stat-cell">
                    <span className="poly-stat-label">
                      <Tip id="polyArea"><RichMath text={tr.polyArea} /></Tip>
                    </span>
                    <span className="poly-stat-val">
                      <MathTex tex={`${polygon.area}`} />
                    </span>
                  </div>
                  <div className="poly-stat-cell">
                    <span className="poly-stat-label">
                      <Tip id="polyInt"><RichMath text={tr.polyInt} /></Tip>
                    </span>
                    <span className="poly-stat-val">
                      <MathTex tex={`${polygon.interiorLatticePoints}`} />
                    </span>
                  </div>
                  <div className="poly-stat-cell">
                    <span className="poly-stat-label">
                      <Tip id="g"><RichMath text={tr.polyGenus} /></Tip>
                    </span>
                    <span className="poly-stat-val">
                      <MathTex tex={`${polygon.genus}`} />
                    </span>
                  </div>
                </div>
                <div className="poly-formula-row">
                  <MathTex
                    tex={`g = 1 + \\operatorname{Area}(P) - \\tfrac{1}{2}\\sum_i d_i^2 = \\operatorname{int}(P) - \\sum_i \\binom{d_i}{2} = ${polygon.genus}`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* LAYER 3: PRIMITIVE-CHARACTER DEGREE-1 q-CONNECTION                    */}
      {/* ===================================================================== */}
      <section className="layer-section">
        <div className="layer-header">
          <div>
            <span className="layer-tag">
              <RichMath text={tr.layer3Tag} />
            </span>
            <h2 className="layer-title">
              <RichMath text={tr.layer3Title} />
            </h2>
          </div>
        </div>
        <div className="layer-body">
          <QConnectionPanel
            q={qData}
            genus={entry.g}
            lang={lang}
            notableCharacters={notableCharacters}
            activeJ={activeJ}
            onHoverJ={setHoveredJ}
            onClickJ={handleClickJ}
            onSetCharX={handleSetCharXView}
            onSetShiftK={setShiftK}
          />
        </div>
      </section>

      {/* Bottom Navigation Bar (mirrors top nav so users never have to scroll back up) */}
      <div className="detail-nav detail-nav-bottom">
        <button className="btn" onClick={onBack}>
          {tr.backToCatalogue}
        </button>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="btn btn-sm detail-nav-btn"
            disabled={!prevId}
            onClick={() => prevId && onNavigate(prevId)}
          >
            {tr.prevEntry} {prevId ?? ''}
          </button>
          <button
            className="btn btn-sm detail-nav-btn"
            disabled={!nextId}
            onClick={() => nextId && onNavigate(nextId)}
          >
            {nextId ?? ''} {tr.nextEntry}
          </button>
        </div>
      </div>
    </div>
  );
}
