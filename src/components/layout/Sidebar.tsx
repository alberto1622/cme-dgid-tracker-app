"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  Bell,
  Bot,
  Building2,
  Database,
  FileText,
  GitMerge,
  Grid3x3,
  LayoutDashboard,
  Map,
  MapPin,
  PanelLeft,
  PanelLeftClose,
  Upload,
  Users,
} from "lucide-react";

import { cn } from "@/lib/utils";

type AppRole = "user" | "admin";

type NavItem = {
  href?: string;
  icon?: React.ComponentType<{ size?: number }>;
  label: string;
  type?: "separator";
  minRole?: AppRole;
  badge?: number;
};

const ROLE_LEVEL: Record<AppRole, number> = { user: 0, admin: 1 };

const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: "Pilotage",
    items: [
      { href: "/dashboard", icon: LayoutDashboard, label: "Tableau de bord" },
      { href: "/cartographie", icon: Map, label: "Cartographie" },
      { href: "/cadastreMap", icon: MapPin, label: "Cadastre CME" },
      { href: "/acteurs", icon: Users, label: "Acteurs immobiliers" },
      { href: "/entreprises", icon: Building2, label: "Entreprises CME" },
      // { href: "/risque", icon: AlertTriangle, label: "Analyse du risque" },
      { href: "/permis", icon: FileText, label: "Permis construire" },
    ],
  },
  // {
  //   title: "Référentiels",
  //   items: [
  //     { href: "/matrice", icon: Grid3x3, label: "Matrice cadastrale" },
  //     { href: "/sources", icon: Database, label: "Sources & Qualité" },
  //   ],
  // },
  {
    title: "Outils",
    items: [
      { href: "/assistant", icon: Bot, label: "Assistant IA" },
      { href: "/entites", icon: Building2, label: "Entités" },
      // { href: "/alert", icon: Bell, label: "Alertes" },
      { href: "/duplicates", icon: GitMerge, label: "Doublons" },
      { href: "/Reports", icon: FileText, label: "Rapports" },
    ],
  },
  {
    title: "Administration",
    items: [
      // { href: "/import", icon: Upload, label: "Import", minRole: "admin" },
      {
        href: "/admin/users",
        icon: Users,
        label: "Utilisateurs",
        minRole: "admin",
      },
    ],
  },
];

type SidebarProps = {
  open: boolean;
  onToggle: () => void;
};

export default function Sidebar({ open, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const userRole = (session?.user?.role as AppRole) ?? "user";
  const userLevel = ROLE_LEVEL[userRole] ?? 0;
  const userName = session?.user?.name ?? "Utilisateur";

  return (
    <aside
      className={cn(
        "h-screen flex flex-col transition-all duration-300 ease-in-out",
        "fixed lg:static inset-y-0 left-0 z-50",
        open ? "w-64" : "w-16",
        !open && "max-lg:-translate-x-full",
      )}
      style={{
        background: "var(--sidebar)",
        color: "var(--sidebar-foreground)",
      }}
    >
      {/* Logo */}
      <div
        className="flex items-center justify-between px-3 py-4 border-b"
        style={{ borderColor: "var(--sidebar-border)" }}
      >
        {open ? (
          <Link href="/dashboard" className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-lg font-bold shrink-0"
              style={{
                background:
                  "linear-gradient(135deg, var(--sidebar-primary), #8b6914)",
                color: "var(--sidebar)",
              }}
            >
              C
            </div>
            <div>
              <p
                className="font-bold text-sm leading-tight"
                style={{ color: "var(--sidebar-foreground)" }}
              >
                CME Insights
              </p>
              <p className="text-[10px] opacity-50">DGID · RNIP · NICAD</p>
            </div>
          </Link>
        ) : (
          <Link href="/dashboard" className="mx-auto">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-lg font-bold"
              style={{
                background:
                  "linear-gradient(135deg, var(--sidebar-primary), #8b6914)",
                color: "var(--sidebar)",
              }}
            >
              C
            </div>
          </Link>
        )}
        <button
          onClick={onToggle}
          className="p-1.5 rounded-lg transition-colors hover:bg-white/10"
          style={{ color: "var(--sidebar-foreground)", opacity: 0.7 }}
          title={open ? "Réduire" : "Agrandir"}
        >
          {open ? <PanelLeftClose size={16} /> : <PanelLeft size={16} />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {NAV_SECTIONS.map((section) => {
          const visibleItems = section.items.filter((item) => {
            if (!item.minRole) return true;
            return userLevel >= ROLE_LEVEL[item.minRole];
          });
          if (!visibleItems.length) return null;

          return (
            <div key={section.title}>
              {open ? (
                <p
                  className="text-[10px] font-semibold uppercase tracking-wider px-3 mb-1.5"
                  style={{ opacity: 0.4 }}
                >
                  {section.title}
                </p>
              ) : (
                <div
                  className="my-2 border-t"
                  style={{ borderColor: "var(--sidebar-border)" }}
                />
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const active =
                    pathname === item.href ||
                    (item.href !== "/dashboard" &&
                      pathname?.startsWith(item.href + "/"));
                  return (
                    <Link
                      key={item.href}
                      href={item.href!}
                      title={!open ? item.label : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg text-sm transition-colors relative",
                        open ? "px-3 py-2" : "px-0 py-2 justify-center",
                      )}
                      style={{
                        color: active
                          ? "var(--sidebar-primary)"
                          : "var(--sidebar-foreground)",
                        opacity: active ? 1 : 0.7,
                        fontWeight: active ? 600 : 400,
                        background: active
                          ? "var(--sidebar-accent)"
                          : "transparent",
                      }}
                    >
                      {active && open && (
                        <span
                          className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full"
                          style={{ background: "var(--sidebar-primary)" }}
                        />
                      )}
                      {item.icon && <item.icon size={16} />}
                      {open && <span className="truncate">{item.label}</span>}
                      {open && item.badge != null && item.badge > 0 && (
                        <span
                          className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{
                            background: "var(--risk-critical)",
                            color: "#fff",
                          }}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer */}
      <div
        className="p-3 border-t"
        style={{ borderColor: "var(--sidebar-border)" }}
      >
        {open ? (
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
              style={{
                background: "var(--sidebar-accent)",
                color: "var(--sidebar-primary)",
              }}
            >
              {userName[0]?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{userName}</p>
              <p className="text-[10px] capitalize" style={{ opacity: 0.5 }}>
                {userRole}
              </p>
            </div>
          </div>
        ) : (
          <div
            className="w-8 h-8 mx-auto rounded-full flex items-center justify-center text-xs font-bold"
            style={{
              background: "var(--sidebar-accent)",
              color: "var(--sidebar-primary)",
            }}
          >
            {userName[0]?.toUpperCase()}
          </div>
        )}
      </div>
    </aside>
  );
}
