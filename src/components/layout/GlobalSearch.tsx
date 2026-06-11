"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, Building2, FileText, MapPin, Loader2, X } from "lucide-react";

type SearchItem = {
  id: string;
  title: string;
  subtitle: string | null;
  badge: string | null;
  // entreprise extras
  present_sigtas?: boolean;
  present_svl?: boolean;
  present_prematrice?: boolean;
  // permis extras
  flag_risque_fiscal?: boolean;
  annee_dossier?: number | null;
};

type SearchResults = {
  entreprises: SearchItem[];
  permis: SearchItem[];
  parcelles: SearchItem[];
};

type FlatItem = SearchItem & { kind: "entreprise" | "permis" | "parcelle" };

function SrcDots({ item }: { item: SearchItem }) {
  const dots = [
    { ok: item.present_sigtas, label: "S" },
    { ok: item.present_svl, label: "V" },
    { ok: item.present_prematrice, label: "P" },
  ];
  return (
    <span className="flex gap-0.5 shrink-0">
      {dots.map((d) => (
        <span
          key={d.label}
          className={`text-[9px] font-mono leading-none ${d.ok ? "text-green-600" : "text-muted-foreground/30"}`}
        >
          ●
        </span>
      ))}
    </span>
  );
}

function EtatDot({ etat }: { etat: string | null }) {
  if (!etat) return null;
  const lc = etat.toLowerCase();
  const color = lc.includes("accord")
    ? "text-green-600"
    : lc.includes("refus")
      ? "text-red-500"
      : "text-yellow-500";
  return <span className={`text-[10px] font-medium ${color} truncate`}>{etat}</span>;
}

export function GlobalSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [focusIdx, setFocusIdx] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Build flat list for keyboard navigation
  const flat: FlatItem[] = results
    ? [
        ...results.entreprises.map((e) => ({ ...e, kind: "entreprise" as const })),
        ...results.permis.map((p) => ({ ...p, kind: "permis" as const })),
        ...results.parcelles.map((c) => ({ ...c, kind: "parcelle" as const })),
      ]
    : [];

  const hasResults = flat.length > 0;

  const navigate = useCallback(
    (item: FlatItem) => {
      setOpen(false);
      setQuery("");
      setResults(null);
      if (item.kind === "entreprise") {
        router.push(`/entreprises?search=${encodeURIComponent(item.id)}`);
      } else if (item.kind === "permis") {
        router.push(`/permis?search=${encodeURIComponent(item.id)}`);
      } else {
        router.push(`/cadastreMap?nicad=${encodeURIComponent(item.id)}`);
      }
    },
    [router],
  );

  // Debounced fetch
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults(null);
      setOpen(false);
      setLoading(false);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data: SearchResults = await res.json();
          setResults(data);
          setOpen(true);
          setFocusIdx(-1);
        }
      } catch {
        /* silent */
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  // Click outside
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusIdx((i) => Math.min(i + 1, flat.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && focusIdx >= 0) {
      e.preventDefault();
      navigate(flat[focusIdx]);
    } else if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  function clear() {
    setQuery("");
    setResults(null);
    setOpen(false);
    inputRef.current?.focus();
  }

  const totalResults = flat.length;

  return (
    <div ref={containerRef} className="relative hidden md:flex flex-1 max-w-sm mx-4">
      {/* Input */}
      <div className="relative w-full">
        <Search
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (results && totalResults > 0) setOpen(true);
          }}
          placeholder="Rechercher NINEA, dossier, NICAD…"
          className="w-full bg-muted/50 border border-border rounded-lg pl-9 pr-8 py-1.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
        {loading && (
          <Loader2
            size={13}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground animate-spin"
          />
        )}
        {!loading && query && (
          <button
            onClick={clear}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded"
          >
            <X size={12} />
          </button>
        )}
      </div>

      {/* Dropdown */}
      {open && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-card border border-border rounded-xl shadow-xl z-50 overflow-hidden max-h-[480px] overflow-y-auto">
          {!hasResults && !loading && (
            <p className="text-sm text-muted-foreground text-center py-6">
              Aucun résultat pour &quot;{query}&quot;
            </p>
          )}

          {results && results.entreprises.length > 0 && (
            <Section
              icon={<Building2 size={12} />}
              label="Entreprises"
              count={results.entreprises.length}
            >
              {results.entreprises.map((item, i) => {
                const flatI = i;
                return (
                  <ResultRow
                    key={item.id}
                    item={item}
                    focused={focusIdx === flatI}
                    onMouseEnter={() => setFocusIdx(flatI)}
                    onClick={() => navigate({ ...item, kind: "entreprise" })}
                  >
                    <div className="flex items-center justify-between gap-2 w-full min-w-0">
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{item.title}</p>
                        <p className="text-[11px] text-muted-foreground font-mono truncate">
                          {item.id}
                        </p>
                        {item.subtitle && (
                          <p className="text-[11px] text-muted-foreground truncate">
                            {item.subtitle}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <SrcDots item={item} />
                        {item.badge && (
                          <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded whitespace-nowrap">
                            {item.badge}
                          </span>
                        )}
                      </div>
                    </div>
                  </ResultRow>
                );
              })}
            </Section>
          )}

          {results && results.permis.length > 0 && (
            <Section
              icon={<FileText size={12} />}
              label="Permis de construire"
              count={results.permis.length}
            >
              {results.permis.map((item, i) => {
                const flatI = (results?.entreprises.length ?? 0) + i;
                return (
                  <ResultRow
                    key={item.id}
                    item={item}
                    focused={focusIdx === flatI}
                    onMouseEnter={() => setFocusIdx(flatI)}
                    onClick={() => navigate({ ...item, kind: "permis" })}
                  >
                    <div className="flex items-center justify-between gap-2 w-full min-w-0">
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{item.title}</p>
                        <p className="text-[11px] text-muted-foreground font-mono truncate">
                          {item.id}
                          {item.annee_dossier ? ` · ${item.annee_dossier}` : ""}
                        </p>
                        {item.subtitle && (
                          <p className="text-[11px] text-muted-foreground truncate">
                            {item.subtitle}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.flag_risque_fiscal && (
                          <span className="text-[10px] font-medium text-red-600 bg-red-50 px-1.5 py-0.5 rounded whitespace-nowrap">
                            Risque fiscal
                          </span>
                        )}
                        <EtatDot etat={item.badge} />
                      </div>
                    </div>
                  </ResultRow>
                );
              })}
            </Section>
          )}

          {results && results.parcelles.length > 0 && (
            <Section
              icon={<MapPin size={12} />}
              label="Parcelles NICAD"
              count={results.parcelles.length}
            >
              {results.parcelles.map((item, i) => {
                const flatI =
                  (results?.entreprises.length ?? 0) +
                  (results?.permis.length ?? 0) +
                  i;
                return (
                  <ResultRow
                    key={item.id}
                    item={item}
                    focused={focusIdx === flatI}
                    onMouseEnter={() => setFocusIdx(flatI)}
                    onClick={() => navigate({ ...item, kind: "parcelle" })}
                  >
                    <div className="min-w-0 w-full">
                      <p className="text-xs font-medium font-mono truncate">{item.id}</p>
                      {item.subtitle && (
                        <p className="text-[11px] text-muted-foreground truncate">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </ResultRow>
                );
              })}
            </Section>
          )}

          {/* Footer */}
          {hasResults && (
            <div className="px-3 py-2 border-t border-border/50 flex items-center justify-between">
              <p className="text-[10px] text-muted-foreground">
                {totalResults} résultat{totalResults > 1 ? "s" : ""}
              </p>
              <p className="text-[10px] text-muted-foreground">
                ↑↓ naviguer &nbsp; ↵ ouvrir &nbsp; esc fermer
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Section({
  icon,
  label,
  count,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-1.5 px-3 pt-2.5 pb-1">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <span className="text-[10px] text-muted-foreground/60 ml-auto">{count}</span>
      </div>
      <div>{children}</div>
    </div>
  );
}

function ResultRow({
  item,
  focused,
  onMouseEnter,
  onClick,
  children,
}: {
  item: SearchItem;
  focused: boolean;
  onMouseEnter: () => void;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      key={item.id}
      className={`w-full flex items-center gap-2 px-3 py-2 text-left transition-colors ${
        focused ? "bg-muted" : "hover:bg-muted/50"
      }`}
      onMouseEnter={onMouseEnter}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
