import { TYPE_COLORS } from "@/types/colors";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Filter, Link2, Link2Off, RotateCcw, Search, X } from "lucide-react";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useRef, useState } from "react";
import { MapFilters, FilterOptions, INITIAL_FILTERS } from "@/types/filterType";






export function FilterSidebar({
  filters,
  onChange,
  options,
  open,
  onToggle,
}: {
  filters: MapFilters;
  onChange: (f: MapFilters) => void;
  options: FilterOptions;
  open: boolean;
  onToggle: () => void;
}) {
  const [searchInput, setSearchInput] = useState(filters.search);
  const [nineaInput, setNineaInput] = useState(filters.ninea);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nineaTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      onChange({ ...filters, search: value });
    }, 400);
  };

  const handleNineaChange = (value: string) => {
    setNineaInput(value);
    if (nineaTimeout.current) clearTimeout(nineaTimeout.current);
    nineaTimeout.current = setTimeout(() => {
      onChange({ ...filters, ninea: value });
    }, 400);
  };

  const hasActiveFilters =
    filters.entityType !== "" ||
    filters.commune !== "" ||
    filters.search !== "" ||
    filters.ninea !== "" ||
    filters.linked !== "all";

  const resetFilters = () => {
    setSearchInput("");
    setNineaInput("");
    onChange(INITIAL_FILTERS);
  };

  if (!open) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="absolute top-4 left-4 z-[1000]"
        onClick={onToggle}
      >
        <Filter className="h-4 w-4 mr-2" />
        Filtres
        {hasActiveFilters && (
          <span className="ml-1.5 h-2 w-2 rounded-full bg-primary inline-block" />
        )}
      </Button>
    );
  }

  return (
    <div className="absolute top-4 left-4 bg-white rounded-lg shadow-lg border z-[1000] w-72">
      <div className="flex items-center justify-between p-3 border-b">
        <h4 className="font-semibold text-sm flex items-center gap-2">
          <Filter className="h-4 w-4" />
          Filtres
        </h4>
        <div className="flex items-center gap-1">
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters} className="h-7 px-2 text-xs">
              <RotateCcw className="h-3 w-3 mr-1" />
              Réinitialiser
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onToggle} className="h-7 w-7 p-0">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="p-3 space-y-4">
        {/* Search */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Recherche</label>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="NICAD, propriétaire, entité..."
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
        </div>

        {/* NINEA */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">NINEA</label>
          <Input
            placeholder="Rechercher par NINEA..."
            value={nineaInput}
            onChange={(e) => handleNineaChange(e.target.value)}
            className="h-9 text-sm font-mono"
          />
        </div>

        {/* Entity type */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Type d&apos;entité</label>
          <Select
            value={filters.entityType || "_all"}
            onValueChange={(v) => onChange({ ...filters, entityType: v === "_all" ? "" : v })}
          >
            <SelectTrigger className="h-9 text-sm">
              <SelectValue placeholder="Tous les types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Tous les types</SelectItem>
              {options.types.map((t) => (
                <SelectItem key={t} value={t}>
                  <div className="flex items-center gap-2">
                    <div
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: TYPE_COLORS[t] || TYPE_COLORS.Autre }}
                    />
                    {t}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Commune */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Commune</label>
          <Select
            value={filters.commune || "_all"}
            onValueChange={(v) => onChange({ ...filters, commune: v === "_all" ? "" : v })}
          >
            <SelectTrigger className="h-9 text-sm">
              <SelectValue placeholder="Toutes les communes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">Toutes les communes</SelectItem>
              {options.communes.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Linked status */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">Rattachement</label>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id="filter-all"
                checked={filters.linked === "all"}
                onCheckedChange={() => onChange({ ...filters, linked: "all" })}
              />
              <label htmlFor="filter-all" className="text-sm cursor-pointer">Toutes</label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="filter-linked"
                checked={filters.linked === "linked"}
                onCheckedChange={() => onChange({ ...filters, linked: "linked" })}
              />
              <label htmlFor="filter-linked" className="text-sm cursor-pointer flex items-center gap-1.5">
                <Link2 className="h-3.5 w-3.5 text-green-600" />
                Rattachées
              </label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="filter-unlinked"
                checked={filters.linked === "unlinked"}
                onCheckedChange={() => onChange({ ...filters, linked: "unlinked" })}
              />
              <label htmlFor="filter-unlinked" className="text-sm cursor-pointer flex items-center gap-1.5">
                <Link2Off className="h-3.5 w-3.5 text-red-500" />
                Non rattachées
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
