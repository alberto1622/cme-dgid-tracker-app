// Risque view — heatmap, histogram, top risques

const RisqueView = ({ goTo }) => {
  const k = window.CME_DATA.kpis;
  const heatRows = [...new Set(window.CME_DATA.heatmapData.map(d => d.region))];
  const heatCols = [...new Set(window.CME_DATA.heatmapData.map(d => d.secteur))];

  // Distribution score
  const hist = window.CME_DATA.histScore;

  // Secteurs les plus risqués
  const secteurs = [...window.CME_DATA.parSecteur].sort((a, b) => b.score_moyen - a.score_moyen).slice(0, 8);

  // Top entreprises critiques
  const topCritiques = window.CME_DATA.entreprises
    .filter(e => e.categorie_risque === "critique")
    .sort((a,b) => b.score_risque_fraude - a.score_risque_fraude)
    .slice(0, 8);

  return (
    <div>
      <div style={{display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 4}}>
        <div>
          <h1 className="page-title">Analyse du risque fiscal</h1>
          <p className="page-subtitle">Score de fraude · matrices régions × secteurs · alertes consolidées</p>
        </div>
        <div style={{display: "flex", gap: 8}}>
          <button className="btn outline"><Icon name="settings" size={14}/>Paramètres scoring</button>
          <button className="btn primary"><Icon name="download" size={14}/>Export rapport</button>
        </div>
      </div>

      <div className="kpi-grid" style={{marginTop: 24, gridTemplateColumns: "repeat(4, 1fr)"}}>
        <KpiCard label="Risque critique"
                 value={fmtNb(k.nb_critique)}
                 delta={`${Math.round(k.nb_critique / k.total_entreprises * 100)} %`}
                 deltaKind="warn"
                 foot="du total"
                 accent="#7f1d1d"/>
        <KpiCard label="Risque élevé"
                 value={fmtNb(k.nb_eleve)}
                 delta={`${Math.round(k.nb_eleve / k.total_entreprises * 100)} %`}
                 deltaKind="warn"
                 foot="à contrôler"
                 accent="#b91c1c"/>
        <KpiCard label="Alertes absent fiscal"
                 value={fmtNb(k.alertes_absent_fiscal)}
                 delta="+5"
                 deltaKind="up"
                 foot="nouveaux ce mois"
                 accent="#b45309"/>
        <KpiCard label="Permis sans déclaration"
                 value={fmtNb(k.permis_risque_fiscal)}
                 delta="critique"
                 deltaKind="warn"
                 foot="à investiguer"
                 accent="#7f1d1d"/>
      </div>

      <div style={{display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 16, marginBottom: 16}}>
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Matrice risque — Région × Secteur</h3>
              <div className="card-meta">Score moyen de fraude (0-100), agrégé sur {k.total_entreprises} entreprises</div>
            </div>
          </div>
          <div className="card-body" style={{overflow: "auto"}}>
            <Heatmap rows={heatRows} cols={heatCols} data={window.CME_DATA.heatmapData}/>
            <div style={{display: "flex", alignItems: "center", gap: 12, marginTop: 18, fontSize: 11, color: "var(--muted-foreground)", fontFamily: "var(--font-mono)"}}>
              <span>SCORE</span>
              <div style={{
                flex: 1, height: 10, borderRadius: 5,
                background: "linear-gradient(90deg, rgba(22,101,52,0.3), rgba(180,83,9,0.6), rgba(185,28,28,0.9))"
              }}/>
              <span>0</span>
              <span>50</span>
              <span>100</span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Distribution du score</h3>
              <div className="card-meta">Histogramme · {k.total_entreprises} entreprises</div>
            </div>
          </div>
          <div className="card-body">
            <Histogram data={hist} height={160}/>
            <div style={{display: "flex", gap: 14, marginTop: 24, paddingTop: 14, borderTop: "1px solid var(--border)", flexWrap: "wrap", fontSize: 11}}>
              {["faible","moyen","eleve","critique"].map(c => (
                <span key={c} style={{display: "flex", alignItems: "center", gap: 5}}>
                  <span className="badge-dot" style={{background: RISK_COLORS[c]}}/>
                  {RISK_LABELS[c]}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16}}>
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Secteurs les plus risqués</h3>
              <div className="card-meta">Score moyen · top 8</div>
            </div>
          </div>
          <div className="card-body">
            {secteurs.map(s => {
              const cat = s.score_moyen >= 80 ? "critique" : s.score_moyen >= 55 ? "eleve" : s.score_moyen >= 30 ? "moyen" : "faible";
              return (
                <div key={s.secteur} style={{display: "grid", gridTemplateColumns: "1.6fr 1fr 50px 60px", alignItems: "center", gap: 12, padding: "8px 0", fontSize: 12.5, borderBottom: "1px solid var(--border)"}}>
                  <div style={{fontWeight: 500}}>{s.secteur}</div>
                  <div style={{height: 8, background: "var(--muted)", borderRadius: 4, overflow: "hidden"}}>
                    <div style={{width: `${s.score_moyen}%`, height: "100%", background: RISK_COLORS[cat], transition: "width 0.3s"}}/>
                  </div>
                  <div style={{fontFamily: "var(--font-mono)", fontWeight: 600, color: RISK_COLORS[cat], textAlign: "right"}}>{s.score_moyen}</div>
                  <div style={{fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--muted-foreground)", textAlign: "right"}}>n={s.nb}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="section-title">Top entreprises critiques</h3>
              <div className="card-meta">Score ≥ 80 · à contrôler en priorité</div>
            </div>
            <button className="btn ghost sm" onClick={() => goTo("entreprises")}>Tout voir</button>
          </div>
          <div className="card-body" style={{padding: 0}}>
            {topCritiques.map((e, i) => (
              <div key={e.numero_ninea}
                   onClick={() => goTo("entreprises", e.numero_ninea)}
                   style={{
                     display: "grid", gridTemplateColumns: "auto 1fr auto auto", gap: 12, alignItems: "center",
                     padding: "10px 20px", borderBottom: "1px solid var(--border)", cursor: "pointer",
                     fontSize: 13
                   }}>
                <div style={{
                  width: 28, height: 28, borderRadius: 6,
                  display: "grid", placeItems: "center",
                  background: "var(--risk-critical-bg)",
                  fontFamily: "var(--font-serif)", fontWeight: 700, color: "var(--risk-critical)",
                  fontSize: 12
                }}>{i + 1}</div>
                <div style={{minWidth: 0}}>
                  <div style={{fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{e.raison_sociale}</div>
                  <div style={{fontSize: 11, color: "var(--muted-foreground)", fontFamily: "var(--font-mono)"}}>{e.numero_ninea} · {e.libelle_region}</div>
                </div>
                <div style={{textAlign: "right"}}>
                  <div style={{fontFamily: "var(--font-serif)", fontWeight: 700, color: "var(--risk-critical)", fontSize: 18, lineHeight: 1}}>
                    {e.score_risque_fraude}
                  </div>
                </div>
                <Icon name="chevronRight" size={16} style={{color: "var(--muted-foreground)"}}/>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="section-title">Couverture multi-sources</h3>
            <div className="card-meta">Présence des acteurs dans CME · ANSD · SIGTAS · SVL · Scraping web</div>
          </div>
        </div>
        <div className="card-body">
          {window.CME_DATA.presenceMultisources.map(p => {
            const maxNb = Math.max(...window.CME_DATA.presenceMultisources.map(x => x.nb));
            return (
              <div key={p.profil} style={{display: "grid", gridTemplateColumns: "1fr 1.5fr 60px", alignItems: "center", gap: 14, padding: "8px 0", fontSize: 12.5}}>
                <div style={{display: "flex", gap: 4, flexWrap: "wrap"}}>
                  {["CME", "ANSD", "SIGTAS", "SVL", "SCRAPER"].map(s => (
                    <span key={s} style={{
                      padding: "2px 7px",
                      borderRadius: 4,
                      fontSize: 10, fontFamily: "var(--font-mono)",
                      fontWeight: 600,
                      background: p.sources.includes(s) ? "var(--primary)" : "var(--muted)",
                      color: p.sources.includes(s) ? "var(--primary-foreground)" : "var(--muted-foreground)",
                      opacity: p.sources.includes(s) ? 1 : 0.5
                    }}>{s}</span>
                  ))}
                </div>
                <div style={{height: 12, background: "var(--muted)", borderRadius: 6, overflow: "hidden"}}>
                  <div style={{width: `${(p.nb / maxNb) * 100}%`, height: "100%", background: "linear-gradient(90deg, var(--primary), var(--secondary))"}}/>
                </div>
                <div style={{fontFamily: "var(--font-mono)", fontWeight: 600, textAlign: "right"}}>{p.nb}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

window.RisqueView = RisqueView;
