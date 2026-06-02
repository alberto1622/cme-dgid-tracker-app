"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Send, User, Database, Loader2, ChevronDown, ChevronUp, Copy, Check } from "lucide-react";

interface QueryResult {
  count: number;
  columns: string[];
  rows: unknown[][];
}

interface Message {
  role: "user" | "assistant";
  content: string;
  sqlQueries?: Array<{ id: string; sql: string; description?: string; result?: QueryResult | { error: string } }>;
}

const SUGGESTIONS = [
  "Quelles sont les 10 entreprises avec le plus de déclarations SVL ?",
  "Combien d'entreprises sont présentes dans toutes les sources (SIGTAS, SVL, Prématrice) ?",
  "Quelle est la répartition des entreprises par région ?",
  "Quelles entreprises ont des permis de construire avec risque fiscal ?",
  "Quel est le total de la masse salariale SVL par secteur d'activité ?",
  "Quelles entreprises ont des parcelles cadastrales mais pas de déclaration SVL ?",
];

function SqlBlock({ sql, description, result }: { sql: string; description?: string; result?: QueryResult | { error: string } }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mt-2 rounded-lg border bg-muted/30 text-xs overflow-hidden">
      <button
        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-muted/50 transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <Database size={12} className="text-blue-500 shrink-0" />
        <span className="flex-1 font-medium truncate text-muted-foreground">
          {description || "Requête SQL"}
        </span>
        {result && "error" in result ? (
          <span className="text-red-500 text-[10px]">Erreur</span>
        ) : result ? (
          <span className="text-green-600 text-[10px]">{result.count} ligne(s)</span>
        ) : null}
        {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>

      {open && (
        <div className="border-t">
          <div className="relative">
            <pre className="overflow-x-auto p-3 text-[11px] bg-black/5 dark:bg-white/5 leading-relaxed font-mono">
              {sql}
            </pre>
            <button
              onClick={copy}
              className="absolute top-2 right-2 p-1 rounded hover:bg-muted transition-colors"
              title="Copier"
            >
              {copied ? <Check size={11} className="text-green-500" /> : <Copy size={11} />}
            </button>
          </div>

          {result && !("error" in result) && result.columns.length > 0 && (
            <div className="overflow-x-auto max-h-48 border-t">
              <table className="w-full text-[11px]">
                <thead className="bg-muted/60 sticky top-0">
                  <tr>
                    {result.columns.map((c) => (
                      <th key={c} className="text-left px-2 py-1 font-semibold whitespace-nowrap border-r last:border-0">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, i) => (
                    <tr key={i} className="border-t hover:bg-muted/30">
                      {(row as unknown[]).map((cell, j) => (
                        <td key={j} className="px-2 py-1 whitespace-nowrap border-r last:border-0 max-w-[200px] truncate">
                          {cell == null ? <span className="text-muted-foreground/50 italic">null</span> : String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result && "error" in result && (
            <p className="px-3 py-2 text-red-500 border-t">{result.error}</p>
          )}
        </div>
      )}
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
          isUser ? "bg-primary text-primary-foreground" : "bg-gradient-to-br from-amber-400 to-amber-600 text-white"
        }`}
      >
        {isUser ? <User size={14} /> : <Bot size={14} />}
      </div>

      <div className={`max-w-[80%] space-y-1 ${isUser ? "items-end" : "items-start"} flex flex-col`}>
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
            isUser
              ? "bg-primary text-primary-foreground rounded-tr-sm"
              : "bg-card border rounded-tl-sm"
          }`}
        >
          {message.content.split("\n").map((line, i) => (
            <p key={i} className={line === "" ? "h-2" : ""}>
              {line}
            </p>
          ))}
        </div>

        {message.sqlQueries && message.sqlQueries.length > 0 && (
          <div className="w-full space-y-1">
            {message.sqlQueries.map((q) => (
              <SqlBlock key={q.id} sql={q.sql} description={q.description} result={q.result} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(true);
  const [provider, setProvider] = useState<"anthropic" | "gemini" | "groq" | null>(null);
  const [activeModel, setActiveModel] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text?: string) {
    const userText = (text ?? input).trim();
    if (!userText || loading) return;

    setInput("");
    const userMsg: Message = { role: "user", content: userText };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    const apiMessages = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: "user" as const, content: userText },
    ];

    const assistantMsg: Message = { role: "assistant", content: "", sqlQueries: [] };
    setMessages((prev) => [...prev, assistantMsg]);

    try {
      const res = await fetch("/api/cme/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiMessages }),
      });

      if (!res.ok) {
        const err = await res.json();
        if (res.status === 503) setHasApiKey(false);
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: `❌ ${err.error}` };
          return copy;
        });
        return;
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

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

            if (event.type === "provider") {
                setProvider(event.provider as "anthropic" | "gemini" | "groq");
            } else if (event.type === "gemini_model" || event.type === "groq_model") {
                setActiveModel(event.model as string);
            } else if (event.type === "text_delta") {
              setMessages((prev) => {
                const copy = [...prev];
                const last = { ...copy[copy.length - 1] };
                last.content = (last.content || "") + event.text;
                copy[copy.length - 1] = last;
                return copy;
              });
            } else if (event.type === "tool_call") {
              setMessages((prev) => {
                const copy = [...prev];
                const last = { ...copy[copy.length - 1] };
                last.sqlQueries = [...(last.sqlQueries || []), { id: event.id, sql: event.sql, description: event.description }];
                copy[copy.length - 1] = last;
                return copy;
              });
            } else if (event.type === "tool_result") {
              setMessages((prev) => {
                const copy = [...prev];
                const last = { ...copy[copy.length - 1] };
                last.sqlQueries = (last.sqlQueries || []).map((q) =>
                  q.id === event.id ? { ...q, result: event.result } : q
                );
                copy[copy.length - 1] = last;
                return copy;
              });
            } else if (event.type === "error") {
              setMessages((prev) => {
                const copy = [...prev];
                const last = { ...copy[copy.length - 1] };
                last.content = (last.content || "") + `\n\n❌ ${event.message}`;
                copy[copy.length - 1] = last;
                return copy;
              });
            }
          } catch {
            // skip malformed SSE line
          }
        }
      }
    } catch (err) {
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = { role: "assistant", content: "❌ Erreur de connexion au serveur." };
        return copy;
      });
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b shrink-0">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-br from-amber-400 to-amber-600">
          <Bot size={18} className="text-white" />
        </div>
        <div>
          <h1 className="font-bold text-base" style={{ fontFamily: "var(--font-serif)" }}>
            Assistant CME
          </h1>
          <p className="text-xs text-muted-foreground">Posez vos questions en langage naturel — l'IA génère et exécute le SQL</p>
        </div>
        <span className={`ml-auto text-[10px] px-2 py-0.5 rounded-full font-medium ${hasApiKey ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-red-100 text-red-700"}`}>
          {!hasApiKey
            ? "● Clé API manquante"
            : provider === "anthropic"
            ? "● Claude Sonnet"
            : provider === "gemini"
            ? `● ${activeModel ?? "Gemini"}`
            : provider === "groq"
            ? `● Groq / ${activeModel ?? "LLaMA"}`
            : "● En ligne"}
        </span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-6 text-center">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center bg-gradient-to-br from-amber-400 to-amber-600 shadow-lg">
              <Bot size={28} className="text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold mb-1" style={{ fontFamily: "var(--font-serif)" }}>
                Bienvenue dans l'Assistant CME
              </h2>
              <p className="text-sm text-muted-foreground max-w-sm">
                Posez vos questions sur les entreprises, les données fiscales, les parcelles cadastrales et bien plus.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-2xl">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => sendMessage(s)}
                  className="text-left text-xs px-3 py-2.5 rounded-xl border bg-card hover:bg-muted transition-colors leading-snug"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <MessageBubble key={i} message={msg} />
        ))}

        {loading && messages[messages.length - 1]?.role === "assistant" && !messages[messages.length - 1]?.content && (
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center bg-gradient-to-br from-amber-400 to-amber-600">
              <Bot size={14} className="text-white" />
            </div>
            <div className="bg-card border rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2">
              <Loader2 size={14} className="animate-spin text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Analyse en cours…</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 border-t px-4 py-3">
        {!hasApiKey && (
          <div className="mb-2 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 rounded-lg">
            Ajoutez <code className="font-mono">ANTHROPIC_API_KEY</code>, <code className="font-mono">GEMINI_API_KEY</code> ou <code className="font-mono">GROQ_API_KEY</code> dans votre fichier <code className="font-mono">.env.local</code> puis redémarrez le serveur.
          </div>
        )}
        <div className="flex gap-2 items-end">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Posez votre question sur les données CME… (Entrée pour envoyer, Maj+Entrée pour nouvelle ligne)"
            rows={1}
            className="flex-1 resize-none rounded-xl border bg-card px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring max-h-32 overflow-y-auto"
            style={{ lineHeight: "1.5" }}
            disabled={loading || !hasApiKey}
            onInput={(e) => {
              const t = e.target as HTMLTextAreaElement;
              t.style.height = "auto";
              t.style.height = Math.min(t.scrollHeight, 128) + "px";
            }}
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading || !hasApiKey}
            className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-40 shrink-0"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
        <p className="text-[10px] text-muted-foreground/60 mt-1.5 text-center">
          {provider === "groq"
            ? `Groq / ${activeModel ?? "LLaMA"}`
            : provider === "gemini"
            ? (activeModel ?? "Gemini")
            : "Claude Sonnet"} génère du SQL · Exécuté en lecture seule · Limité à 100 lignes
        </p>
      </div>
    </div>
  );
}
