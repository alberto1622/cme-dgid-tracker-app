export function exportToCSV(features: GeoJSON.Feature[]) {
  const header = [
    "NICAD",
    "Titulaire",
    "Occupant",
    "Surface",
    "Commune",
    "Région",
  ];

  const rows = features.map((f) => [
    f.properties?.nicad,
    f.properties?.titulaireDroit,
    f.properties?.occupant,
    f.properties?.surface,
    f.properties?.commune,
    f.properties?.region,
  ]);

  const csvContent = [header, ...rows]
    .map((row) => row.map((val) => `"${val || ""}"`).join(","))
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", "parcelles.csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
