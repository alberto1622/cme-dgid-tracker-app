// Map view — Leaflet
const MapView = ({ goTo }) => {
  const mapRef = React.useRef(null);
  const leafletMapRef = React.useRef(null);
  const layerRef = React.useRef(null);
  const [selectedParcelle, setSelectedParcelle] = React.useState(null);
  const [filters, setFilters] = React.useState({
    risque: "all",
    fiscal: "all",
    commune: "all"
  });
  const [layerMode, setLayerMode] = React.useState("risque"); // "risque" | "fiscal" | "vlf"

  // Initialize Leaflet map once
  React.useEffect(() => {
    if (leafletMapRef.current) return;
    const map = L.map(mapRef.current, {
      center: [14.708, -17.453],
      zoom: 13,
      zoomControl: true
    });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap, © CARTO'
    }).addTo(map);
    leafletMapRef.current = map;
    setTimeout(() => map.invalidateSize(), 100);
  }, []);

  // Redraw parcelles when filters / mode change
  React.useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;
    if (layerRef.current) {
      map.removeLayer(layerRef.current);
    }
    const filtered = window.CME_DATA.parcelles.filter(p =>
      (filters.risque === "all" || p.categorie_risque === filters.risque) &&
      (filters.fiscal === "all" || p.statut_fiscal === filters.fiscal) &&
      (filters.commune === "all" || p.commune === filters.commune)
    );
    const group = L.layerGroup();
    filtered.forEach(p => {
      let color;
      if (layerMode === "risque") color = RISK_COLORS[p.categorie_risque];
      else if (layerMode === "fiscal") color = FISCAL_COLORS[p.statut_fiscal];
      else {
        const t = Math.min(1, p.valeur_locative_fcfa / 50000000);
        color = `hsl(${30 - t * 30}, 70%, ${50 - t * 20}%)`;
      }
      const poly = L.polygon(p.polygon, {
        color: color,
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.55
      });
      poly.on('click', () => setSelectedParcelle(p));
      poly.bindPopup(`
        <h5>${p.raison_sociale}</h5>
        <div class="pop-meta">${p.nicad} · NINEA ${p.numero_ninea}</div>
        <div class="pop-kv"><span class="k">Commune</span><span>${p.commune}</span></div>
        <div class="pop-kv"><span class="k">Surface</span><span>${fmtNb(p.surface_parcelle_m2)} m²</span></div>
        <div class="pop-kv"><span class="k">Valeur locative</span><span>${fmtFcfa(p.valeur_locative_fcfa)}</span></div>
        <div class="pop-kv"><span class="k">Statut fiscal</span><span style="text-transform:capitalize">${FISCAL_LABELS[p.statut_fiscal]}</span></div>
        <div class="pop-kv"><span class="k">Risque</span><span style="color:${RISK_COLORS[p.categorie_risque]};font-weight:600">${RISK_LABELS[p.categorie_risque]}</span></div>
      `);
      group.addLayer(poly);
    });
    group.addTo(map);
    layerRef.current = group;
  }, [filters, layerMode]);

  const filteredCount = window.CME_DATA.parcelles.filter(p =>
    (filters.risque === "all" || p.categorie_risque === filters.risque) &&
    (filters.fiscal === "all" || p.statut_fiscal === filters.fiscal) &&
    (filters.commune === "all" || p.commune === filters.commune)
  ).length;

  const filteredParcelles = window.CME_DATA.parcelles.filter(p =>
    (filters.risque === "all" || p.categorie_risque === filters.risque) &&
    (filters.fiscal === "all" || p.statut_fiscal === filters.fiscal) &&
    (filters.commune === "all" || p.commune === filters.commune)
  );

  const totalVlf = filteredParcelles.reduce((a, b) => a + b.valeur_locative_fcfa, 0);
  const totalSurf = filteredParcelles.reduce((a, b) => a + b.surface_parcelle_m2, 0);

  const communes = [...new Set(window.CME_DATA.parcelles.map(p => p.commune))];

  return (
    <div>
      <div style={{display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12}}>
        <div>
          <h1 className="page-title">Cartographie cadastrale</h1>
          <p className="page-subtitle" style={{marginBottom: 12}}>Parcelles NICAD liées aux entreprises CME · vue PostGIS</p>
        </div>
        <div style={{display: "flex", gap: 8}}>
          <button className="btn outline"><Icon name="layers" size={14}/>Couches</button>
          <button className="btn outline"><Icon name="download" size={14}/>Export GeoJSON</button>
        </div>
      </div>

      <div className="filters">
        <div className="filter-chip">
          <Icon name="filter" size={12}/>
          <select value={filters.risque} onChange={e => setFilters({...filters, risque: e.target.value})}>
            <option value="all">Tous risques</option>
            <option value="faible">Risque faible</option>
            <option value="moyen">Risque moyen</option>
            <option value="eleve">Risque élevé</option>
            <option value="critique">Risque critique</option>
          </select>
        </div>
        <div className="filter-chip">
          <select value={filters.fiscal} onChange={e => setFilters({...filters, fiscal: e.target.value})}>
            <option value="all">Tous statuts</option>
            <option value="a_jour">À jour</option>
            <option value="partiel">Partiel</option>
            <option value="non_declare">Non déclaré</option>
          </select>
        </div>
        <div className="filter-chip">
          <select value={filters.commune} onChange={e => setFilters({...filters, commune: e.target.value})}>
            <option value="all">Toutes communes</option>
            {communes.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div style={{marginLeft: "auto", display: "flex", gap: 4, background: "var(--muted)", padding: 3, borderRadius: 8}}>
          {[["risque", "Risque"], ["fiscal", "Statut fiscal"], ["vlf", "Valeur locative"]].map(([k, l]) => (
            <button key={k}
                    onClick={() => setLayerMode(k)}
                    style={{
                      padding: "5px 12px",
                      borderRadius: 6,
                      fontSize: 12, fontWeight: 500,
                      background: layerMode === k ? "var(--card)" : "transparent",
                      color: layerMode === k ? "var(--foreground)" : "var(--muted-foreground)",
                      boxShadow: layerMode === k ? "var(--shadow-sm)" : "none"
                    }}>{l}</button>
          ))}
        </div>
      </div>

      <div className="map-layout">
        <div className="map-sidebar">
          <div style={{padding: "16px 18px", borderBottom: "1px solid var(--border)"}}>
            <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4}}>
              <h3 className="section-title">Parcelles</h3>
              <Badge type="outline">{filteredCount}</Badge>
            </div>
            <div style={{fontSize: 12, color: "var(--muted-foreground)"}}>Cliquez pour zoomer</div>
          </div>
          <div style={{flex: 1, overflow: "auto"}}>
            {filteredParcelles.slice(0, 60).map(p => (
              <div key={p.nicad}
                   onClick={() => {
                     setSelectedParcelle(p);
                     leafletMapRef.current.setView([p.lat, p.lon], 17);
                   }}
                   style={{
                     padding: "12px 18px",
                     borderBottom: "1px solid var(--border)",
                     cursor: "pointer",
                     background: selectedParcelle && selectedParcelle.nicad === p.nicad ? "var(--accent)" : "transparent"
                   }}>
                <div style={{display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8}}>
                  <div style={{minWidth: 0, flex: 1}}>
                    <div style={{fontWeight: 600, fontSize: 13, marginBottom: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>
                      {p.raison_sociale}
                    </div>
                    <div style={{fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--muted-foreground)"}}>
                      {p.nicad}
                    </div>
                  </div>
                  <RiskBadge level={p.categorie_risque}/>
                </div>
                <div style={{display: "flex", gap: 14, marginTop: 8, fontSize: 11.5, color: "var(--muted-foreground)"}}>
                  <span>{p.commune}</span>
                  <span style={{fontFamily: "var(--font-mono)"}}>{fmtNb(p.surface_parcelle_m2)} m²</span>
                  <span style={{fontFamily: "var(--font-mono)", marginLeft: "auto"}}>{fmtFcfa(p.valeur_locative_fcfa)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="map-container">
          <div ref={mapRef} id="leaflet-map"/>
          <div className="map-stats">
            <div className="ms">
              <div className="ms-num">{filteredCount}</div>
              <div className="ms-label">Parcelles</div>
            </div>
            <div className="ms">
              <div className="ms-num">{fmtNb(totalSurf / 1000)} k</div>
              <div className="ms-label">m² total</div>
            </div>
            <div className="ms">
              <div className="ms-num">{fmtFcfa(totalVlf)}</div>
              <div className="ms-label">VLF cumulée</div>
            </div>
          </div>
          <div className="map-legend">
            <h4>Légende — {layerMode === "risque" ? "Catégorie de risque" : layerMode === "fiscal" ? "Statut fiscal" : "Valeur locative"}</h4>
            {layerMode === "risque" && ["faible", "moyen", "eleve", "critique"].map(l => (
              <div key={l} className="lg">
                <span className="lg-sw" style={{background: RISK_COLORS[l]}}/>
                <span>{RISK_LABELS[l]}</span>
              </div>
            ))}
            {layerMode === "fiscal" && ["a_jour", "partiel", "non_declare"].map(s => (
              <div key={s} className="lg">
                <span className="lg-sw" style={{background: FISCAL_COLORS[s]}}/>
                <span>{FISCAL_LABELS[s]}</span>
              </div>
            ))}
            {layerMode === "vlf" && (
              <>
                <div className="lg"><span className="lg-sw" style={{background: "hsl(30, 70%, 50%)"}}/><span>Faible</span></div>
                <div className="lg"><span className="lg-sw" style={{background: "hsl(15, 70%, 40%)"}}/><span>Moyenne</span></div>
                <div className="lg"><span className="lg-sw" style={{background: "hsl(0, 70%, 30%)"}}/><span>Élevée (&gt;50M F)</span></div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

window.MapView = MapView;
