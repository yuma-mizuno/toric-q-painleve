import { useMemo, type Dispatch, type SetStateAction } from 'react';
import type {
  CatalogueEntry,
  CatalogueListState,
  CatalogueSortDir,
  CatalogueSortKey,
  FanMode,
  Lang,
} from '../types';
import { applySL2 } from '../math/seed';
import { t } from '../i18n';
import { FanDiagram } from './FanDiagram';
import { PolygonDiagram } from './PolygonDiagram';
import { MathTex } from './MathTex';

interface CatalogueListProps {
  entries: CatalogueEntry[];
  lang: Lang;
  state: CatalogueListState;
  onChangeState: Dispatch<SetStateAction<CatalogueListState>>;
  onSelectEntry: (id: string) => void;
}

const DEFAULT_DIR: Record<CatalogueSortKey, CatalogueSortDir> = {
  catalogue: 'asc',
  rkR: 'desc',
  rho: 'asc',
  m: 'desc',
  n: 'asc',
  s: 'asc',
  detR: 'asc',
};

const PAGE_SIZE_TABLE = 60;
const PAGE_SIZE_GRID = 36;

/**
 * Normalize a query or target string for forgiving mathematical search:
 * lowercases, unifies Unicode minus to ASCII '-', and strips spaces,
 * braces, parentheses, and underscores.
 */
function normMathQuery(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[−–]/g, '-')
    .replace(/[\s{}()_]/g, '');
}

function matchesSearch(e: CatalogueEntry, rawQuery: string): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;
  const q = normMathQuery(trimmed);
  if (!q) return true;

  // Strip optional leading "l=" when searching by divisor class L
  const qL = q.startsWith('l=') ? q.slice(2) : q;

  // 1. Catalogue ID
  if (normMathQuery(e.id).includes(q)) return true;

  // 2. Root system Phi (including empty / ∅ / 0)
  const normRoots = normMathQuery(e.roots);
  if (e.roots === '0') {
    if (q === '0' || q === '∅' || q === 'empty' || q === 'none') return true;
  } else if (normRoots.includes(q)) {
    return true;
  }

  // 3. Divisor class L — compact notation (ignoring spaces, braces, parens: e.g. 6;2^8,1^2 or 6; 2^{8})
  if (normMathQuery(e.Ltex).includes(qL)) return true;

  // 4. Divisor class L — expanded vector (e.g. 6;2,2,2,2,2,2,2,2,1,1 or 6,2,2,...)
  if (e.L.length > 0) {
    const expandedSemi = `${e.L[0]};${e.L.slice(1).join(',')}`;
    const expandedComma = e.L.join(',');
    if (expandedSemi.includes(qL) || expandedComma.includes(qL)) return true;
  }

  // 5. Boundary self-intersections (-D_j^2): match comma or space separated forms
  const sqComma = e.sq.map((x) => -x).join(',');
  const sqSpace = e.sq.map((x) => -x).join(' ');
  if (sqComma.includes(q) || sqSpace.includes(trimmed.replace(/[()]/g, '').trim())) {
    return true;
  }

  return false;
}

export function CatalogueList({
  entries,
  lang,
  state,
  onChangeState,
  onSelectEntry,
}: CatalogueListProps) {
  const tr = t(lang);
  const {
    genus,
    query,
    rkRFilter,
    rhoFilter,
    indexFilter,
    sortBy,
    sortDir,
    viewMode,
    thumbFanMode,
    page,
  } = state;

  const patch = (partial: Partial<CatalogueListState>) =>
    onChangeState((prev) => ({ ...prev, ...partial }));

  const { availableGenera, genusCounts } = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const e of entries) counts[e.g] = (counts[e.g] || 0) + 1;
    const genera = Object.keys(counts)
      .map(Number)
      .sort((a, b) => a - b);
    return { availableGenera: genera, genusCounts: counts };
  }, [entries]);

  const rhoOptions = useMemo(() => {
    const set = new Set<number>();
    for (const e of entries) {
      if (genus === 'ALL' || e.g === genus) set.add(e.rho);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [entries, genus]);

  const rkROptions = useMemo(() => {
    const set = new Set<number>();
    for (const e of entries) {
      if (genus === 'ALL' || e.g === genus) set.add(e.rkR);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [entries, genus]);

  const indexOptions = useMemo(() => {
    const set = new Set<number>();
    for (const e of entries) {
      if (genus === 'ALL' || e.g === genus) set.add(e.s);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [entries, genus]);

  const selectSort = (nextKey: CatalogueSortKey) => {
    onChangeState((prev) => ({
      ...prev,
      sortBy: nextKey,
      sortDir: nextKey === prev.sortBy ? (prev.sortDir === 'asc' ? 'desc' : 'asc') : DEFAULT_DIR[nextKey],
      page: 0,
    }));
  };

  const filtered = useMemo(() => {
    const res = entries.filter((e) => {
      if (genus !== 'ALL' && e.g !== genus) return false;
      if (rhoFilter !== 'ALL' && e.rho !== Number(rhoFilter)) return false;
      if (rkRFilter !== 'ALL' && e.rkR !== Number(rkRFilter)) return false;
      if (indexFilter !== 'ALL' && e.s !== Number(indexFilter)) return false;
      return matchesSearch(e, query);
    });
    if (sortBy === 'catalogue' && sortDir === 'asc') return res;
    const sign = sortDir === 'asc' ? 1 : -1;
    const cmpId = (a: CatalogueEntry, b: CatalogueEntry) =>
      a.g - b.g || Number(a.id.split('-')[1]) - Number(b.id.split('-')[1]);
    return [...res].sort((a, b) => {
      if (sortBy === 'catalogue') return sign * cmpId(a, b);
      let diff = 0;
      if (sortBy === 'rkR') diff = a.rkR - b.rkR || a.detR - b.detR;
      else if (sortBy === 'rho') diff = a.rho - b.rho;
      else if (sortBy === 'm') diff = a.m - b.m;
      else if (sortBy === 'n') diff = a.n - b.n;
      else if (sortBy === 's') diff = a.s - b.s;
      else diff = a.detR - b.detR;
      return diff !== 0 ? sign * diff : cmpId(a, b);
    });
  }, [entries, genus, query, rhoFilter, rkRFilter, indexFilter, sortBy, sortDir]);

  const pageSize = viewMode === 'table' ? PAGE_SIZE_TABLE : PAGE_SIZE_GRID;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageStart = filtered.length === 0 ? 0 : safePage * pageSize + 1;
  const pageEnd = Math.min(filtered.length, (safePage + 1) * pageSize);
  const pageItems = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const hasActiveFilter =
    query.trim() !== '' ||
    rkRFilter !== 'ALL' ||
    rhoFilter !== 'ALL' ||
    indexFilter !== 'ALL';

  const changeGenus = (g: number | 'ALL') => {
    patch({ genus: g, rhoFilter: 'ALL', rkRFilter: 'ALL', indexFilter: 'ALL', page: 0 });
  };

  const clearFilters = () => {
    patch({ query: '', rkRFilter: 'ALL', rhoFilter: 'ALL', indexFilter: 'ALL', page: 0 });
  };

  const sortArrow = (key: CatalogueSortKey) =>
    sortBy === key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : '';

  const renderPagerControls = () =>
    totalPages > 1 ? (
      <div className="pager-controls">
        <span className="muted pager-page-label">
          {tr.pageOf(safePage + 1, totalPages)}
        </span>
        <button className="btn btn-sm" disabled={safePage === 0} onClick={() => patch({ page: 0 })} aria-label="First page">
          «
        </button>
        <button
          className="btn btn-sm"
          disabled={safePage === 0}
          onClick={() => patch({ page: Math.max(0, safePage - 1) })}
        >
          {tr.prevEntry}
        </button>
        <button
          className="btn btn-sm"
          disabled={safePage >= totalPages - 1}
          onClick={() => patch({ page: Math.min(totalPages - 1, safePage + 1) })}
        >
          {tr.nextEntry}
        </button>
        <button
          className="btn btn-sm"
          disabled={safePage >= totalPages - 1}
          onClick={() => patch({ page: totalPages - 1 })}
          aria-label="Last page"
        >
          »
        </button>
      </div>
    ) : null;

  return (
    <div>
      {/* Genus Tabs */}
      <div className="genus-tabs" role="tablist" aria-label="Genus filter">
        <button
          className="btn"
          aria-pressed={genus === 'ALL'}
          onClick={() => changeGenus('ALL')}
        >
          {tr.allGenus} ({entries.length.toLocaleString()})
        </button>
        {availableGenera.map((g) => (
          <button
            key={g}
            className="btn"
            aria-pressed={genus === g}
            onClick={() => changeGenus(g)}
          >
            {tr.genus(g)} ({genusCounts[g]?.toLocaleString() ?? 0})
          </button>
        ))}
      </div>

      {/* Filter & View Bar */}
      <div className="filter-bar">
        <div className="filter-group">
          <input
            type="search"
            className="input search-input"
            placeholder={tr.searchPlaceholder}
            value={query}
            onChange={(e) => patch({ query: e.target.value, page: 0 })}
          />
          <select
            className="select"
            value={rkRFilter}
            aria-label="Filter lattice rank rk R"
            onChange={(e) => patch({ rkRFilter: e.target.value, page: 0 })}
          >
            <option value="ALL">{tr.filterRkR}</option>
            {rkROptions.map((rk) => (
              <option key={rk} value={rk}>
                rk R = {rk}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={rhoFilter}
            aria-label="Filter Picard number"
            onChange={(e) => patch({ rhoFilter: e.target.value, page: 0 })}
          >
            <option value="ALL">{tr.filterRho}</option>
            {rhoOptions.map((r) => (
              <option key={r} value={r}>
                ρ = {r}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={indexFilter}
            aria-label="Filter saturation index"
            onChange={(e) => patch({ indexFilter: e.target.value, page: 0 })}
          >
            <option value="ALL">{tr.filterIndex}</option>
            {indexOptions.map((s) => (
              <option key={s} value={s}>
                s = {s}
              </option>
            ))}
          </select>
          <select
            className="select"
            value={sortBy}
            aria-label={tr.sortBy}
            onChange={(e) => {
              const k = e.target.value as CatalogueSortKey;
              patch({ sortBy: k, sortDir: DEFAULT_DIR[k], page: 0 });
            }}
          >
            <option value="catalogue">{tr.sortCatalogue}</option>
            <option value="rkR">{tr.sortRkR}</option>
            <option value="rho">{tr.sortRho}</option>
            <option value="m">{tr.sortM}</option>
            <option value="n">{tr.sortN}</option>
            <option value="s">{tr.sortS}</option>
            <option value="detR">{tr.sortDetR}</option>
          </select>
          <button
            className="btn btn-sm"
            onClick={() => patch({ sortDir: sortDir === 'asc' ? 'desc' : 'asc', page: 0 })}
            aria-label={sortDir === 'asc' ? tr.sortAsc : tr.sortDesc}
          >
            <span className="btn-swap">
              <span className={sortDir !== 'asc' ? 'is-hidden' : undefined} aria-hidden={sortDir !== 'asc'}>
                {tr.sortAsc}
              </span>
              <span className={sortDir === 'asc' ? 'is-hidden' : undefined} aria-hidden={sortDir === 'asc'}>
                {tr.sortDesc}
              </span>
            </span>
          </button>
          {hasActiveFilter && (
            <button className="btn btn-sm" onClick={clearFilters}>
              {tr.clearFilters}
            </button>
          )}
        </div>

        <div className="filter-group" style={{ flexShrink: 0 }}>
          <span className="muted" style={{ fontSize: 13 }}>
            {tr.showingCount(filtered.length, entries.length)}
          </span>
          <div className="segmented" aria-label="View mode">
            <button
              aria-pressed={viewMode === 'table'}
              onClick={() => {
                if (viewMode === 'table') return;
                const firstIdx = safePage * PAGE_SIZE_GRID;
                patch({ viewMode: 'table', page: Math.floor(firstIdx / PAGE_SIZE_TABLE) });
              }}
            >
              {tr.viewTable}
            </button>
            <button
              aria-pressed={viewMode === 'grid'}
              onClick={() => {
                if (viewMode === 'grid') return;
                const firstIdx = safePage * PAGE_SIZE_TABLE;
                patch({ viewMode: 'grid', page: Math.floor(firstIdx / PAGE_SIZE_GRID) });
              }}
            >
              {tr.viewGrid}
            </button>
          </div>
        </div>
      </div>

      {/* Top Pagination & Grid Thumbnail Style Bar */}
      {(totalPages > 1 || viewMode === 'grid') && (
        <div className="list-subbar" data-testid="top-pagination">
          <div className="list-subbar-left">
            <span className="muted pager-range-label">
              {tr.showingRange(pageStart, pageEnd, filtered.length)}
            </span>
            {renderPagerControls()}
          </div>
          {viewMode === 'grid' && (
            <div className="segmented" aria-label="Thumbnail fan style">
              {(['circle', 'lattice', 'uniform'] as FanMode[]).map((fm) => (
                <button
                  key={fm}
                  aria-pressed={thumbFanMode === fm}
                  onClick={() => patch({ thumbFanMode: fm })}
                >
                  {fm === 'circle' ? tr.fanModeCircle : fm === 'lattice' ? tr.fanModeLattice : tr.fanModeUniform}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Table View (fixed column layout: zero column jump across pages, horizontal scroll only when narrow) */}
      {viewMode === 'table' ? (
        <div className="table-wrap">
          <table className="cat-table">
            <colgroup>
              <col style={{ width: 88 }} />
              <col style={{ width: 44 }} />
              <col style={{ width: 190 }} />
              <col style={{ width: 50 }} />
              <col style={{ width: 50 }} />
              <col style={{ width: 50 }} />
              <col style={{ width: 46 }} />
              <col style={{ width: 188 }} />
              <col style={{ width: 70 }} />
              <col style={{ width: 76 }} />
              <col style={{ width: 460 }} />
            </colgroup>
            <thead>
              <tr>
                <th
                  className={`is-sortable ${sortBy === 'catalogue' ? 'is-sorted' : ''}`}
                  onClick={() => selectSort('catalogue')}
                >
                  ID{sortArrow('catalogue')}
                </th>
                <th>
                  <MathTex tex="g" />
                </th>
                <th>
                  <MathTex tex="L" />
                </th>
                <th
                  className={`is-sortable ${sortBy === 'rho' ? 'is-sorted' : ''}`}
                  onClick={() => selectSort('rho')}
                >
                  <MathTex tex={'\\rho'} />
                  {sortArrow('rho')}
                </th>
                <th
                  className={`is-sortable ${sortBy === 'm' ? 'is-sorted' : ''}`}
                  onClick={() => selectSort('m')}
                >
                  <MathTex tex="m" />
                  {sortArrow('m')}
                </th>
                <th
                  className={`is-sortable ${sortBy === 'n' ? 'is-sorted' : ''}`}
                  onClick={() => selectSort('n')}
                >
                  <MathTex tex="n" />
                  {sortArrow('n')}
                </th>
                <th
                  className={`is-sortable ${sortBy === 's' ? 'is-sorted' : ''}`}
                  onClick={() => selectSort('s')}
                >
                  <MathTex tex="s" />
                  {sortArrow('s')}
                </th>
                <th>
                  <MathTex tex={'\\Phi'} />
                </th>
                <th
                  className={`is-sortable ${sortBy === 'rkR' ? 'is-sorted' : ''}`}
                  onClick={() => selectSort('rkR')}
                >
                  <MathTex tex={'\\operatorname{rk} R'} />
                  {sortArrow('rkR')}
                </th>
                <th
                  className={`is-sortable ${sortBy === 'detR' ? 'is-sorted' : ''}`}
                  onClick={() => selectSort('detR')}
                >
                  <MathTex tex={'\\det R'} />
                  {sortArrow('detR')}
                </th>
                <th>
                  <MathTex tex={'(-D_j^2)'} />
                </th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((e) => (
                <tr key={e.id} onClick={() => onSelectEntry(e.id)}>
                  <td>
                    <span className="id-link">{e.id}</span>
                  </td>
                  <td className="num-cell">{e.g}</td>
                  <td>
                    <MathTex tex={`(${e.Ltex})`} />
                  </td>
                  <td className="num-cell">{e.rho}</td>
                  <td className="num-cell">{e.m}</td>
                  <td className="num-cell">{e.n}</td>
                  <td className="num-cell">{e.s}</td>
                  <td style={{ fontWeight: 600 }}>
                    <MathTex
                      tex={e.roots === '0' ? '\\varnothing' : e.roots.replace(/([A-Z])(\d+)/g, '$1_{$2}')}
                    />
                  </td>
                  <td className="num-cell">{e.rkR}</td>
                  <td className="num-cell">{e.detR}</td>
                  <td className="mono sq-cell">
                    ({e.sq.map((x) => -x).join(', ')})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* Visual Card Grid */
        <div className="card-grid">
          {pageItems.map((e) => {
            const dispSeed = applySL2(e.seed, e.disp);
            return (
              <div key={e.id} className="entry-card" onClick={() => onSelectEntry(e.id)}>
                <div className="entry-card-top">
                  <span className="id-link" style={{ fontSize: 16 }}>
                    {e.id}
                  </span>
                  <span className="badge">
                    <MathTex tex={`g=${e.g},\\; \\rho=${e.rho},\\; \\operatorname{rk} R=${e.rkR}`} />
                  </span>
                </div>
                <div className="entry-card-thumbs">
                  <FanDiagram seed={dispSeed} mode={thumbFanMode} compact width={135} height={115} />
                  <PolygonDiagram seed={dispSeed} compact width={135} height={115} />
                </div>
                <div className="entry-card-meta">
                  <span style={{ fontWeight: 600, color: 'var(--y-text)' }}>
                    <MathTex
                      tex={`\\Phi = ${e.roots === '0' ? '\\varnothing' : e.roots.replace(/([A-Z])(\d+)/g, '$1_{$2}')}`}
                    />
                  </span>
                  <span>
                    <MathTex tex={`n = ${e.n},\\; \\det R = ${e.detR}`} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Pagination */}
      {totalPages > 1 && (
        <div className="pagination" data-testid="bottom-pagination">
          <span className="muted pager-range-label">
            {tr.showingRange(pageStart, pageEnd, filtered.length)}
          </span>
          {renderPagerControls()}
        </div>
      )}
    </div>
  );
}
