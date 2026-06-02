"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Download, GitMerge, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { api } from "@/lib/api";

type Entity = {
  id: number;
  denomination: string;
  ninea: string | null;
  type: string | null;
  enseigne: string | null;
  sigle: string | null;
  adresse: string | null;
  localite: string | null;
  region: string | null;
  departement: string | null;
  telephone: string | null;
  telephoneMobile: string | null;
  email: string | null;
  formeJuridique: string | null;
  activite: string | null;
  secteurActivite: string | null;
  centreFiscal: string | null;
  regimeFiscal: string | null;
  dateEnregistrement: string | null;
  capital: string | null;
  registreCommerce: string | null;
  presentCME: boolean | null;
  presentANSD: boolean | null;
  presentSIGTAS: boolean | null;
  presentSVLMOD: boolean | null;
  presentScraper: boolean | null;
  status: string | null;
  zone: string | null;
  nombreBiens: number | null;
  nombreParcelles: number | null;
  valeurTotaleBiens: string | null;
};

export default function DuplicatesPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchBy, setSearchBy] = useState<"denomination" | "ninea">("denomination");
  const [results, setResults] = useState<Entity[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      toast.error("Veuillez saisir un terme de recherche");
      return;
    }
    setLoading(true);
    try {
      const data = await api.post<Entity[]>("/api/doublons/search", { query: searchQuery.trim(), searchBy });
      setResults(data);
      if (data.length === 0) toast.info("Aucune entité trouvée avec ces critères");
    } catch {
      toast.error("Erreur lors de la recherche");
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (id: number) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const allSelected = results.length > 0 && selected.length === results.length;

  const toggleSelectAll = () => {
    setSelected(allSelected ? [] : results.map((e) => e.id));
  };

  const sourcesCount = (e: Entity) =>
    [e.presentCME, e.presentANSD, e.presentSIGTAS, e.presentSVLMOD, e.presentScraper].filter(Boolean).length;

  const handleExport = () => {
    const toExport = selected.length > 0
      ? results.filter((e) => selected.includes(e.id))
      : results;
    if (toExport.length === 0) return;

    const bool = (v: boolean | null) => (v ? "Oui" : "Non");
    const headers = [
      "ID", "Dénomination", "Enseigne", "Sigle", "NINEA", "Type", "Statut",
      "Forme juridique", "Activité", "Secteur activité",
      "Adresse", "Localité", "Département", "Région", "Zone",
      "Téléphone", "Tél. mobile", "Email",
      "Centre fiscal", "Régime fiscal", "Capital", "Registre commerce",
      "Date enregistrement",
      "Nb biens", "Nb parcelles", "Valeur totale biens",
      "CME", "ANSD", "SIGTAS", "SVLMOD", "Web",
    ];
    const rows = toExport.map((e) => [
      e.id,
      e.denomination,
      e.enseigne ?? "",
      e.sigle ?? "",
      e.ninea ?? "",
      e.type ?? "",
      e.status ?? "",
      e.formeJuridique ?? "",
      e.activite ?? "",
      e.secteurActivite ?? "",
      e.adresse ?? "",
      e.localite ?? "",
      e.departement ?? "",
      e.region ?? "",
      e.zone ?? "",
      e.telephone ?? "",
      e.telephoneMobile ?? "",
      e.email ?? "",
      e.centreFiscal ?? "",
      e.regimeFiscal ?? "",
      e.capital ?? "",
      e.registreCommerce ?? "",
      e.dateEnregistrement ?? "",
      e.nombreBiens ?? "",
      e.nombreParcelles ?? "",
      e.valeurTotaleBiens ?? "",
      bool(e.presentCME),
      bool(e.presentANSD),
      bool(e.presentSIGTAS),
      bool(e.presentSVLMOD),
      bool(e.presentScraper),
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";"))
      .join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `doublons_export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${toExport.length} entité(s) exportée(s)`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Gestion des Doublons</h1>
        <p className="text-muted-foreground">Recherchez les entités similaires pour les analyser</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Rechercher des doublons</CardTitle>
          <CardDescription>Par dénomination ou NINEA</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <Select value={searchBy} onValueChange={(v) => setSearchBy(v as "denomination" | "ninea")}>
              <SelectTrigger className="w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="denomination">Dénomination</SelectItem>
                <SelectItem value="ninea">NINEA</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder={searchBy === "denomination" ? "Ex: SOCIETE IMMOBILIERE" : "Ex: 4947290"}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="flex-1"
            />
            <Button onClick={handleSearch} disabled={loading}>
              <Search className="h-4 w-4 mr-2" />
              Rechercher
            </Button>
          </div>
          {loading && <p className="text-sm text-muted-foreground mt-4">Recherche en cours...</p>}
        </CardContent>
      </Card>

      {results.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Résultats ({results.length})</CardTitle>
              <CardDescription>
                Sélectionnez des entités pour les comparer ou les exporter
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={toggleSelectAll}>
                <CheckCircle2 className="h-4 w-4 mr-2" />
                {allSelected ? "Tout désélectionner" : "Tout sélectionner"}
              </Button>
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-4 w-4 mr-2" />
                Exporter{selected.length > 0 ? ` (${selected.length})` : ""}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {results.map((entity) => {
              const isSelected = selected.includes(entity.id);
              const sources = sourcesCount(entity);
              const dot = sources >= 3 ? "bg-green-500" : sources >= 2 ? "bg-yellow-500" : "bg-red-500";
              return (
                <div
                  key={entity.id}
                  onClick={() => toggleSelect(entity.id)}
                  className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                    isSelected ? "bg-primary/10 border-primary" : "hover:bg-muted"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold">{entity.denomination}</h3>
                        <Badge variant="outline">{entity.type || "Non spécifié"}</Badge>
                        <div className={`w-2 h-2 rounded-full ${dot}`} />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        NINEA: {entity.ninea || "N/A"} • {entity.adresse || "Adresse non renseignée"}
                      </p>
                      <div className="flex gap-1 mt-2">
                        {entity.presentCME && <Badge variant="secondary" className="text-xs">CME</Badge>}
                        {entity.presentANSD && <Badge variant="secondary" className="text-xs">ANSD</Badge>}
                        {entity.presentSIGTAS && <Badge variant="secondary" className="text-xs">SIGTAS</Badge>}
                        {entity.presentSVLMOD && <Badge variant="secondary" className="text-xs">SVLMOD</Badge>}
                        {entity.presentScraper && <Badge variant="secondary" className="text-xs">Web</Badge>}
                      </div>
                    </div>
                    {isSelected && <CheckCircle2 className="h-5 w-5 text-primary" />}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {selected.length === 2 && (
        <Alert>
          <GitMerge className="h-4 w-4" />
          <AlertDescription>
            La comparaison et fusion automatique ne sont pas encore disponibles. Cette fonctionnalité sera ajoutée prochainement.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
