import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CatalogueEntry, CatalogueListState, CatalogueMeta, Lang, Theme } from './types';
import { t } from './i18n';
import { CatalogueList } from './components/CatalogueList';
import { EntryDetail } from './components/EntryDetail';
import { NotationModal } from './components/NotationModal';
import { RichMath } from './components/MathTex';
import { Tip, TipsProvider } from './components/Tip';

function readHashId(): string | null {
  const h = window.location.hash.replace(/^#\/?/, '').trim();
  return h || null;
}

function parseGenusFromId(id: string | null): number | null {
  if (!id) return null;
  const prefix = id.split('-')[0];
  const g = Number(prefix);
  return Number.isInteger(g) && g >= 1 ? g : null;
}

export function App() {
  const [meta, setMeta] = useState<CatalogueMeta | null>(null);
  const [buckets, setBuckets] = useState<Record<number, CatalogueEntry[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(readHashId);
  const [lang, setLang] = useState<Lang>('en');
  const [theme, setTheme] = useState<Theme>('light');
  const [tipsMode, setTipsMode] = useState(true);
  const [notationOpen, setNotationOpen] = useState(false);
  const [listState, setListState] = useState<CatalogueListState>({
    genus: 'ALL',
    query: '',
    rkRFilter: 'ALL',
    rhoFilter: 'ALL',
    indexFilter: 'ALL',
    sortBy: 'catalogue',
    sortDir: 'asc',
    viewMode: 'table',
    thumbFanMode: 'circle',
    page: 0,
  });

  const tr = t(lang);
  const loadedRef = useRef<Set<number>>(new Set());
  const inFlightRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    document.documentElement.dataset.yukiTheme = theme;
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const onHash = () => setSelectedId(readHashId());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const ensureGenera = useCallback((gs: number[]) => {
    const toFetch = gs.filter((g) => !loadedRef.current.has(g) && !inFlightRef.current.has(g));
    if (toFetch.length === 0) return;
    for (const g of toFetch) inFlightRef.current.add(g);

    Promise.all(
      toFetch.map((g) =>
        fetch(`./data/catalogue-g${g}.json`)
          .then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status} for g=${g}`);
            return res.json() as Promise<CatalogueEntry[]>;
          })
          .then((rows) => ({ g, rows }))
      )
    )
      .then((results) => {
        setBuckets((prev) => {
          const next = { ...prev };
          for (const { g, rows } of results) {
            next[g] = rows;
            loadedRef.current.add(g);
            inFlightRef.current.delete(g);
          }
          return next;
        });
      })
      .catch((err) => {
        for (const g of toFetch) inFlightRef.current.delete(g);
        setError(String(err));
      });
  }, []);

  useEffect(() => {
    fetch('./data/catalogue-meta.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<CatalogueMeta>;
      })
      .then((m) => {
        setMeta(m);
        setLoading(false);
        const hashG = parseGenusFromId(readHashId());
        if (hashG !== null && m.genera.includes(hashG)) {
          ensureGenera([hashG]);
        }
      })
      .catch((err) => {
        setError(String(err));
        setLoading(false);
      });
  }, [ensureGenera]);

  const selectedGenus = useMemo(() => {
    const g = parseGenusFromId(selectedId);
    if (g === null || !meta || !meta.genera.includes(g)) return null;
    return g;
  }, [selectedId, meta]);

  useEffect(() => {
    if (selectedGenus !== null) {
      ensureGenera([selectedGenus]);
    }
  }, [selectedGenus, ensureGenera]);

  const navigate = (id: string | null) => {
    if (id) {
      window.location.hash = `#/${id}`;
      setSelectedId(id);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } else {
      window.location.hash = '';
      setSelectedId(null);
    }
  };

  const { selectedEntry, prevId, nextId, detailLoading } = useMemo(() => {
    if (!selectedId || !meta || selectedGenus === null) {
      return { selectedEntry: null, prevId: null, nextId: null, detailLoading: false };
    }
    const list = buckets[selectedGenus];
    if (!list) {
      return { selectedEntry: null, prevId: null, nextId: null, detailLoading: true };
    }
    const idx = list.findIndex((e) => e.id === selectedId);
    if (idx < 0) {
      return { selectedEntry: null, prevId: null, nextId: null, detailLoading: false };
    }
    const gPos = meta.genera.indexOf(selectedGenus);
    const prev =
      idx > 0
        ? list[idx - 1].id
        : gPos > 0
          ? meta.lastId[String(meta.genera[gPos - 1])] ?? null
          : null;
    const next =
      idx + 1 < list.length
        ? list[idx + 1].id
        : gPos >= 0 && gPos + 1 < meta.genera.length
          ? meta.firstId[String(meta.genera[gPos + 1])] ?? null
          : null;
    return { selectedEntry: list[idx], prevId: prev, nextId: next, detailLoading: false };
  }, [selectedId, meta, selectedGenus, buckets]);

  return (
    <TipsProvider enabled={tipsMode} lang={lang}>
    <div className="app-shell">
      <header className="topbar">
        <button className="brand-btn" onClick={() => navigate(null)}>
          <h1 className="brand-title">
            <RichMath text={tr.siteTitle} />
          </h1>
        </button>

        <div className="topbar-controls">
          <Tip id="tipsBtn" unstyled>
            <button
              className="btn btn-sm"
              aria-pressed={tipsMode}
              onClick={() => setTipsMode((prev) => !prev)}
            >
              <span className="btn-swap">
                <span className={lang !== 'ja' ? 'is-hidden' : undefined} aria-hidden={lang !== 'ja'}>
                  {t('ja').tipsBtn}
                </span>
                <span className={lang !== 'en' ? 'is-hidden' : undefined} aria-hidden={lang !== 'en'}>
                  {t('en').tipsBtn}
                </span>
              </span>
            </button>
          </Tip>
          <button className="btn btn-sm btn-accent" onClick={() => setNotationOpen(true)}>
            <span className="btn-swap">
              <span className={lang !== 'ja' ? 'is-hidden' : undefined} aria-hidden={lang !== 'ja'}>
                {t('ja').notationBtn}
              </span>
              <span className={lang !== 'en' ? 'is-hidden' : undefined} aria-hidden={lang !== 'en'}>
                {t('en').notationBtn}
              </span>
            </span>
          </button>
          <div className="segmented" aria-label="Language">
            <button aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
              EN
            </button>
            <button aria-pressed={lang === 'ja'} onClick={() => setLang('ja')}>
              日本語
            </button>
          </div>
          <button
            className="btn btn-sm"
            onClick={() => setTheme((prev) => (prev === 'light' ? 'night' : 'light'))}
          >
            <span className="btn-swap">
              <span
                className={!(lang === 'ja' && theme === 'light') ? 'is-hidden' : undefined}
                aria-hidden={!(lang === 'ja' && theme === 'light')}
              >
                {t('ja').nightMode}
              </span>
              <span
                className={!(lang === 'ja' && theme === 'night') ? 'is-hidden' : undefined}
                aria-hidden={!(lang === 'ja' && theme === 'night')}
              >
                {t('ja').lightMode}
              </span>
              <span
                className={!(lang === 'en' && theme === 'light') ? 'is-hidden' : undefined}
                aria-hidden={!(lang === 'en' && theme === 'light')}
              >
                {t('en').nightMode}
              </span>
              <span
                className={!(lang === 'en' && theme === 'night') ? 'is-hidden' : undefined}
                aria-hidden={!(lang === 'en' && theme === 'night')}
              >
                {t('en').lightMode}
              </span>
            </span>
          </button>
        </div>
      </header>

      <main>
        {(loading || detailLoading) && (
          <div className="card" style={{ padding: 24 }}>
            {lang === 'ja' ? 'カタログを読み込み中…' : 'Loading catalogue…'}
          </div>
        )}
        {error && (
          <div className="card" style={{ padding: 24, color: 'var(--y-highlight)' }}>
            Failed to load catalogue data: {error}
          </div>
        )}
        {!loading && !error && !detailLoading && selectedEntry && (
          <EntryDetail
            entry={selectedEntry}
            lang={lang}
            prevId={prevId}
            nextId={nextId}
            onBack={() => navigate(null)}
            onNavigate={(id) => navigate(id)}
          />
        )}
        {!loading && !error && !detailLoading && !selectedEntry && meta && (
          <CatalogueList
            meta={meta}
            buckets={buckets}
            ensureGenera={ensureGenera}
            lang={lang}
            state={listState}
            onChangeState={setListState}
            onSelectEntry={(id) => navigate(id)}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="site-footer-left">
          <RichMath text={tr.siteTitle} />
          <span className="site-footer-sep" aria-hidden="true">·</span>
          <a
            href="https://github.com/yuma-mizuno/toric-q-painleve/blob/main/LICENSE"
            target="_blank"
            rel="noopener noreferrer"
          >
            Apache-2.0
          </a>
        </div>
        <nav className="site-footer-links" aria-label="External links">
          <a
            href="https://hexagonmath.org/2612.12194v1"
            target="_blank"
            rel="noopener noreferrer"
          >
            {tr.footerPaper}
          </a>
          <span className="site-footer-sep" aria-hidden="true">·</span>
          <a
            href="https://doi.org/10.5281/zenodo.25859330"
            target="_blank"
            rel="noopener noreferrer"
          >
            DOI
          </a>
          <span className="site-footer-sep" aria-hidden="true">·</span>
          <a
            href="https://github.com/yuma-mizuno/toric-q-painleve"
            target="_blank"
            rel="noopener noreferrer"
          >
            {tr.footerGithub}
          </a>
          <span className="site-footer-sep" aria-hidden="true">·</span>
          <a
            href="https://github.com/yuma-mizuno/toric-q-painleve/issues"
            target="_blank"
            rel="noopener noreferrer"
          >
            {tr.footerFeedback}
          </a>
        </nav>
      </footer>

      <NotationModal
        open={notationOpen}
        lang={lang}
        totalClasses={meta?.total ?? 0}
        onClose={() => setNotationOpen(false)}
      />
    </div>
    </TipsProvider>
  );
}
