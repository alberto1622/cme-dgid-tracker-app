"use client";

import { Database } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export default function SourcesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>Sources & Qualité</h1>
        <p className="text-sm text-muted-foreground">Suivi de la qualité et de la couverture des sources de données</p>
      </div>
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-20">
          <Database size={48} className="text-muted-foreground/30 mb-4" />
          <h2 className="text-lg font-semibold mb-1">Section à venir</h2>
          <p className="text-sm text-muted-foreground text-center max-w-md">
            Cette section permettra de suivre la qualité des données importées (CME, ANSD, SIGTAS, SVL, Scraper),
            les taux de couverture, les doublons et les anomalies.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
