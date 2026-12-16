import { useEffect, useLayoutEffect, useState, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '@/lib/api';
import { PropertyGridCard } from '@/components/PropertyGridCard';
import { PropertyFilterBar } from '@/components/PropertyFilterBar';
import { useLanguage } from '@/context/LanguageContext';
import type { Property, PropertyFilters } from '@/types';

const FILTER_KEYS: (keyof PropertyFilters)[] = [
  'code',
  'minArea',
  'maxArea',
  'minPrice',
  'maxPrice',
  'neighborhood',
  'floor',
  'facing',
  'streetWidth',
  'minStreetWidth',
  'maxStreetWidth',
  'propertyType',
  'transactionType',
];

function filtersFromSearchParams(params: URLSearchParams): PropertyFilters {
  const f: PropertyFilters = {};
  for (const key of FILTER_KEYS) {
    const val = params.get(key);
    if (val && val !== 'all') f[key] = val;
  }
  return f;
}

function getFilterKey(f: PropertyFilters): string {
  const q = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const v = f[key];
    if (v && v !== 'all') q.set(key, v);
  }
  return q.toString();
}

function buildQuery(f: PropertyFilters, page: number, limit: number) {
  const q = new URLSearchParams();
  Object.entries(f).forEach(([k, v]) => {
    if (v && v !== 'all') q.set(k, v);
  });
  q.set('page', String(page));
  q.set('limit', String(limit));
  return `?${q.toString()}`;
}

type FeedSnapshot = {
  filterKey: string;
  properties: Property[];
  page: number;
  hasMore: boolean;
  totalCount: number | undefined;
  windowScrollY: number;
  appMainScrollTop: number;
  savedAt: number;
};

const SNAPSHOT_TTL_MS = 10 * 60 * 1000;
let savedFeedSnapshot: FeedSnapshot | null = null;

function getValidSnapshot(filterKey: string): FeedSnapshot | null {
  if (!savedFeedSnapshot) return null;
  if (savedFeedSnapshot.filterKey !== filterKey) return null;
  if (savedFeedSnapshot.properties.length === 0) return null;
  if (Date.now() - savedFeedSnapshot.savedAt > SNAPSHOT_TTL_MS) return null;
  return savedFeedSnapshot;
}

function readScrollPositions() {
  const appMain = document.querySelector('.app-main') as HTMLElement | null;
  return {
    windowScrollY: window.scrollY || document.documentElement.scrollTop || 0,
    appMainScrollTop: appMain ? appMain.scrollTop : 0,
  };
}

function applyScrollPositions(windowScrollY: number, appMainScrollTop: number) {
  const appMain = document.querySelector('.app-main') as HTMLElement | null;
  if (appMain && appMainScrollTop > 0) {
    appMain.scrollTop = appMainScrollTop;
  }
  if (windowScrollY > 0) {
    window.scrollTo({ top: windowScrollY, left: 0, behavior: 'auto' });
  }
}

export function ListingsPage() {
  const { t, tr } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFiltersState] = useState<PropertyFilters>(() =>
    filtersFromSearchParams(searchParams),
  );

  const initialFilterKey = getFilterKey(filters);
  const restoredSnapshotRef = useRef<FeedSnapshot | null>(getValidSnapshot(initialFilterKey));
  const skipInitialFetchRef = useRef<boolean>(Boolean(restoredSnapshotRef.current));

  const setFilters = useCallback(
    (next: PropertyFilters) => {
      savedFeedSnapshot = null;
      restoredSnapshotRef.current = null;
      skipInitialFetchRef.current = false;
      setFiltersState(next);
      const q = new URLSearchParams();
      for (const key of FILTER_KEYS) {
        const v = next[key];
        if (v && v !== 'all') q.set(key, v);
      }
      setSearchParams(q, { replace: true });
    },
    [setSearchParams],
  );
  const [properties, setProperties] = useState<Property[]>(
    () => restoredSnapshotRef.current?.properties ?? [],
  );
  const [initialLoading, setInitialLoading] = useState<boolean>(
    () => !restoredSnapshotRef.current,
  );
  const [loadingMore, setLoadingMore] = useState(false);

  const [page, setPage] = useState<number>(() => restoredSnapshotRef.current?.page ?? 1);
  const [hasMore, setHasMore] = useState<boolean>(() => restoredSnapshotRef.current?.hasMore ?? true);

  const [totalCount, setTotalCount] = useState<number | undefined>(
    () => restoredSnapshotRef.current?.totalCount,
  );
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const observerTarget = useRef<HTMLDivElement | null>(null);
  const scrollPosRef = useRef({
    windowScrollY: restoredSnapshotRef.current?.windowScrollY ?? 0,
    appMainScrollTop: restoredSnapshotRef.current?.appMainScrollTop ?? 0,
  });
  const latestStateRef = useRef({
    filterKey: initialFilterKey,
    properties,
    page,
    hasMore,
    totalCount,
  });

  latestStateRef.current = {
    filterKey: getFilterKey(filters),
    properties,
    page,
    hasMore,
    totalCount,
  };

  // Restore exact scroll position before paint when returning from a property detail page
  useLayoutEffect(() => {
    const snap = restoredSnapshotRef.current;
    if (!snap) return;
    restoredSnapshotRef.current = null;

    applyScrollPositions(snap.windowScrollY, snap.appMainScrollTop);
    const raf1 = requestAnimationFrame(() => {
      applyScrollPositions(snap.windowScrollY, snap.appMainScrollTop);
    });
    const timer = window.setTimeout(() => {
      applyScrollPositions(snap.windowScrollY, snap.appMainScrollTop);
    }, 60);

    return () => {
      cancelAnimationFrame(raf1);
      clearTimeout(timer);
    };
  }, []);

  // Continuously capture scroll position (both window and .app-main) and persist snapshot on unmount
  useEffect(() => {
    const appMain = document.querySelector('.app-main') as HTMLElement | null;
    const onScroll = () => {
      scrollPosRef.current = readScrollPositions();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    appMain?.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      appMain?.removeEventListener('scroll', onScroll);
      const s = latestStateRef.current;
      if (s.properties.length > 0) {
        savedFeedSnapshot = {
          filterKey: s.filterKey,
          properties: s.properties,
          page: s.page,
          hasMore: s.hasMore,
          totalCount: s.totalCount,
          windowScrollY: scrollPosRef.current.windowScrollY,
          appMainScrollTop: scrollPosRef.current.appMainScrollTop,
          savedAt: Date.now(),
        };
      }
    };
  }, []);

  // Fetch initial batch when filters change
  useEffect(() => {
    if (skipInitialFetchRef.current && retryTick === 0) {
      skipInitialFetchRef.current = false;
      return;
    }

    setPage(1);
    setHasMore(true);
    setInitialLoading(true);
    setTotalCount(undefined);
    setFetchError(null);

    const query = buildQuery(filters, 1, 24);
    api
      .get<{ data: Property[]; meta: any }>(`/api/properties${query}`, { auth: false, cacheMs: 15_000 })
      .then((res) => {
        setProperties(res.data);
        if (res.meta && typeof res.meta.totalCount === 'number') {
          setTotalCount(res.meta.totalCount);
        } else {
          setTotalCount(res.data.length);
        }

        if (res.meta && res.meta.currentPage >= res.meta.totalPages) {
          setHasMore(false);
        } else if (res.data.length < 24) {
          setHasMore(false);
        }
      })
      .catch((err) => {
        setProperties([]);
        setTotalCount(0);
        setHasMore(false);
        setFetchError(err instanceof Error ? err.message : 'Network error');
      })
      .finally(() => setInitialLoading(false));
  }, [filters, retryTick]);

  // Load next batch
  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore || initialLoading) return;

    setLoadingMore(true);
    const nextPage = page + 1;
    const query = buildQuery(filters, nextPage, 24);

    api
      .get<{ data: Property[]; meta: any }>(`/api/properties${query}`, { auth: false, cacheMs: 15_000 })
      .then((res) => {
        setProperties((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const newItems = res.data.filter((p) => !existingIds.has(p.id));
          return [...prev, ...newItems];
        });
        setPage(nextPage);

        if (res.meta && nextPage >= res.meta.totalPages) {
          setHasMore(false);
        } else if (res.data.length < 24) {
          setHasMore(false);
        }
      })
      .catch(() => {
        setHasMore(false);
      })
      .finally(() => setLoadingMore(false));
  }, [page, filters, hasMore, loadingMore, initialLoading]);

  // Infinite scroll intersection observer
  useEffect(() => {
    const target = observerTarget.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore && !initialLoading) {
          loadMore();
        }
      },
      { rootMargin: '400px' }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [loadMore, hasMore, loadingMore, initialLoading]);

  return (
    <div className="app-page pt-0">
      <div className="sticky top-0 z-30 -mx-4 border-b border-royal-800/70 bg-royal-950/95 px-4 pt-1 pb-2 backdrop-blur-xl shadow-lg shadow-black/20 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0">
        <PropertyFilterBar
          filters={filters}
          onChange={setFilters}
          resultCount={initialLoading ? undefined : totalCount}
        />
      </div>

      <div className="-mx-4 mt-2">
        {initialLoading ? (
          <div className="app-feed-grid">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="property-grid-skeleton" />
            ))}
          </div>
        ) : fetchError ? (
          <div className="app-empty mx-4 flex flex-col items-center gap-3 text-center">
            <p className="text-royal-200">
              {tr('پەیوەندی بە سێرڤەرەوە سەرکەوتوو نەبوو', 'فشل الاتصال بالخادم', 'Failed to connect to the server')}
            </p>
            <p className="text-xs text-royal-400" dir="ltr">{fetchError}</p>
            <button
              type="button"
              onClick={() => setRetryTick((n) => n + 1)}
              className="btn-gold px-5 py-2 text-sm"
            >
              {tr('هەوڵدانەوە', 'إعادة المحاولة', 'Try again')}
            </button>
          </div>
        ) : properties.length === 0 ? (
          <div className="app-empty mx-4">
            <p>{t.listings.empty}</p>
          </div>
        ) : (
          <div className="app-feed-grid">
            {properties.map((p) => (
              <PropertyGridCard key={p.id} property={p} />
            ))}
          </div>
        )}

        {/* Intersection sentinel for smooth lazy loading */}
        <div ref={observerTarget} className="h-10 w-full" />

        {loadingMore && (
          <div className="my-6 flex justify-center">
            <div className="flex items-center gap-2 text-sm text-gold-400">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-gold-400 border-t-transparent" />
              <span>{t.common?.loading || 'Loading more...'}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
