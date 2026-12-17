import React, { useEffect, useMemo, useState } from "react";
import "./style.css";

const STORE_COLORS = {
  "Store A": "#4f7cff",
  "Store B": "#18a887",
  "Store C": "#f2a34a",
};

const MONEY = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

function formatMoney(value, compact = false) {
  if (compact && value >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
  if (compact && value >= 100000) return `₹${(value / 100000).toFixed(1)} L`;
  return `₹${MONEY.format(Number(value) || 0)}`;
}

function getKpiValue(item) {
  if (item.format === "percent") return `${(item.value * 100).toFixed(1)}%`;
  return formatMoney(item.value, true);
}

function App() {
  const initialParams = new URLSearchParams(window.location.search);
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [selectedGroup, setSelectedGroup] = useState(initialParams.get("group") || "All");
  const [selectedStore, setSelectedStore] = useState(initialParams.get("store") || "All");
  const [selectedConfidence, setSelectedConfidence] = useState(initialParams.get("confidence") || "All");
  const [activeTab, setActiveTab] = useState("Stock");
  const [sortField, setSortField] = useState("costValueInr");
  const [sortDirection, setSortDirection] = useState("desc");
  const [showAllRows, setShowAllRows] = useState(false);
  const [unlockDialog, setUnlockDialog] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);

  useEffect(() => {
    fetch("/stock_dashboard.json")
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load stock_dashboard.json");
        return response.json();
      })
      .then((json) => {
        if (!json.kpis || !json.stores || !json.productGroups || !json.transfers) {
          throw new Error("The supplied JSON is missing required sections.");
        }
        setData(json);
      })
      .catch((error) => setLoadError(error.message));
  }, []);

  useEffect(() => {
    const query = new URLSearchParams();
    if (selectedGroup !== "All") query.set("group", selectedGroup);
    if (selectedStore !== "All") query.set("store", selectedStore);
    if (selectedConfidence !== "All") query.set("confidence", selectedConfidence);
    const queryString = query.toString();
    const nextUrl = queryString
      ? `${window.location.pathname}?${queryString}`
      : window.location.pathname;
    window.history.replaceState({}, "", nextUrl);
  }, [selectedGroup, selectedStore, selectedConfidence]);

  useEffect(() => {
    function restoreFiltersFromUrl() {
      const query = new URLSearchParams(window.location.search);
      setSelectedGroup(query.get("group") || "All");
      setSelectedStore(query.get("store") || "All");
      setSelectedConfidence(query.get("confidence") || "All");
    }
    window.addEventListener("popstate", restoreFiltersFromUrl);
    return () => window.removeEventListener("popstate", restoreFiltersFromUrl);
  }, []);

  useEffect(() => {
    function closeDialogOnEscape(event) {
      if (event.key === "Escape") setUnlockDialog(false);
    }
    window.addEventListener("keydown", closeDialogOnEscape);
    return () => window.removeEventListener("keydown", closeDialogOnEscape);
  }, []);

  const filteredTransfers = useMemo(() => {
    if (!data) return [];
    return data.transfers.filter((item) => {
      const groupMatches = selectedGroup === "All" || item.productGroup === selectedGroup;
      const storeMatches =
        selectedStore === "All" || item.from === selectedStore || item.to === selectedStore;
      const confidenceMatches =
        selectedConfidence === "All" || item.confidence === selectedConfidence;
      return groupMatches && storeMatches && confidenceMatches;
    });
  }, [data, selectedGroup, selectedStore, selectedConfidence]);

  const sortedTransfers = useMemo(() => {
    const rows = [...filteredTransfers];
    rows.sort((a, b) => {
      const first = a[sortField];
      const second = b[sortField];
      const comparison =
        typeof first === "number" && typeof second === "number"
          ? first - second
          : String(first || "").localeCompare(String(second || ""));
      return sortDirection === "asc" ? comparison : -comparison;
    });
    return rows;
  }, [filteredTransfers, sortField, sortDirection]);

  if (loadError) {
    return (
      <main className="status-screen">
        <div className="status-card">
          <span className="status-icon error-icon">!</span>
          <h1>Dashboard data could not load</h1>
          <p>{loadError}</p>
          <p className="status-help">Keep stock_dashboard.json inside the public folder and restart the Vite server.</p>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="status-screen">
        <div className="status-card">
          <span className="loading-mark" />
          <h1>Preparing your stock workspace</h1>
          <p>Loading the supplied sample data…</p>
        </div>
      </main>
    );
  }

  const transferUnits = filteredTransfers.reduce((total, item) => total + item.units, 0);
  const designCount = new Set(filteredTransfers.map((item) => item.design)).size;
  const moveNowCount = filteredTransfers.filter((item) => item.confidence === "Move now").length;
  const visibleRows = showAllRows ? sortedTransfers : sortedTransfers.slice(0, 10);

  function resetFilters() {
    setSelectedGroup("All");
    setSelectedStore("All");
    setSelectedConfidence("All");
    setShowAllRows(false);
  }

  function updateSort(field) {
    if (sortField === field) {
      setSortDirection((direction) => (direction === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  }

  function downloadCsv() {
    const columns = ["Design", "Product Group", "From", "To", "Units", "Cost Value (INR)", "Confidence", "Why"];
    const rows = filteredTransfers.map((item) => [
      item.design,
      item.productGroup,
      item.from,
      item.to,
      item.units,
      item.costValueInr,
      item.confidence,
      item.why,
    ]);
    const csvContent = [columns, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")
      )
      .join("\r\n");
    const file = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const fileUrl = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = fileUrl;
    link.download = "foresightflow-stock-transfers.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(fileUrl);
  }

  function handleTabKey(event, currentIndex) {
    const tabs = ["Stock", "Price", "Suppliers", "Exports"];
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(tabs[nextIndex]);
    document.getElementById(`tab-${tabs[nextIndex]}`)?.focus();
  }

  return (
    <div className="workspace">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><span /><span /><span /></div>
          <div className="brand-copy">
            <strong>FORESIGHT<span>FLOW</span></strong>
            <small>RETAIL INTELLIGENCE</small>
          </div>
        </div>

        <div className="side-caption">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {["Stock", "Price", "Suppliers", "Exports"].map((name, index) => (
            <button
              className={activeTab === name ? "side-link selected" : "side-link"}
              key={name}
              onClick={() => setActiveTab(name)}
            >
              <span className="side-number">0{index + 1}</span>
              <span>{name}</span>
              {activeTab === name && <i className="active-indicator" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-note">
          <div className="live-dot" />
          <div>
            <strong>Sample environment</strong>
            <small>Data provided for review</small>
          </div>
        </div>
        <div className="sidebar-footer">INVENTORY DECISION SYSTEM<br />VERSION 1.0 · DEMO</div>
      </aside>

      <main className="main-area">
        <div className="topline">
          <div className="breadcrumb">Workspace <span>/</span> {activeTab}</div>
          <div className="topline-right">
            <span className="period-chip">10 DAY VIEW</span>
            <span className="sample-chip"><i /> SAMPLE DATA</span>
          </div>
        </div>

        <header className="page-heading">
          <div>
            <p className="overline">RETAIL PERFORMANCE / INVENTORY</p>
            <h1>{activeTab === "Stock" ? "Stock movement overview" : `${activeTab} workspace`}</h1>
            <p className="heading-subtitle">
              {activeTab === "Stock"
                ? "See where inventory is sitting — and where it should move next."
                : "This workspace is being prepared for a future release."}
            </p>
          </div>
          <div className="heading-stamp">
            <span>REPORT</span>
            <strong>WEEKLY<br />SNAPSHOT</strong>
          </div>
        </header>

        <div className="section-tabs" role="tablist" aria-label="Dashboard sections">
          {["Stock", "Price", "Suppliers", "Exports"].map((name, index) => (
            <button
              id={`tab-${name}`}
              key={name}
              role="tab"
              aria-selected={activeTab === name}
              aria-controls="workspace-panel"
              tabIndex={activeTab === name ? 0 : -1}
              className={activeTab === name ? "section-tab active" : "section-tab"}
              onClick={() => setActiveTab(name)}
              onKeyDown={(event) => handleTabKey(event, index)}
            >
              {name}<span>0{index + 1}</span>
            </button>
          ))}
        </div>

        <div id="workspace-panel" role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
          {activeTab !== "Stock" ? (
            <section className="coming-panel">
              <div className="coming-mark">↗</div>
              <p className="overline">ON THE ROADMAP</p>
              <h2>{activeTab} insights are coming soon.</h2>
              <p>The current technical test focuses on the Stock workspace. This section is reserved for a future release.</p>
              <button onClick={() => setActiveTab("Stock")}>Return to Stock overview <span>→</span></button>
            </section>
          ) : (
            <>
              <section className="insight-banner">
                <div className="insight-symbol">↗</div>
                <div className="insight-copy">
                  <p className="overline">TRANSFER OPPORTUNITY</p>
                  <h2>
                    {filteredTransfers.length
                      ? `${transferUnits} units can be rebalanced across ${designCount} designs.`
                      : "No transfer recommendations for this filter."}
                  </h2>
                  <p>
                    {filteredTransfers.length
                      ? `${moveNowCount} recommendations are marked “Move now”. Review the suggested movements below.`
                      : "Change a filter to explore other stock movements."}
                  </p>
                </div>
                <div className="insight-metric">
                  <strong>{filteredTransfers.length}</strong>
                  <span>TRANSFER<br />SUGGESTIONS</span>
                </div>
              </section>

              <section className="kpi-strip" aria-label="Key performance indicators">
                {data.kpis.map((item, index) => (
                  <article className="metric-card" key={item.label}>
                    <div className={`metric-index metric-index-${index + 1}`}>0{index + 1}</div>
                    <div className="metric-content">
                      <p>{item.label}</p>
                      <strong>{getKpiValue(item)}</strong>
                      {item.change !== undefined ? (
                        <small className={item.change < 0 ? "metric-down" : "metric-up"}>
                          {item.change < 0 ? "▼" : "▲"} {Math.abs(item.change)} {item.changeUnit}
                        </small>
                      ) : (
                        <small className="metric-note">{item.note}</small>
                      )}
                    </div>
                  </article>
                ))}
              </section>

              <section className="filter-ribbon" aria-label="Stock filters">
                <div className="filter-intro">
                  <span className="filter-symbol">⌕</span>
                  <div><strong>Refine view</strong><small>Filter recommendations</small></div>
                </div>
                <label>
                  <span>PRODUCT GROUP</span>
                  <select value={selectedGroup} onChange={(event) => { setSelectedGroup(event.target.value); setShowAllRows(false); }}>
                    <option value="All">All groups</option>
                    {data.productGroups.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
                  </select>
                </label>
                <label>
                  <span>STORE</span>
                  <select value={selectedStore} onChange={(event) => { setSelectedStore(event.target.value); setShowAllRows(false); }}>
                    <option value="All">All stores</option>
                    {data.stores.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                </label>
                <label>
                  <span>CONFIDENCE</span>
                  <select value={selectedConfidence} onChange={(event) => { setSelectedConfidence(event.target.value); setShowAllRows(false); }}>
                    <option value="All">All confidence</option>
                    <option value="Move now">Move now</option>
                    <option value="Small trial">Small trial</option>
                    <option value="Watch">Watch</option>
                  </select>
                </label>
                <button className="reset-button" onClick={resetFilters}>Reset <span>↺</span></button>
              </section>

              <section className="analysis-grid">
                <article className="analysis-panel cover-panel">
                  <div className="panel-top">
                    <div>
                      <p className="overline">INVENTORY HEALTH</p>
                      <h2>Weeks of cover</h2>
                      <p className="panel-description">How long current stock can support demand by store.</p>
                    </div>
                    <span className="panel-tag">WOC</span>
                  </div>
                  <div className="cover-legend">
                    {data.stores.map((name) => (
                      <span key={name}><i style={{ background: STORE_COLORS[name] || "#77839a" }} />{name}</span>
                    ))}
                    <span className="healthy-key"><i />Healthy band</span>
                  </div>
                  <div className="cover-plot">
                    {data.productGroups
                      .filter((item) => selectedGroup === "All" || item.name === selectedGroup)
                      .map((item) => {
                        const left = Math.max(0, Math.min(item.shortLimit / 40 * 100, 100));
                        const width = Math.max(0, Math.min((item.longLimit - item.shortLimit) / 40 * 100, 100 - left));
                        return (
                          <div className="cover-row" key={item.name}>
                            <div className="cover-label" title={item.name}>{item.name}</div>
                            <div className="cover-scale">
                              <span className="healthy-zone" style={{ left: `${left}%`, width: `${width}%` }} />
                              {data.stores.map((name) => {
                                const weeks = item.weeksOfCover[name];
                                const visible = selectedStore === "All" || selectedStore === name;
                                const status = weeks < item.shortLimit ? "Below healthy range" : weeks > item.longLimit ? "Above healthy range" : "Healthy";
                                return (
                                  <span
                                    className="cover-point"
                                    key={name}
                                    title={`${item.name} · ${name}: ${weeks} weeks · ${status}`}
                                    style={{
                                      left: `${Math.min(weeks / 40 * 100, 98)}%`,
                                      background: STORE_COLORS[name] || "#77839a",
                                      opacity: visible ? 1 : 0.12,
                                    }}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    <div className="cover-axis"><span>0</span><span>10</span><span>20</span><span>30</span><span>40 weeks</span></div>
                  </div>
                  <p className="chart-caption">Hover over a dot to view its weeks of cover and status. Grey band indicates the healthy range.</p>
                </article>

                <article className="analysis-panel share-panel">
                  <div className="panel-top">
                    <div>
                      <p className="overline">STORE MIX</p>
                      <h2>Stock vs sales share</h2>
                      <p className="panel-description">Inventory allocation compared with sales contribution.</p>
                    </div>
                    <span className="panel-tag">MIX</span>
                  </div>
                  <div className="share-legend">
                    <span><i className="stock-dot" />Stock share</span>
                    <span><i className="sales-dot" />Sales share</span>
                  </div>
                  <div className="share-list">
                    {data.storeShares
                      .filter((item) => selectedStore === "All" || item.store === selectedStore)
                      .map((item) => (
                        <div className="share-item" key={item.store}>
                          <div className="share-store">{item.store}</div>
                          <div className="share-measures">
                            <div className="share-measure">
                              <div className="share-track"><span className="stock-fill" style={{ width: `${item.stockShare * 100}%` }} /></div>
                              <strong>{(item.stockShare * 100).toFixed(0)}%</strong>
                            </div>
                            <div className="share-measure">
                              <div className="share-track"><span className="sales-fill" style={{ width: `${item.salesShare * 100}%` }} /></div>
                              <strong>{(item.salesShare * 100).toFixed(0)}%</strong>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                  <div className="share-footnote">A higher stock share than sales share may indicate over-allocation.</div>
                </article>
              </section>

              <section className="transfer-section">
                <div className="transfer-heading">
                  <div>
                    <p className="overline">RECOMMENDED ACTIONS</p>
                    <h2>Suggested transfers <span>{filteredTransfers.length}</span></h2>
                    <p>Move stock from locations with excess cover to stores with stronger demand.</p>
                  </div>
                  <button className="export-button" onClick={downloadCsv}><span>↓</span> Export CSV</button>
                </div>
                <div className="table-shell">
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>DESIGN</th>
                          <th>PRODUCT GROUP</th>
                          <th>FROM</th>
                          <th>TO</th>
                          <th><button onClick={() => updateSort("units")}>UNITS {sortField === "units" ? (sortDirection === "asc" ? "↑" : "↓") : "↕"}</button></th>
                          <th><button onClick={() => updateSort("costValueInr")}>COST VALUE {sortField === "costValueInr" ? (sortDirection === "asc" ? "↑" : "↓") : "↕"}</button></th>
                          <th>CONFIDENCE</th>
                          <th>REASON</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleRows.map((item) => (
                          <tr key={item.design}>
                            <td><strong className="design-code">{item.design}</strong></td>
                            <td>{item.productGroup}</td>
                            <td><span className="store-cell">{item.from}</span></td>
                            <td><span className="store-cell">{item.to}</span></td>
                            <td className="units-cell">{item.units}</td>
                            <td className="cost-cell">{formatMoney(item.costValueInr)}</td>
                            <td><span className={`confidence-pill ${item.confidence === "Move now" ? "move-now" : item.confidence === "Small trial" ? "small-trial" : "watch"}`}>{item.confidence}</span></td>
                            <td className="reason-cell">{item.why}</td>
                          </tr>
                        ))}
                        {visibleRows.length === 0 && (
                          <tr><td colSpan="8" className="empty-row">No transfer suggestions match these filters. Try resetting one or more filters.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {filteredTransfers.length > 10 && (
                    <button className="show-more-button" onClick={() => setShowAllRows((current) => !current)}>
                      {showAllRows ? "Show fewer transfers" : `Show ${filteredTransfers.length - 10} more transfers`}
                      <span>{showAllRows ? "↑" : "↓"}</span>
                    </button>
                  )}
                </div>
              </section>

              <section className="premium-strip">
                <div className="premium-icon">✦</div>
                <div className="premium-copy">
                  <p className="overline">PREMIUM MODULE</p>
                  <h2>{data.lockedPanel.title}</h2>
                  <p>{isUnlocked ? "Demo access enabled. No real payment has been processed." : "Unlock additional pricing recommendations based on inventory signals."}</p>
                </div>
                {isUnlocked ? (
                  <span className="unlocked-label">DEMO UNLOCKED</span>
                ) : (
                  <button className="unlock-button" onClick={() => setUnlockDialog(true)}>
                    <span>◇</span> Unlock for {formatMoney(data.lockedPanel.priceInr)}
                  </button>
                )}
              </section>
            </>
          )}
        </div>

        <footer className="page-footer">
          <span>FORESIGHTFLOW / STOCK INTELLIGENCE</span>
          <span>Sample dataset · No live inventory connection</span>
        </footer>
      </main>

      {unlockDialog && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setUnlockDialog(false);
        }}>
          <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="unlock-title">
            <div className="dialog-symbol">✦</div>
            <p className="overline">PREMIUM MODULE</p>
            <h2 id="unlock-title">Unlock price-cut suggestions?</h2>
            <p>This is a demonstration only. Confirming will show the demo unlocked state. No real payment will be taken.</p>
            <div className="dialog-actions">
              <button className="cancel-button" onClick={() => setUnlockDialog(false)}>Cancel</button>
              <button className="confirm-button" onClick={() => { setIsUnlocked(true); setUnlockDialog(false); }}>Confirm demo unlock</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
