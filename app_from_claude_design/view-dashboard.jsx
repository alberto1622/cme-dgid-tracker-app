// All app views

const data = window.CME_DATA;

// === Dashboard ===
const DashboardView = ({ goTo }) => {
  const k = data.kpis;

  const fiscalDonut = [
    {label: "À jour", value: data.entreprises.filter(e => e.statut_fiscal === "a_jour").length, color: "#166534"},
    {label: "Partiel", value: data.entreprises.filter(e => e.statut_fiscal === "partiel").length, color: "#b45309"},
    {label: "Non déclaré", value: data.entreprises.filter(e => e.statut_fiscal === "non_declare").length, color: "#b91c1c"},
  ];

  const risqueDonut = [
    {label: "Faible", value: data.entreprises.filter(e => e.categorie_risque === "faible").length, color: "#166534"},
    {label: "Moyen", value: data.entreprises.filter(e => e.categorie_risque === "moyen").length, color: "#b45309"},
    {label: "Élevé", value: data.entreprises.filter(e => e.categorie_risque === "eleve").length, color: "#b91c1c"},
    {label: "Critique", value: data.entreprises.filter(e => e.categorie_risque === "critique").length, color: "#7f1d1d"},
  ];

  const topRegions = data.parRegion.slice(0, 7);
  const maxNbRegion = Math.max(...topRegions.map(r => r.nb));

  const alertes = [
    {type: "Entreprise avec permis mais absente fiscalement", nb: k.permis_risque_fiscal, severity: "critique", icon: "permis"},
    {type: "Parcelles sans déclaration", nb: k.alertes_parcelle_sans_decl, severity: "eleve", icon: "map"},
    {type: "Entreprises absentes du fiscal", nb: k.alertes_absent_fiscal, severity: "eleve", icon: "alert"},
    {type: "Incohérence adresse déclarée vs cadastre", nb: k.alertes_incoherence_adresse, severity: "moyen", icon: "building"},
  ];

  // Mock sparkline data
  const spk = (base) => Array.from({length: 12}, (_, i) => base + Math.sin(i * 0.7) * (base * 0.12) + i * (base * 0.02));

  return (
    <div>
      <div style={{display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 4}}>
        <div>
          <h1 className="page-title">Vue d'ensemble CME</h1>
          <p className="page-subtitle">Tableau de bord — Contribuables Économiques et Mobilisables · campagne fiscale 2025</p>
        </div>
        <div style={{display: "flex", gap: 8}}>
          <button className="btn outline"><Icon name="filter" size={14}/>Période</button>
          <button className="btn outline"><Icon name="download" size={14}/>Exporter</button>
          <button className="btn primary"><Icon name="alert" size={14}/>Voir alertes ({k.alertes_absent_fiscal + k.alertes_parcelle_sans_decl})</button>
        </div>
      </div>

      <div className="kpi-grid" style={{marginTop: 24}}>
        <div className="kpi" style={{borderLeft: "3px solid var(--primary)"}}>
          <div className="kpi-label">Entreprises CME</div>
          <div className="kpi-value">{fmtNb(k.total_entreprises)}</div>
          <div className="kpi-foot">
            <span className="kpi-delta up"><Icon name="arrowUp" size={11} strokeWidth={2.4}/>+12</span>
            <span>vs trim. préc.</span>
          </div>
          <div className="kpi-sparkline"><Sparkline values={spk(k.total_entreprises / 12)} color="var(--primary)"/></div>
        </div>

        <div className="kpi" style={{borderLeft: "3px solid #166534"}}>
          <div className="kpi-label">Taux de conformité</div>
          <div className="kpi-value">{k.pct_conformes}<span style={{fontSize: 18, fontWeight: 500, color: "var(--muted-foreground)"}}>%</span></div>
          <div className="kpi-foot">
            <span className="kpi-delta down"><Icon name="arrowDown" size={11} strokeWidth={2.4}/>-3,2 pts</span>
            <span>vs N-1</span>
          </div>
          <div className="kpi-sparkline"><Sparkline values={[42,44,43,46,48,47,45,44,42,41,40,k.pct_conformes]} color="#166534"/></div>
        </div>

        <div className="kpi" style={{borderLeft: "3px solid var(--secondary)"}}>
          <div className="kpi-label">Score risque moyen</div>
          <div className="kpi-value">{k.score_moyen}<span style={{fontSize: 18, fontWeight: 500, color: "var(--muted-foreground)"}}>/100</span></div>
          <div className="kpi-foot">
            <span className="kpi-delta warn"><Icon name="alert" size={11} strokeWidth={2.4}/>élevé</span>
            <span>{k.nb_critique + k.nb_eleve} entr. à risque</span>
          </div>
          <div className="kpi-sparkline"><Sparkline values={spk(k.score_moyen / 5)} color="var(--secondary)"/></div>
        </div>

        <div className="kpi" style={{borderLeft: "3px solid var(--chart-2)"}}>
          <div className="kpi-label">Parcelles liées</div>
          <div className="kpi-value">{fmtNb(k.total_parcelles)}</div>
          <div className="kpi-foot">
            <span className="kpi-delta up"><Icon name="arrowUp" size={11} strokeWidth={2.4}/>+8,4 %</span>
            <span>VLF totale : {fmtFcfa(k.vlf_totale_fcfa)}</span>
          </div>
          <div className="kpi-sparkline"><Sparkline values={spk(k.total_parcelles / 4)} color="var(--chart-2)"/></div>
        </div>
      </div>

      <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16}}>
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Statut fiscal</h3>
              <div className="card-meta">{k.total_entreprises} entreprises</div>
            </div>
            <button className="btn ghost sm">Détails <Icon name="chevronRight" size={12}/></button>
          </div>
          <div className="card-body">
            <DonutWithLegend data={fiscalDonut}/>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Catégorie de risque</h3>
              <div className="card-meta">Score de fraude pondéré</div>
            </div>
            <button className="btn ghost sm" onClick={() => goTo("risque")}>Analyser <Icon name="chevronRight" size={12}/></button>
          </div>
          <div className="card-body">
            <DonutWithLegend data={risqueDonut}/>
          </div>
        </div>
      </div>

      <div style={{display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 16, marginBottom: 16}}>
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Répartition par région</h3>
              <div className="card-meta">Top 7 · Sénégal</div>
            </div>
            <Badge type="outline">14 régions</Badge>
          </div>
          <div className="card-body">
            {topRegions.map(r => (
              <div key={r.region} style={{display: "grid", gridTemplateColumns: "130px 1fr 80px", alignItems: "center", gap: 12, padding: "6px 0", fontSize: 12.5}}>
                <div style={{fontWeight: 500}}>{r.region}</div>
                <div style={{display: "flex", height: 18, background: "var(--muted)", borderRadius: 9, overflow: "hidden"}}>
                  <div style={{width: `${(r.a_jour / maxNbRegion) * 100}%`, background: "#166534"}} title={`À jour: ${r.a_jour}`}/>
                  <div style={{width: `${(r.partiel / maxNbRegion) * 100}%`, background: "#b45309"}} title={`Partiel: ${r.partiel}`}/>
                  <div style={{width: `${(r.non_declare / maxNbRegion) * 100}%`, background: "#b91c1c"}} title={`Non déclaré: ${r.non_declare}`}/>
                </div>
                <div style={{fontFamily: "var(--font-mono)", fontSize: 12, textAlign: "right", color: "var(--muted-foreground)"}}>{r.nb}</div>
              </div>
            ))}
            <div style={{display: "flex", gap: 14, marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--border)", fontSize: 11}}>
              <span style={{display: "flex", alignItems: "center", gap: 5}}><span className="badge-dot" style={{background: "#166534"}}/>À jour</span>
              <span style={{display: "flex", alignItems: "center", gap: 5}}><span className="badge-dot" style={{background: "#b45309"}}/>Partiel</span>
              <span style={{display: "flex", alignItems: "center", gap: 5}}><span className="badge-dot" style={{background: "#b91c1c"}}/>Non déclaré</span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Alertes actives</h3>
              <div className="card-meta">{alertes.reduce((a,b) => a+b.nb, 0)} signaux à traiter</div>
            </div>
            <button className="btn ghost sm">Tout voir</button>
          </div>
          <div className="card-body">
            {alertes.map((a, i) => (
              <div key={i} className="alert-card" style={{borderLeftColor: RISK_COLORS[a.severity]}}>
                <div className="a-icon" style={{background: RISK_COLORS[a.severity] + "22", color: RISK_COLORS[a.severity]}}>
                  <Icon name={a.icon} size={16}/>
                </div>
                <div style={{flex: 1, minWidth: 0}}>
                  <div className="a-title">{a.type}</div>
                  <div className="a-meta">Sévérité {RISK_LABELS[a.severity].toLowerCase()} · MAJ il y a 2h</div>
                </div>
                <div style={{
                  fontFamily: "var(--font-serif)", fontWeight: 700,
                  fontSize: 22, color: RISK_COLORS[a.severity],
                  textAlign: "right"
                }}>{a.nb}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="section-title">Top entreprises à risque</h3>
            <div className="card-meta">Score ≥ 70 · à inspecter en priorité</div>
          </div>
          <button className="btn outline sm" onClick={() => goTo("entreprises")}>Voir toutes <Icon name="chevronRight" size={12}/></button>
        </div>
        <div style={{padding: "0 0 16px 0"}}>
          <table className="table">
            <thead>
              <tr>
                <th>NINEA</th>
                <th>Raison sociale</th>
                <th>Région · Commune</th>
                <th>Secteur</th>
                <th>Statut fiscal</th>
                <th>Risque</th>
                <th className="num">Score</th>
                <th className="num">Parcelles</th>
              </tr>
            </thead>
            <tbody>
              {data.entreprises
                .filter(e => e.categorie_risque === "critique" || e.categorie_risque === "eleve")
                .sort((a,b) => b.score_risque_fraude - a.score_risque_fraude)
                .slice(0, 6)
                .map(e => (
                  <tr key={e.numero_ninea} onClick={() => goTo("entreprises", e.numero_ninea)}>
                    <td className="ninea">{e.numero_ninea}</td>
                    <td className="raison">{e.raison_sociale}</td>
                    <td>{e.libelle_region} <span style={{color: "var(--muted-foreground)"}}>· {e.commune}</span></td>
                    <td style={{fontSize: 12.5}}>{e.libelle_macrosecteur}</td>
                    <td><FiscalBadge status={e.statut_fiscal}/></td>
                    <td><RiskBadge level={e.categorie_risque}/></td>
                    <td className="num" style={{fontWeight: 600, color: RISK_COLORS[e.categorie_risque]}}>{e.score_risque_fraude}</td>
                    <td className="num">{e.nb_parcelles_total}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

window.DashboardView = DashboardView;
