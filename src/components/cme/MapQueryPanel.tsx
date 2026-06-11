"use client";

import { useState, useRef, useEffect } from "react";
import { Bot, Send, X, Loader2, MapPin, ChevronDown, ChevronUp, Database, Copy, Check } from "lucide-react";

interface SqlResult {
  columns: string[];
  rows: unknown[][];
  count: number;
}

interface SqlQuery {
  id: string;
  sql: string;
  description?: string;
  result?: SqlResult | { error: string };
}

interface MapQueryPanelProps {
  onNicadsSelect: (nicads: string[]) => void;
  loadedNicads?: string[];
}

// NICAD pattern: long numeric strings (≥10 digits) that appear near "nicad" or standalone
function extractNicads(text: string): string[] {
  const found = new Set<string>();

  // Match "nicad : 0113012100201012" or "NICAD 0113012100201012"
  const nearNicad = /nicad\s*[:\s]+([A-Z0-9][A-Z0-9\-]{4,30})/gi;
  let m: RegExpExecArray | null;
  while ((m = nearNicad.exec(text)) !== null) {
    found.add(m[1].toUpperCase().replace(/\s/g, ""));
  }

  // Match standalone numeric strings ≥ 10 digits
  const longNum = /\b(\d{10,20})\b/g;
  while ((m = longNum.exec(text)) !== null) {
    found.add(m[1]);
  }

  return [...found];
}

function SqlBlock({ query }: { query: SqlQuery }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  return (
    <div className="mt-1.5 rounded-lg border bg-muted/30 text-[11px] overflow-hidden">
      <button
        className="w-full flex items-center gap-1.5 px-2 py-1.5 hover:bg-muted/50 transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <Database size={10} className="text-blue-500 shrink-0" />
        <span className="flex-1 text-muted-foreground truncate">
          {query.description ?? "Requête SQL"}
        </span>
        {query.result && "error" in query.result ? (
          <span className="text-red-500 text-[9px]">Erreur</span>
        ) : query.result ? (
          <span className="text-green-600 text-[9px]">{(query.result as SqlResult).count} ligne(s)</span>
        ) : (
          <Loader2 size={9} className="animate-spin text-muted-foreground" />
        )}
        {open ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
      </button>

      {open && (
        <div className="border-t">
          <div className="relative">
            <pre className="overflow-x-auto p-2 text-[10px] bg-black/5 leading-relaxed font-mono whitespace-pre-wrap break-all">
              {query.sql}
            </pre>
            <button
              onClick={() => {
                navigator.clipboard.writeText(query.sql);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="absolute top-1.5 right-1.5 p-0.5 rounded hover:bg-muted"
            >
              {copied ? <Check size={9} className="text-green-500" /> : <Copy size={9} />}
            </button>
          </div>

          {query.result && !("error" in query.result) && query.result.columns.length > 0 && (
            <div className="overflow-x-auto max-h-36 border-t">
              <table className="w-full text-[10px]">
                <thead className="bg-muted/60 sticky top-0">
                  <tr>
                    {query.result.columns.map((c) => (
                      <th key={c} className="text-left px-1.5 py-1 font-semibold whitespace-nowrap border-r last:border-0">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {query.result.rows.map((row, i) => (
                    <tr key={i} className="border-t hover:bg-muted/30">
                      {(row as unknown[]).map((cell, j) => (
                        <td key={j} className="px-1.5 py-0.5 whitespace-nowrap border-r last:border-0 max-w-[120px] truncate">
                          {cell == null ? <span className="text-muted-foreground/40 italic">null</span> : String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {query.result && "error" in query.result && (
            <p className="px-2 py-1.5 text-red-500 border-t text-[10px]">{query.result.error}</p>
          )}
        </div>
      )}
    </div>
  );
}

const SUGGESTIONS = [
  "Infos sur le NICAD 0113012100201012",
  "Quels acteurs sont liés à cette parcelle ?",
  "Permis de construire dans la commune de Dakar Plateau",
  "Parcelles sans déclaration fiscale dans la région de Dakar",
];

export function MapQueryPanel({ onNicadsSelect, loadedNicads = [] }: MapQueryPanelProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState("");
  const [sqlQueries, setSqlQueries] = useState<SqlQuery[]>([]);
  const [detectedNicads, setDetectedNicads] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const responseRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom as response streams in
  useEffect(() => {
    if (responseRef.current) {
      responseRef.current.scrollTop = responseRef.current.scrollHeight;
    }
  }, [response, sqlQueries]);

  async function sendQuery(text?: string) {
    const q = (text ?? query).trim();
    if (!q || loading) return;

    setQuery("");
    setResponse("");
    setSqlQueries([]);
    setLoading(true);

    // Immediate navigation: if query contains a NICAD-like string, navigate right away
    const quickNicads = extractNicads(q);
    if (quickNicads.length > 0) {
      onNicadsSelect(quickNicads);
    }

    const context =
      "[Contexte : tu es sur la page Cadastre CME. Concentre-toi sur les parcelles (dim_cadastre), les acteurs (dim_acteur_cme, bridge_acteur_parcelle) et les permis (dim_teledac). Réponds en français, de façon concise.]";

    try {
      const res = await fetch("/api/cme/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: `${context}\n\n${q}` }],
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        if (res.status === 503) setHasApiKey(false);
        setResponse(`❌ ${err.error}`);
        return;
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));

            if (event.type === "text_delta") {
              fullText += event.text;
              setResponse(fullText);
              const found = extractNicads(fullText);
              setDetectedNicads(found);
            } else if (event.type === "tool_call") {
              setSqlQueries((prev) => [
                ...prev,
                { id: event.id, sql: event.sql, description: event.description },
              ]);
            } else if (event.type === "tool_result") {
              setSqlQueries((prev) =>
                prev.map((q) => (q.id === event.id ? { ...q, result: event.result } : q)),
              );
            }
          } catch {
            // malformed SSE line
          }
        }
      }
    } catch {
      setResponse("❌ Erreur de connexion au serveur.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="absolute bottom-4 right-4 z-[1000] flex flex-col items-end gap-2">
      {/* Toggle button */}
      <button
        onClick={() => {
          setOpen((o) => !o);
          if (!open) setTimeout(() => inputRef.current?.focus(), 100);
        }}
        title={open ? "Fermer" : "Interroger la carte en langage naturel"}
        className="w-11 h-11 rounded-full shadow-lg flex items-center justify-center transition-all hover:scale-105"
        style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
      >
        {open ? <X size={18} /> : <Bot size={18} />}
      </button>

      {/* Panel */}
      {open && (
        <div
          className="w-80 bg-card border rounded-xl shadow-2xl flex flex-col overflow-hidden"
          style={{ maxHeight: "480px" }}
        >
          {/* Header */}
          <div className="flex items-center gap-2 px-3 py-2 border-b shrink-0"
               style={{ background: "var(--muted)" }}>
            <div
              className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
            >
              <Bot size={12} />
            </div>
            <span className="text-xs font-semibold">Interroger la carte</span>
            <span className="ml-auto text-[9px] text-muted-foreground">
              {hasApiKey ? "● En ligne" : "● Hors ligne"}
            </span>
          </div>

          {/* Body */}
          <div ref={responseRef} className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[120px]">
            {!response && sqlQueries.length === 0 && !loading && (
              <div className="space-y-2">
                <p className="text-[11px] text-muted-foreground text-center pt-2">
                  Posez une question sur les parcelles, acteurs ou permis
                </p>
                <div className="space-y-1">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => sendQuery(s)}
                      className="w-full text-left text-[11px] px-2.5 py-1.5 rounded-lg border bg-muted/40 hover:bg-muted transition-colors leading-snug"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && !response && (
              <div className="flex items-center gap-2 text-muted-foreground text-xs pt-2">
                <Loader2 size={12} className="animate-spin shrink-0" />
                <span>Analyse en cours…</span>
              </div>
            )}

            {/* SQL queries */}
            {sqlQueries.map((q) => (
              <SqlBlock key={q.id} query={q} />
            ))}

            {/* Response text */}
            {response && (
              <div className="text-xs leading-relaxed whitespace-pre-wrap">{response}</div>
            )}

            {/* Detected NiCADs → navigate buttons */}
            {detectedNicads.length > 0 && (
              <div className="pt-1 border-t space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-[9px] text-muted-foreground uppercase tracking-wider font-semibold">
                    {detectedNicads.length} parcelle{detectedNicads.length > 1 ? "s" : ""} détectée{detectedNicads.length > 1 ? "s" : ""}
                  </p>
                  {detectedNicads.length > 1 && (
                    <button
                      onClick={() => onNicadsSelect(detectedNicads)}
                      className="text-[10px] font-medium px-2 py-0.5 rounded-full transition-colors hover:opacity-80"
                      style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
                    >
                      Charger toutes ({detectedNicads.length})
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {detectedNicads.map((n) => {
                    const alreadyLoaded = loadedNicads.includes(n);
                    return (
                      <button
                        key={n}
                        onClick={() => onNicadsSelect([n])}
                        className="flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full transition-colors"
                        style={{
                          background: alreadyLoaded ? "var(--primary)" : "var(--muted)",
                          color: alreadyLoaded ? "var(--primary-foreground)" : "var(--foreground)",
                        }}
                        title={alreadyLoaded ? "Voir sur la carte" : "Charger cette parcelle"}
                      >
                        <MapPin size={9} />
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <div className="p-2 border-t flex gap-1.5 shrink-0">
            {!hasApiKey && (
              <div className="text-[10px] text-amber-600 bg-amber-50 px-2 py-1 rounded mb-1 w-full">
                Ajoutez <code>ANTHROPIC_API_KEY</code> ou <code>GEMINI_API_KEY</code> dans <code>.env.local</code>
              </div>
            )}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendQuery()}
              placeholder="NICAD, commune, acteur…"
              disabled={loading || !hasApiKey}
              className="flex-1 text-xs bg-muted/50 border rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
            />
            <button
              onClick={() => sendQuery()}
              disabled={!query.trim() || loading || !hasApiKey}
              className="w-8 h-8 rounded-lg flex items-center justify-center disabled:opacity-40 shrink-0 transition-opacity hover:opacity-90"
              style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
            >
              {loading ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
