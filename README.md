# ForesightFlow — Unique Stock Workspace

A React + Vite stock dashboard for the supplied frontend technical test.

## Run
```bash
npm install
npm run dev
```
Open the localhost URL printed by Vite.

## What is included
- Distinct left-side navigation and editorial-style inventory workspace.
- Stock, Price, Suppliers and Exports tabs. As the test brief allows, Price, Suppliers and Exports show a Coming Soon screen.
- Original JSON data loaded from `public/stock_dashboard.json`.
- Three filters: Product Group, Store and Confidence.
- Filter state reflected in the URL and restored on browser back/forward.
- KPI cards, dynamic transfer summary, Weeks of Cover chart, and Stock Share vs Sales Share chart.
- Suggested transfers table with default 10 rows, Show More, sorting and Excel-friendly CSV export.
- Premium price-cut suggestion panel at ₹799 with a demo confirmation. It does not process payment.
- Loading, data error and empty-filter states.
- Responsive layout and keyboard-operable tabs.

## Code layout
- `src/main.jsx`: React entry point.
- `src/App.jsx`: application logic and UI.
- `src/style.css`: layout and responsive styling.
- `public/stock_dashboard.json`: JSON served by Vite.
- `src/stock_dashboard.json`: unchanged copy retained with the source.

## Explainable React concepts
`useState` stores filters and UI state. `useEffect` loads JSON and syncs filters with the URL. `useMemo` calculates the filtered and sorted transfer rows. `map()` displays data. `filter()` applies the selected filters.

## Notes
No backend or real payment system is used. The charts are built with CSS and native HTML to keep dependencies small.
"# Harshal-Bonde-Front-End-Project" 
