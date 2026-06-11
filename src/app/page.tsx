import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { ArrowRight, Building2, Map, FileSearch, Database } from "lucide-react";

export default async function HomePage() {
  const session = await getServerSession(authOptions);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-background to-muted/40">
      <header className="h-14 px-6 flex items-center justify-between border-b border-border bg-card/60 backdrop-blur">
        <div className="flex items-center gap-2">
          <Database className="h-5 w-5 text-primary" />
          <span className="font-semibold">CME — DGID Tracker</span>
        </div>
        <div className="flex items-center gap-2">
          {session ? (
            <Link href="/dashboard">
              <Button size="sm">
                Tableau de bord <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            </Link>
          ) : (
            <Link href="/login">
              <Button size="sm">Se connecter</Button>
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 px-6 py-16 max-w-6xl w-full mx-auto">
        <section className="text-center space-y-5 max-w-3xl mx-auto">
          <span className="inline-block text-xs font-medium tracking-wide uppercase px-3 py-1 rounded-full bg-primary/10 text-primary">
            Centre des Moyennes Entreprises
          </span>
          <h1 className="text-4xl md:text-5xl font-bold leading-tight">
            Suivi consolidé des entités immobilières au Sénégal
          </h1>
          <p className="text-muted-foreground text-lg">
            Croisement des données CME, ANSD, SIGTAS, SVLMOD et sources web pour
            identifier les incohérences fiscales, les contribuables potentiels
            et cartographier le patrimoine.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href={session ? "/dashboard" : "/login"}>
              <Button size="lg">
                {session ? "Accéder au tableau de bord" : "Commencer"}{" "}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/cartographie">
              <Button size="lg" variant="outline">
                <Map className="mr-2 h-4 w-4" />
                Voir la carte
              </Button>
            </Link>
          </div>
        </section>

        {/* <section className="mt-20">
          <div className="text-center mb-8">
            <span className="inline-block text-xs font-medium tracking-wide uppercase px-3 py-1 rounded-full bg-primary/10 text-primary mb-3">
              Architecture des données
            </span>
            <h2 className="text-2xl font-bold">
              Schéma relationnel du système CME
            </h2>
            <p className="text-muted-foreground text-sm mt-2">
              Du registre NINEA au scoring risque — vue d&apos;ensemble du
              pipeline de données
            </p>
          </div>
          <SchemaRelationnel />
        </section> */}

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-16">
          <FeatureCard
            icon={Building2}
            title="Entités consolidées"
            description="SCI, promoteurs, agences et constructeurs centralisés à partir des registres CME et ANSD."
          />
          <FeatureCard
            icon={FileSearch}
            title="Analyse croisée"
            description="Détection automatique des entités présentes dans une source mais absentes d'une autre."
          />
          <FeatureCard
            icon={Map}
            title="Cartographie cadastrale"
            description="794 000 parcelles géolocalisées avec rapprochement aux entités fiscales."
          />
        </section>
      </main>

      <footer className="px-6 py-4 text-center text-xs text-muted-foreground border-t border-border">
        © {new Date().getFullYear()} CME — DGID. Tous droits réservés.
      </footer>
    </div>
  );
}

// ── Schema colours (match globals.css variables) ──────────────────────────
const SCHEMA_COLORS = {
  ansd: "#634f36", // --source-ansd
  cme: "#2a2118", // sidebar dark — hub central
  bridge: "#9333ea", // --source-parcelle
  permis: "#2563eb", // --source-prematrice
  stg: "#c2410c", // --source-scraping
  acteur: "#c2410c", // --source-scraping
  parcelle: "#9333ea", // --source-parcelle
  matrice: "#166534", // --source-svl
  mart: "#c6a531", // --source-sigtas (gold output)
} as const;

type NodeId = keyof typeof SCHEMA_COLORS;

type NodeDef = {
  id: NodeId;
  label: string;
  sub: string;
  cx: number;
  cy: number;
  w: number;
};

const SCHEMA_NODES: NodeDef[] = [
  {
    id: "ansd",
    label: "dim_ansd",
    sub: "registre NINEA",
    cx: 350,
    cy: 30,
    w: 170,
  },
  {
    id: "cme",
    label: "dim_entreprise_cme",
    sub: "vue 360 entreprise",
    cx: 350,
    cy: 115,
    w: 200,
  },
  {
    id: "bridge",
    label: "bridge_acteur_parcelle",
    sub: "lien acteur↔parcelle",
    cx: 95,
    cy: 220,
    w: 178,
  },
  {
    id: "permis",
    label: "dim_permis_construire",
    sub: "permis TELEDAC",
    cx: 350,
    cy: 220,
    w: 175,
  },
  {
    id: "stg",
    label: "stg_acteurs_seed",
    sub: "registre historique",
    cx: 605,
    cy: 220,
    w: 168,
  },
  {
    id: "acteur",
    label: "dim_acteur_immo",
    sub: "acteurs scrapés",
    cx: 95,
    cy: 330,
    w: 155,
  },
  {
    id: "parcelle",
    label: "dim_parcelle",
    sub: "cadastre NICAD",
    cx: 350,
    cy: 420,
    w: 155,
  },
  {
    id: "matrice",
    label: "dim_matrice_cadastrale",
    sub: "locataires + biens RNIP",
    cx: 350,
    cy: 510,
    w: 205,
  },
  {
    id: "mart",
    label: "mart_data_smart_cme",
    sub: "scoring risque + alertes",
    cx: 350,
    cy: 598,
    w: 205,
  },
];

const SCHEMA_EDGES: [NodeId, NodeId][] = [
  ["ansd", "cme"],
  ["cme", "bridge"],
  ["cme", "permis"],
  ["cme", "stg"],
  ["bridge", "acteur"],
  ["acteur", "parcelle"],
  ["permis", "parcelle"],
  ["stg", "parcelle"],
  ["parcelle", "matrice"],
  ["matrice", "mart"],
];

const NODE_H = 44;

function edgePath(from: NodeDef, to: NodeDef): string {
  const x1 = from.cx;
  const y1 = from.cy + NODE_H / 2;
  const x2 = to.cx;
  const y2 = to.cy - NODE_H / 2 - 5;
  if (Math.abs(x1 - x2) < 4) return `M ${x1} ${y1} L ${x2} ${y2}`;
  const my = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
}

function SchemaRelationnel() {
  const nodeMap = Object.fromEntries(
    SCHEMA_NODES.map((n) => [n.id, n]),
  ) as Record<NodeId, NodeDef>;

  return (
    <div className="w-full overflow-x-auto flex justify-center rounded-xl border border-border bg-card/60 p-6">
      <svg
        viewBox="0 0 700 642"
        className="w-full max-w-2xl"
        style={{ height: "auto" }}
        aria-label="Schéma relationnel CME"
      >
        <defs>
          <marker
            id="arr"
            markerWidth="7"
            markerHeight="7"
            refX="6"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 7 3.5, 0 7" fill="#9ca3af" />
          </marker>
        </defs>

        {SCHEMA_EDGES.map(([fromId, toId]) => {
          const from = nodeMap[fromId];
          const to = nodeMap[toId];
          return (
            <path
              key={`${fromId}-${toId}`}
              d={edgePath(from, to)}
              fill="none"
              stroke="#9ca3af"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              markerEnd="url(#arr)"
              opacity="0.6"
            />
          );
        })}

        {SCHEMA_NODES.map((node) => (
          <g key={node.id}>
            <rect
              x={node.cx - node.w / 2}
              y={node.cy - NODE_H / 2}
              width={node.w}
              height={NODE_H}
              rx={7}
              ry={7}
              fill={SCHEMA_COLORS[node.id]}
            />
            <text
              x={node.cx}
              y={node.cy - 4}
              textAnchor="middle"
              fontSize={10.5}
              fontWeight="bold"
              fontFamily="ui-monospace, monospace"
              fill="white"
            >
              {node.label}
            </text>
            <text
              x={node.cx}
              y={node.cy + 13}
              textAnchor="middle"
              fontSize={9}
              fontFamily="ui-sans-serif, sans-serif"
              fill="rgba(255,255,255,0.75)"
            >
              {node.sub}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5 hover:shadow-md transition-shadow">
      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3">
        <Icon className="h-5 w-5 text-primary" />
      </div>
      <h3 className="font-semibold mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
