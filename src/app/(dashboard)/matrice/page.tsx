"use client";

import { Grid3x3 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export default function MatricePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--font-serif)" }}>Matrice cadastrale</h1>
        <p className="text-sm text-muted-foreground">Vue complète de la matrice cadastrale DGID × NICAD</p>
      </div>
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-20">
          <Grid3x3 size={48} className="text-muted-foreground/30 mb-4" />
          <h2 className="text-lg font-semibold mb-1">Section à venir</h2>
          <p className="text-sm text-muted-foreground text-center max-w-md">
            Cette section permettra de naviguer dans la matrice cadastrale complète,
            avec les parcelles rattachées, les titres fonciers et les propriétaires.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
