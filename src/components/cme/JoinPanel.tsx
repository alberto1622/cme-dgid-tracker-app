"use client";

import { useState, useRef } from "react";
import { ChevronLeft, ChevronRight, Database } from "lucide-react";
import { JOIN_REGISTRY } from "@/lib/join-registry";

interface JoinPanelProps {
  open: boolean;
  selectedTables: string[];
  joinKeys: Record<string, string>;
  onChange: (tables: string[], keys: Record<string, string>) => void;
  onToggle: () => void;
}

const TABLE_ORDER = [
  "sigtas",
  "svl",
  "prematrice",
  "ansd",
  "teledac",
  "acteur_cme",
];

export function JoinPanel({
  open,
  selectedTables,
  joinKeys,
  onChange,
  onToggle,
}: JoinPanelProps) {
  const [localTables, setLocalTables] = useState<string[]>(selectedTables);
  const [localKeys, setLocalKeys] = useState<Record<string, string>>(joinKeys);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync from parent when props change
  // useEffect(() => {
  //   setLocalTables(selectedTables);
  //   setLocalKeys(joinKeys);
  // }, [selectedTables, joinKeys]);

  function scheduleUpdate(tables: string[], keys: Record<string, string>) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      onChange(tables, keys);
    }, 500);
  }

  function toggleTable(tableId: string) {
    const def = JOIN_REGISTRY[tableId];
    if (!def) return;
    const isActive = localTables.includes(tableId);
    let nextTables: string[];
    const nextKeys = { ...localKeys };

    if (isActive) {
      nextTables = localTables.filter((t) => t !== tableId);
      delete nextKeys[tableId];
    } else {
      nextTables = [...localTables, tableId];
      nextKeys[tableId] = localKeys[tableId] ?? def.defaultKey;
    }

    setLocalTables(nextTables);
    setLocalKeys(nextKeys);
    scheduleUpdate(nextTables, nextKeys);
  }

  function changeKey(tableId: string, keyId: string) {
    const nextKeys = { ...localKeys, [tableId]: keyId };
    setLocalKeys(nextKeys);
    scheduleUpdate(localTables, nextKeys);
  }

  if (!open) {
    return (
      <button
        onClick={onToggle}
        className="flex items-center gap-1 px-2 py-1.5 text-xs border rounded-md hover:bg-muted transition-colors self-start"
        title="Ouvrir le panneau de sources"
      >
        Tables join
        <Database size={14} />
        <ChevronRight size={14} />
        {localTables.length > 0 && (
          <span className="bg-primary text-primary-foreground rounded-full w-4 h-4 text-[10px] flex items-center justify-center">
            {localTables.length}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="w-70x shrink-0 border rounded-lg bg-card">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b">
        <div className="flex items-center gap-2">
          <Database size={14} className="text-muted-foreground" />
          <span className="text-sm font-medium">Sources de données</span>
        </div>
        <button
          onClick={onToggle}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft size={16} />
        </button>
      </div>

      {/* Table list */}
      <div className="p-3 space-y-3 max-h-[calc(100vh-240px)] overflow-y-auto">
        {TABLE_ORDER.map((tableId) => {
          const def = JOIN_REGISTRY[tableId];
          if (!def) return null;
          const isActive = localTables.includes(tableId);
          const activeKey = localKeys[tableId] ?? def.defaultKey;

          return (
            <div key={tableId} className="space-y-1.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={() => toggleTable(tableId)}
                  className="rounded border-gray-300 text-primary focus:ring-primary"
                />
                <span
                  className={`text-sm font-medium ${isActive ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {def.label}
                </span>
                <span className="text-[10px] text-muted-foreground ml-auto">
                  {def.columns.length} col.
                </span>
              </label>

              {/* Key selection (only when active and >1 key) */}
              {isActive && def.joinKeys.length > 1 && (
                <div className="ml-6 space-y-1">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Clé :
                  </span>
                  {def.joinKeys.map((jk) => (
                    <label
                      key={jk.key}
                      className="flex items-center gap-1.5 cursor-pointer"
                    >
                      <input
                        type="radio"
                        name={`key-${tableId}`}
                        checked={activeKey === jk.key}
                        onChange={() => changeKey(tableId, jk.key)}
                        className="text-primary focus:ring-primary"
                      />
                      <span className="text-xs">{jk.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer */}
      {localTables.length > 0 && (
        <div className="px-3 py-2 border-t">
          <p className="text-[10px] text-muted-foreground">
            {localTables.length} source(s) active(s) —{" "}
            {localTables.reduce(
              (sum, t) => sum + (JOIN_REGISTRY[t]?.columns.length ?? 0),
              0,
            )}{" "}
            colonnes ajoutées
          </p>
        </div>
      )}
    </div>
  );
}
