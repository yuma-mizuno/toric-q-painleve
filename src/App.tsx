import { useEffect, useMemo, useState } from 'react';
import type { CatalogueEntry, CatalogueListState, Lang, Theme } from './types';
import { t } from './i18n';
import { CatalogueList } from './components/CatalogueList';
import { EntryDetail } from './components/EntryDetail';
import { NotationModal } from './components/NotationModal';
import { RichMath } from './components/MathTex';

function readHashId(): string | null {
  const h = window.location.hash.replace(/^#\/?/, '').trim();
  return h || null;
}

export function App() {
  const [entries, setEntries] = useState<CatalogueEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(readHashId);
  const [lang, setLang] = useState<Lang>('en');
  const [theme, setTheme] = useState<Theme>('light');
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

  useEffect(() => {
    fetch('./data/catalogue.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: CatalogueEntry[]) => {
        setEntries(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(String(err));
        setLoading(false);
      });
  }, []);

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

  const selectedIndex = useMemo(() => {
    if (!selectedId) return -1;
    return entries.findIndex((e) => e.id === selectedId);
  }, [entries, selectedId]);

  const selectedEntry = selectedIndex >= 0 ? entries[selectedIndex] : null;
  const prevId = selectedIndex > 0 ? entries[selectedIndex - 1].id : null;
  const nextId = selectedIndex >= 0 && selectedIndex + 1 < entries.length ? entries[selectedIndex + 1].id : null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand-btn" onClick={() => navigate(null)}>
          <h1 className="brand-title">
            <RichMath text={tr.siteTitle} />
          </h1>
        </button>

        <div className="topbar-controls">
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
        {loading && <div className="card" style={{ padding: 24 }}>Loading catalogue…</div>}
        {error && (
          <div className="card" style={{ padding: 24, color: 'var(--y-highlight)' }}>
            Failed to load catalogue data: {error}
          </div>
        )}
        {!loading && !error && selectedEntry && (
          <EntryDetail
            entry={selectedEntry}
            lang={lang}
            prevId={prevId}
            nextId={nextId}
            onBack={() => navigate(null)}
            onNavigate={(id) => navigate(id)}
          />
        )}
        {!loading && !error && !selectedEntry && (
          <CatalogueList
            entries={entries}
            lang={lang}
            state={listState}
            onChangeState={setListState}
            onSelectEntry={(id) => navigate(id)}
          />
        )}
      </main>

      <NotationModal
        open={notationOpen}
        lang={lang}
        totalClasses={entries.length}
        onClose={() => setNotationOpen(false)}
      />
    </div>
  );
}
