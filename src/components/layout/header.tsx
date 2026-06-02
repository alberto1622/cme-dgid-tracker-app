"use client";

import {
  Bell,
  User,
  LogOut,
  ChevronDown,
  Settings,
  Search,
} from "lucide-react";
import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import { useState, useRef, useEffect } from "react";

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrateur",
  agent: "Agent",
  user: "Utilisateur",
};

const ROUTE_LABELS: Record<string, string> = {
  "/dashboard": "Vue d'ensemble",
  "/entreprises": "Entreprises CME",
  "/cadastreMap": "Cartographie",
  "/risque": "Analyse du risque",
  "/permis": "Permis de construire",
  "/acteurs": "Acteurs immobiliers",
  "/matrice": "Matrice cadastrale",
  "/sources": "Sources & Qualité",
  "/entites": "Entités",
  "/alert": "Alertes",
  "/duplicates": "Doublons",
  "/Reports": "Rapports",
  "/import": "Import",
  "/admin/users": "Utilisateurs",
  "/analyses": "Analyses",
  "/assistant": "Assistant IA",
  "/MatchingTool": "Matching",
};

export default function Header() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const role = session?.user?.role ?? "user";
  const name = session?.user?.name ?? "Utilisateur";
  const email = session?.user?.email ?? "";

  const pageLabel = ROUTE_LABELS[pathname] ?? pathname.split("/").pop() ?? "";

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <header className="h-14 shrink-0 bg-card border-b border-border flex items-center justify-between px-6 gap-4">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-2 text-sm min-w-0">
        <span className="text-muted-foreground">CME Insights</span>
        <span className="text-muted-foreground">/</span>
        <span className="font-medium truncate">{pageLabel}</span>
      </div>

      {/* Search */}
      {/* <div className="hidden md:flex flex-1 max-w-md mx-4">
        <div className="relative w-full">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Rechercher NINEA, raison sociale…"
            className="w-full bg-muted/50 border border-border rounded-lg pl-9 pr-3 py-1.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div> */}

      {/* Right actions */}
      <div className="flex items-center gap-3 shrink-0">
        <button className="relative p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted">
          <Bell size={18} />
          <span className="absolute top-1.5 right-1.5 h-2 w-2 bg-red-500 rounded-full" />
        </button>

        <button className="p-2 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted">
          <Settings size={18} />
        </button>

        {/* User menu */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <div
              className="h-8 w-8 rounded-full flex items-center justify-center"
              style={{
                background: "var(--primary)",
                color: "var(--primary-foreground)",
              }}
            >
              <User size={14} />
            </div>
            <span className="hidden sm:inline">{name}</span>
            <ChevronDown size={14} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-card border border-border rounded-lg shadow-lg z-50">
              <div className="p-3 border-b border-border">
                <p className="text-sm font-medium text-foreground">{name}</p>
                <p className="text-xs text-muted-foreground">{email}</p>
                <span className="inline-block mt-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-muted">
                  {ROLE_LABELS[role] ?? role}
                </span>
              </div>
              <div className="p-1">
                <button
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-md transition-colors"
                >
                  <LogOut size={14} />
                  Se déconnecter
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
