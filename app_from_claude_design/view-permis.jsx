// Permis de construire view — TELEDAC

const PermisView = ({ goTo }) => {
  const k = window.CME_DATA.kpis;
  const permis = window.CME_DATA.permis;

  // Filtres
  const [filters, setFilters] = React.useState({
    annee: "all",
    type: "all",
    etat: "all",
    riskOnly: false
  });

  const filtered = permis.filter(p =>
    (filters.annee === "all" || p.annee_dossier === parseInt(filters.annee)) &&
    (filters.type === "all" || p.type_travaux_simplifie === filters.type) &&
    (filters.etat === "all" || p.etat_simplifie === filters.etat) &&
    (!filters.riskOnly || p.flag_risque_fiscal)
  );

  const totalSurface = filtered.reduce((a, b) => a + b.superficie_batie_m2, 0);
  const totalNiveaux = filtered.reduce((a, b) => a + b.nombre_niveaux, 0);

  // KPIs propres
  const accordé = permis.filter(p => p.etat_simplifie === "accordé").length;
  const enInstruction = permis.filter(p => p.etat_simplifie === "en_instruction").length;
  const refusé = permis.filter(p => p.etat_simplifie === "refusé").length;

  return (
    <div>
      <div style={{display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 4}}>
        <div>
          <h1 className="page-title">Permis de construire</h1>
          <p className="page-subtitle">TELEDAC · suivi de l'activité de construction et anomalies fiscales</p>
        </div>
        <div style={{display: "flex", gap: 8}}>
          <button className="btn outline"><Icon name="map" size={14}/>Carte TELEDAC</button>
          <button className="btn outline"><Icon name="download" size={14}/>Export</button>
        </div>
      </div>

      <div className="kpi-grid" style={{marginTop: 24}}>
        <KpiCard label="Permis enregistrés"
                 value={fmtNb(k.nb_permis_total)}
                 foot={`${accordé} accordés · ${refusé} refusés`}
                 accent="var(--primary)"/>
        <KpiCard label="Surface bâtie cumulée"
                 value={fmtNb(permis.reduce((a,b) => a + b.superficie_batie_m2, 0) / 1000)}
                 delta="k m²"
                 deltaKind="up"
                 foot="depuis 2018"
                 accent="var(--chart-4)"/>
        <KpiCard label="Permis à risque fiscal"
                 value={fmtNb(k.permis_risque_fiscal)}
                 delta="critique"
                 deltaKind="warn"
                 foot={`${Math.round(k.permis_risque_fiscal / permis.length * 100)} % des permis`}
                 accent="#b91c1c"/>
        <KpiCard label="En instruction"
                 value={fmtNb(enInstruction)}
                 delta="↗"
                 deltaKind="warn"
                 foot="DGID + collectivités"
                 accent="var(--secondary)"/>
      </div>

      <div style={{display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 16, marginBottom: 16}}>
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Évolution des permis 2018 – 2025</h3>
              <div className="card-meta">Empilé par état · données TELEDAC</div>
            </div>
          </div>
          <div className="card-body">
            <StackedAreaChart data={window.CME_DATA.permisParAnnee}
                              keys={["accordé", "en_instruction", "refusé"]}
                              colors={["#634f36", "#c6a531", "#b91c1c"]}
                              height={220}/>
            <div style={{display: "flex", gap: 18, marginTop: 12, fontSize: 12}}>
              <span style={{display: "flex", alignItems: "center", gap: 6}}><span style={{width: 14, height: 10, background: "#634f36", borderRadius: 2}}/>Accordé</span>
              <span style={{display: "flex", alignItems: "center", gap: 6}}><span style={{width: 14, height: 10, background: "#c6a531", borderRadius: 2}}/>En instruction</span>
              <span style={{display: "flex", alignItems: "center", gap: 6}}><span style={{width: 14, height: 10, background: "#b91c1c", borderRadius: 2}}/>Refusé</span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Type de travaux × Usage</h3>
              <div className="card-meta">Matrice des permis</div>
            </div>
          </div>
          <div className="card-body" style={{overflow: "auto"}}>
            <table style={{width: "100%", borderCollapse: "separate", borderSpacing: 3, fontSize: 11.5}}>
              <thead>
                <tr>
                  <th style={{textAlign: "left", padding: 4, fontSize: 10, color: "var(--muted-foreground)", fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.07em", fontWeight: 600}}></th>
                  {window.CME_DATA.usagesPermis.map(u => (
                    <th key={u} style={{
                      writingMode: "vertical-rl", transform: "rotate(180deg)",
                      textAlign: "left", padding: 4, fontSize: 10,
                      color: "var(--muted-foreground)", fontFamily: "var(--font-mono)", fontWeight: 600
                    }}>{u}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {window.CME_DATA.typesTravaux.map(t => {
                  const row = window.CME_DATA.matriceTravauxUsage[t];
                  const maxRow = Math.max(...Object.values(row));
                  return (
                    <tr key={t}>
                      <td style={{padding: 4, fontSize: 11.5, fontWeight: 500, whiteSpace: "nowrap"}}>{t}</td>
                      {window.CME_DATA.usagesPermis.map(u => {
                        const v = row[u];
                        const t2 = maxRow === 0 ? 0 : v / maxRow;
                        return (
                          <td key={u} style={{
                            background: t2 === 0 ? "var(--muted)" : `rgba(99, 79, 54, ${0.2 + t2 * 0.7})`,
                            color: t2 > 0.5 ? "white" : "var(--foreground)",
                            textAlign: "center",
                            fontFamily: "var(--font-mono)",
                            fontWeight: 600,
                            borderRadius: 4,
                            padding: "10px 8px",
                            minWidth: 38
                          }}>{v || ""}</td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="section-title">Dossiers TELEDAC</h3>
            <div className="card-meta">{fmtNb(filtered.length)} permis · filtres ci-dessous</div>
          </div>
        </div>

        <div style={{padding: "0 20px 12px 20px"}}>
          <div className="filters">
            <div className="filter-chip">
              <select value={filters.annee} onChange={e => setFilters({...filters, annee: e.target.value})}>
                <option value="all">Toutes années</option>
                {[2025,2024,2023,2022,2021,2020,2019,2018].map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div className="filter-chip">
              <select value={filters.type} onChange={e => setFilters({...filters, type: e.target.value})}>
                <option value="all">Tout type</option>
                {window.CME_DATA.typesTravaux.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="filter-chip">
              <select value={filters.etat} onChange={e => setFilters({...filters, etat: e.target.value})}>
                <option value="all">Tout état</option>
                <option value="accordé">Accordé</option>
                <option value="en_instruction">En instruction</option>
                <option value="refusé">Refusé</option>
              </select>
            </div>
            <button className={"filter-chip" + (filters.riskOnly ? " active" : "")}
                    onClick={() => setFilters({...filters, riskOnly: !filters.riskOnly})}>
              <Icon name="flame" size={12}/>
              Risque fiscal uniquement
            </button>
          </div>
        </div>

        <table className="table">
          <thead>
            <tr>
              <th>N° dossier</th>
              <th>Date</th>
              <th>Entreprise / NINEA</th>
              <th>Commune</th>
              <th>Type travaux</th>
              <th>Usage</th>
              <th className="num">Niveaux</th>
              <th className="num">Surface bâtie</th>
              <th>État</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 30).map(p => (
              <tr key={p.numero_dossier}
                  onClick={() => goTo("entreprises", p.ninea)}
                  style={p.flag_risque_fiscal ? {background: "rgba(185,28,28,0.04)"} : {}}>
                <td className="ninea">{p.numero_dossier}</td>
                <td style={{fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--muted-foreground)"}}>{p.date_dossier}</td>
                <td>
                  <div className="raison" style={{display: "flex", alignItems: "center", gap: 6}}>
                    {p.flag_risque_fiscal && <Icon name="flame" size={14} style={{color: "#b91c1c"}}/>}
                    {p.raison_sociale}
                  </div>
                  <div className="ninea" style={{fontSize: 11}}>{p.ninea}</div>
                </td>
                <td style={{fontSize: 12.5}}>{p.commune}</td>
                <td style={{fontSize: 12.5}}>{p.type_travaux_simplifie}</td>
                <td><Badge type="outline">{p.usage_simplifie}</Badge></td>
                <td className="num">{p.nombre_niveaux}</td>
                <td className="num">{fmtNb(p.superficie_batie_m2)} m²</td>
                <td>
                  <Badge type={p.etat_simplifie === "accordé" ? "fiscal-a_jour" : p.etat_simplifie === "refusé" ? "fiscal-non_declare" : "fiscal-partiel"}>
                    {p.etat_simplifie}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

window.PermisView = PermisView;
