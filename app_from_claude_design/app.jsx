// Main app shell + simple router

const App = () => {
  const [view, setView] = React.useState("dashboard");
  const [viewParam, setViewParam] = React.useState(null);

  const goTo = (v, param) => {
    setView(v);
    setViewParam(param || null);
    // Reset scroll
    const main = document.querySelector('.view');
    if (main) main.scrollTop = 0;
  };

  const navItems = [
    { id: "dashboard", label: "Vue d'ensemble", icon: "dashboard" },
    { id: "entreprises", label: "Entreprises", icon: "building" },
    { id: "carte", label: "Cartographie", icon: "map" },
    { id: "risque", label: "Analyse du risque", icon: "alert", badge: window.CME_DATA.kpis.nb_critique },
    { id: "permis", label: "Permis de construire", icon: "permis" },
  ];

  const navItems2 = [
    { id: "acteurs", label: "Acteurs immobiliers", icon: "users" },
    { id: "matrice", label: "Matrice cadastrale", icon: "grid" },
    { id: "sources", label: "Sources & qualité", icon: "sources" },
  ];

  const crumbs = {
    dashboard: ["Tableau de bord"],
    entreprises: ["Données", "Entreprises CME"],
    carte: ["Géospatial", "Cartographie cadastrale"],
    risque: ["Analyse", "Risque fiscal"],
    permis: ["Données", "Permis de construire"],
    acteurs: ["Données", "Acteurs immobiliers"],
    matrice: ["Données", "Matrice cadastrale"],
    sources: ["Système", "Sources & qualité"]
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="logo">C</div>
          <div>
            <h1>CME Insights</h1>
            <div className="sub">DGID · RNIP · NICAD</div>
          </div>
        </div>

        <div className="sidebar-section">Pilotage</div>
        {navItems.map(item => (
          <a key={item.id}
             className={"nav-item" + (view === item.id ? " active" : "")}
             onClick={() => goTo(item.id)}>
            <Icon name={item.icon} size={17} strokeWidth={1.8} style={{className: "nav-icon"}}/>
            {item.label}
            {item.badge && <span className="nav-badge">{item.badge}</span>}
          </a>
        ))}

        <div className="sidebar-section">Référentiels</div>
        {navItems2.map(item => (
          <a key={item.id}
             className={"nav-item" + (view === item.id ? " active" : "")}
             onClick={() => goTo(item.id)}>
            <Icon name={item.icon} size={17} strokeWidth={1.8}/>
            {item.label}
          </a>
        ))}

        <div className="sidebar-foot">
          <div className="avatar">AD</div>
          <div>
            <div className="who">Aïssatou Diop</div>
            <div className="role">Inspecteur · DGID</div>
          </div>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div className="crumbs">
            <Icon name="home" size={14}/>
            {crumbs[view].map((c, i, arr) => (
              <React.Fragment key={i}>
                <Icon name="chevronRight" size={11}/>
                {i === arr.length - 1 ? <strong>{c}</strong> : <span>{c}</span>}
              </React.Fragment>
            ))}
          </div>

          <div className="search">
            <Icon name="search" size={14}/>
            <input placeholder="Rechercher NINEA, NICAD, raison sociale…"/>
          </div>

          <button className="icon-btn"><Icon name="bell" size={18}/><span className="dot"/></button>
          <button className="icon-btn"><Icon name="settings" size={18}/></button>
        </div>

        <div className="view">
          {view === "dashboard" && <DashboardView goTo={goTo}/>}
          {view === "entreprises" && <EntreprisesView goTo={goTo} initialNinea={viewParam}/>}
          {view === "carte" && <MapView goTo={goTo}/>}
          {view === "risque" && <RisqueView goTo={goTo}/>}
          {view === "permis" && <PermisView goTo={goTo}/>}
          {(view === "acteurs" || view === "matrice" || view === "sources") && (
            <PlaceholderView title={crumbs[view][crumbs[view].length-1]}/>
          )}
        </div>
      </main>
    </div>
  );
};

const PlaceholderView = ({ title }) => (
  <div>
    <h1 className="page-title">{title}</h1>
    <p className="page-subtitle">Cette section est prévue dans l'analyse fonctionnelle — implémentation à suivre.</p>
    <div className="card" style={{marginTop: 24, padding: 60, textAlign: "center"}}>
      <Icon name="layers" size={48} style={{color: "var(--muted-foreground)", opacity: 0.4, marginBottom: 12}}/>
      <div style={{fontFamily: "var(--font-serif)", fontSize: 18, fontWeight: 600, marginBottom: 4}}>Section à venir</div>
      <div style={{color: "var(--muted-foreground)", fontSize: 13, maxWidth: 480, margin: "0 auto"}}>
        L'analyse fonctionnelle documente les requêtes SQL et visualisations associées (voir sections 3.5, 3.6, 3.7 du document). Implémentation à suivre.
      </div>
    </div>
  </div>
);

ReactDOM.createRoot(document.getElementById("root")).render(<App/>);
