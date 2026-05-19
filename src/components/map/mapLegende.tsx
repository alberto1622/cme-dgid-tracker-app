import { Layers, X } from "lucide-react";
import { Button } from "../ui/button";
import { TYPE_COLORS } from "@/types/colors";

export function MapLegend({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute top-4 right-4 bg-white rounded-lg shadow-lg border p-3 z-[1000]">
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-semibold text-sm flex items-center gap-2">
          <Layers className="h-4 w-4" />
          Légende
        </h4>
        <Button variant="ghost" size="sm" onClick={onClose} className="h-6 w-6 p-0">
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="space-y-1">
        {Object.entries(TYPE_COLORS).map(([type, color]) => (
          <div key={type} className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded border" style={{ backgroundColor: `${color}66`, borderColor: color }} />
            <span>{type}</span>
          </div>
        ))}
      </div>
    </div>
  );
}