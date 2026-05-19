// Entreprises view — table + detail drawer

const EntreprisesView = ({ initialNinea, goTo }) => {
  const [search, setSearch] = React.useState("");
  const [filters, setFilters] = React.useState({
    region: "all",
    risque: "all",
    fiscal: "all",
    secteur: "all"
  });
  const [sortBy, setSortBy] = React.useState({ key: "score_risque_fraude", dir: "desc" });
  const [selectedNinea, setSelectedNinea] = React.useState(initialNinea || null);

  React.useEffect(() => {
    if (initialNinea) setSelectedNinea(initialNinea);
  }, [initialNinea]);

  const filtered = React.useMemo(() => {
    let list = window.CME_DATA.entreprises.filter(e => {
      if (search && !e.raison_sociale.toLowerCase().includes(search.toLowerCase())
          && !e.numero_ninea.includes(search)) return false;
      if (filters.region !== "all" && e.libelle_region !== filters.region) return false;
      if (filters.risque !== "all" && e.categorie_risque !== filters.risque) return false;
      if (filters.fiscal !== "all" && e.statut_fiscal !== filters.fiscal) return false;
      if (filters.secteur !== "all" && e.libelle_macrosecteur !== filters.secteur) return false;
      return true;
    });
    list.sort((a, b) => {
      const av = a[sortBy.key], bv = b[sortBy.key];
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === "number") return sortBy.dir === "asc" ? av - bv : bv - av;
      return sortBy.dir === "asc" ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
    return list;
  }, [search, filters, sortBy]);

  const selected = selectedNinea ? window.CME_DATA.entreprises.find(e => e.numero_ninea === selectedNinea) : null;

  const sortable = (key, label) => {
    const isActive = sortBy.key === key;
    return (
      <th onClick={() => setSortBy({key, dir: isActive && sortBy.dir === "desc" ? "asc" : "desc"})}
          style={{cursor: "pointer", userSelect: "none"}}>
        <span style={{display: "inline-flex", alignItems: "center", gap: 4}}>
          {label}
          {isActive && <Icon name={sortBy.dir === "asc" ? "arrowUp" : "arrowDown"} size={10} strokeWidth={2.5}/>}
        </span>
      </th>
    );
  };

  return (
    <div>
      <div style={{display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 4}}>
        <div>
          <h1 className="page-title">Entreprises CME</h1>
          <p className="page-subtitle">Vue 360 — registre NINEA, statut fiscal, patrimoine, alertes</p>
        </div>
        <div style={{display: "flex", gap: 8}}>
          <button className="btn outline"><Icon name="filter" size={14}/>Filtres avancés</button>
          <button className="btn outline"><Icon name="download" size={14}/>Export CSV</button>
        </div>
      </div>

      <div className="filters" style={{marginTop: 24}}>
        <div className="filter-chip" style={{paddingLeft: 12, width: 320}}>
          <Icon name="search" size={14}/>
          <input type="text" placeholder="NINEA ou raison sociale…"
                 value={search} onChange={e => setSearch(e.target.value)}
                 style={{flex: 1, background: "transparent", border: "none", outline: "none", fontSize: 12.5}}/>
        </div>
        <div className="filter-chip">
          <select value={filters.region} onChange={e => setFilters({...filters, region: e.target.value})}>
            <option value="all">Toutes régions</option>
            {window.CME_DATA.regions.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div className="filter-chip">
          <select value={filters.secteur} onChange={e => setFilters({...filters, secteur: e.target.value})}>
            <option value="all">Tous secteurs</option>
            {window.CME_DATA.macrosecteurs.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="filter-chip">
          <select value={filters.risque} onChange={e => setFilters({...filters, risque: e.target.value})}>
            <option value="all">Tout risque</option>
            <option value="faible">Faible</option>
            <option value="moyen">Moyen</option>
            <option value="eleve">Élevé</option>
            <option value="critique">Critique</option>
          </select>
        </div>
        <div className="filter-chip">
          <select value={filters.fiscal} onChange={e => setFilters({...filters, fiscal: e.target.value})}>
            <option value="all">Tout statut fiscal</option>
            <option value="a_jour">À jour</option>
            <option value="partiel">Partiel</option>
            <option value="non_declare">Non déclaré</option>
          </select>
        </div>
        <div style={{marginLeft: "auto", fontSize: 12.5, color: "var(--muted-foreground)"}}>
          <strong style={{color: "var(--foreground)"}}>{fmtNb(filtered.length)}</strong> entreprise{filtered.length > 1 ? "s" : ""}
        </div>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>NINEA</th>
              {sortable("raison_sociale", "Raison sociale")}
              <th>Région · Commune</th>
              <th>Secteur</th>
              {sortable("capital", "Capital")}
              <th>Statut fiscal</th>
              <th>Risque</th>
              {sortable("score_risque_fraude", "Score")}
              {sortable("nb_parcelles_total", "Parcelles")}
              <th style={{width: 80}}>Alertes</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 50).map(e => {
              const nbAlertes = (e.alerte_absent_fiscal ? 1 : 0) + (e.alerte_incoherence_adresse ? 1 : 0) + (e.alerte_parcelle_sans_declaration ? 1 : 0);
              return (
                <tr key={e.numero_ninea}
                    className={selectedNinea === e.numero_ninea ? "selected" : ""}
                    onClick={() => setSelectedNinea(e.numero_ninea)}>
                  <td className="ninea">{e.numero_ninea}</td>
                  <td className="raison">{e.raison_sociale}</td>
                  <td>{e.libelle_region} <span style={{color: "var(--muted-foreground)"}}>· {e.commune}</span></td>
                  <td style={{fontSize: 12.5}}>{e.libelle_macrosecteur}</td>
                  <td className="num" style={{fontFamily: "var(--font-mono)", fontSize: 12}}>{fmtFcfa(e.capital)}</td>
                  <td><FiscalBadge status={e.statut_fiscal}/></td>
                  <td><RiskBadge level={e.categorie_risque}/></td>
                  <td className="num" style={{fontWeight: 600, color: RISK_COLORS[e.categorie_risque]}}>{e.score_risque_fraude}</td>
                  <td className="num">{e.nb_parcelles_total}</td>
                  <td className="num">
                    {nbAlertes > 0 ? (
                      <span style={{
                        display: "inline-grid", placeItems: "center",
                        width: 22, height: 22, borderRadius: "50%",
                        background: "var(--risk-high-bg)", color: "var(--risk-high)",
                        fontSize: 11, fontWeight: 700
                      }}>{nbAlertes}</span>
                    ) : <span style={{color: "var(--muted-foreground)"}}>—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{fontSize: 11.5, color: "var(--muted-foreground)", padding: "12px 4px", fontFamily: "var(--font-mono)"}}>
        Affichage 1 – {Math.min(50, filtered.length)} sur {fmtNb(filtered.length)} · sortie via API <code>mart_data_smart_cme</code>
      </div>

      {selected && <EntrepriseDrawer entreprise={selected} onClose={() => setSelectedNinea(null)} goTo={goTo}/>}
    </div>
  );
};

const EntrepriseDrawer = ({ entreprise: e, onClose, goTo }) => {
  const parcelles = window.CME_DATA.parcelles.filter(p => p.numero_ninea === e.numero_ninea);
  const permis = window.CME_DATA.permis.filter(p => p.ninea === e.numero_ninea);
  const alertes = [];
  if (e.alerte_absent_fiscal) alertes.push({type: "Absente du registre fiscal", severity: "eleve"});
  if (e.alerte_incoherence_adresse) alertes.push({type: "Incohérence adresse déclarée / cadastre", severity: "moyen"});
  if (e.alerte_parcelle_sans_declaration) alertes.push({type: "Parcelle détenue sans déclaration", severity: "eleve"});
  if (e.a_permis_construire && e.statut_fiscal === "non_declare") alertes.push({type: "Permis de construire actif mais absente du fiscal", severity: "critique"});

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose}/>
      <div className="drawer">
        <div className="drawer-head">
          <div style={{flex: 1, minWidth: 0}}>
            <div style={{fontSize: 11, fontFamily: "var(--font-mono)", color: "var(--muted-foreground)", letterSpacing: "0.05em"}}>
              NINEA {e.numero_ninea}
            </div>
            <h2 style={{margin: "4px 0 8px 0", fontFamily: "var(--font-serif)", fontSize: 22, fontWeight: 700}}>
              {e.raison_sociale}
            </h2>
            <div style={{display: "flex", gap: 8, flexWrap: "wrap"}}>
              <FiscalBadge status={e.statut_fiscal}/>
              <RiskBadge level={e.categorie_risque}/>
              <Badge type="outline">{e.libelle_regime_juridique}</Badge>
              {e.presence_web && <Badge type="outline"><Icon name="globe" size={10}/> Présence web</Badge>}
            </div>
          </div>
          <button className="btn ghost sm" onClick={onClose} style={{width: 32, height: 32, padding: 0}}>
            <Icon name="close" size={16}/>
          </button>
        </div>

        <div className="drawer-body">
          <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 20}}>
            <div style={{padding: "14px 16px", background: "var(--muted)", borderRadius: 8}}>
              <div style={{fontSize: 10.5, fontFamily: "var(--font-mono)", color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4}}>
                Score risque fraude
              </div>
              <div style={{fontFamily: "var(--font-serif)", fontSize: 32, fontWeight: 700, color: RISK_COLORS[e.categorie_risque], lineHeight: 1}}>
                {e.score_risque_fraude}<span style={{fontSize: 16, color: "var(--muted-foreground)", fontWeight: 500}}>/100</span>
              </div>
              <div style={{height: 6, background: "rgba(0,0,0,0.06)", borderRadius: 3, marginTop: 10, overflow: "hidden"}}>
                <div style={{width: e.score_risque_fraude + "%", height: "100%", background: RISK_COLORS[e.categorie_risque]}}/>
              </div>
            </div>
            <div style={{padding: "14px 16px", background: "var(--muted)", borderRadius: 8}}>
              <div style={{fontSize: 10.5, fontFamily: "var(--font-mono)", color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4}}>
                Capital social
              </div>
              <div style={{fontFamily: "var(--font-serif)", fontSize: 22, fontWeight: 700, lineHeight: 1.2}}>
                {fmtFcfa(e.capital)}
              </div>
              <div style={{fontSize: 12, color: "var(--muted-foreground)", marginTop: 4}}>
                Tranche {e.tranche_capital}
              </div>
            </div>
          </div>

          {alertes.length > 0 && (
            <>
              <h4 style={{fontSize: 11, fontFamily: "var(--font-mono)", letterSpacing: "0.1em", color: "var(--muted-foreground)", textTransform: "uppercase", marginBottom: 10}}>
                Alertes — {alertes.length}
              </h4>
              {alertes.map((a, i) => (
                <div key={i} className="alert-card" style={{borderLeftColor: RISK_COLORS[a.severity]}}>
                  <div className="a-icon" style={{background: RISK_COLORS[a.severity] + "22", color: RISK_COLORS[a.severity]}}>
                    <Icon name="alert" size={16}/>
                  </div>
                  <div style={{flex: 1}}>
                    <div className="a-title">{a.type}</div>
                    <div className="a-meta">Sévérité {RISK_LABELS[a.severity].toLowerCase()}</div>
                  </div>
                </div>
              ))}
              <div style={{height: 20}}/>
            </>
          )}

          <h4 style={{fontSize: 11, fontFamily: "var(--font-mono)", letterSpacing: "0.1em", color: "var(--muted-foreground)", textTransform: "uppercase", marginBottom: 6}}>
            Identité
          </h4>
          <div className="kv"><span className="k">Région</span><span className="v">{e.libelle_region}</span></div>
          <div className="kv"><span className="k">Commune</span><span className="v">{e.commune}</span></div>
          <div className="kv"><span className="k">Macrosecteur</span><span className="v">{e.libelle_macrosecteur}</span></div>
          <div className="kv"><span className="k">Régime juridique</span><span className="v">{e.libelle_regime_juridique}</span></div>
          <div className="kv"><span className="k">Tranche capital</span><span className="v">{e.tranche_capital}</span></div>

          <div className="divider"/>

          <h4 style={{fontSize: 11, fontFamily: "var(--font-mono)", letterSpacing: "0.1em", color: "var(--muted-foreground)", textTransform: "uppercase", marginBottom: 6}}>
            Patrimoine — {parcelles.length} parcelle{parcelles.length > 1 ? "s" : ""} NICAD
          </h4>
          {parcelles.length === 0 ? (
            <div style={{fontSize: 12.5, color: "var(--muted-foreground)", padding: "8px 0", fontStyle: "italic"}}>
              Aucune parcelle liée
            </div>
          ) : (
            parcelles.slice(0, 5).map(p => (
              <div key={p.nicad} style={{
                padding: "10px 12px",
                border: "1px solid var(--border)",
                borderRadius: 6,
                marginBottom: 6,
                fontSize: 12.5,
                display: "flex", justifyContent: "space-between", alignItems: "center"
              }}>
                <div>
                  <div style={{fontFamily: "var(--font-mono)", fontSize: 11.5, color: "var(--muted-foreground)"}}>{p.nicad}</div>
                  <div style={{fontWeight: 500, marginTop: 2}}>{p.commune} · {fmtNb(p.surface_parcelle_m2)} m²</div>
                </div>
                <div style={{textAlign: "right"}}>
                  <div style={{fontFamily: "var(--font-mono)", fontWeight: 600}}>{fmtFcfa(p.valeur_locative_fcfa)}</div>
                  <div style={{fontSize: 11, color: "var(--muted-foreground)", marginTop: 2}}>VLF annuelle</div>
                </div>
              </div>
            ))
          )}

          {permis.length > 0 && (
            <>
              <div className="divider"/>
              <h4 style={{fontSize: 11, fontFamily: "var(--font-mono)", letterSpacing: "0.1em", color: "var(--muted-foreground)", textTransform: "uppercase", marginBottom: 6}}>
                Permis de construire — {permis.length}
              </h4>
              {permis.slice(0, 5).map(p => (
                <div key={p.numero_dossier} style={{
                  padding: "10px 12px",
                  border: "1px solid var(--border)",
                  borderRadius: 6,
                  marginBottom: 6,
                  fontSize: 12.5
                }}>
                  <div style={{display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                    <div style={{fontFamily: "var(--font-mono)", fontSize: 11.5, color: "var(--muted-foreground)"}}>{p.numero_dossier}</div>
                    <Badge type={p.etat_simplifie === "accordé" ? "fiscal-a_jour" : p.etat_simplifie === "refusé" ? "fiscal-non_declare" : "fiscal-partiel"}>
                      {p.etat_simplifie}
                    </Badge>
                  </div>
                  <div style={{marginTop: 4, fontWeight: 500}}>
                    {p.type_travaux_simplifie} · {p.usage_simplifie}
                  </div>
                  <div style={{fontSize: 11.5, color: "var(--muted-foreground)", marginTop: 2, display: "flex", gap: 12}}>
                    <span>{p.date_dossier}</span>
                    <span>{fmtNb(p.superficie_batie_m2)} m² bâtis</span>
                    <span>{p.nombre_niveaux} niveau{p.nombre_niveaux > 1 ? "x" : ""}</span>
                  </div>
                </div>
              ))}
            </>
          )}

          <div className="divider"/>

          <div style={{display: "flex", gap: 8}}>
            <button className="btn primary" style={{flex: 1}}>
              <Icon name="alert" size={14}/>Lancer contrôle fiscal
            </button>
            <button className="btn outline" onClick={() => goTo("carte")}>
              <Icon name="map" size={14}/>Voir sur carte
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

window.EntreprisesView = EntreprisesView;
