export type MapFilters = {
  entityType: string | undefined;
  commune: string;
  search: string;
  ninea: string;
  linked: "all" | "linked" | "unlinked";
};

export type FilterOptions = {
  communes: string[];
  types: string[];
};

export const INITIAL_FILTERS: MapFilters = {
  entityType: "",
  commune: "",
  search: "",
  ninea: "",
  linked: "all",
};
