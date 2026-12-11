# ProBid Landscape — Commercial Quoting, Pricing Guide & Logistics

End-to-end commercial landscaping quoting web application built for bid consistency across estimators, 100% expense capture (burdened labor, fuel, drive time, haul trips, equipment, disposal, overhead), live rock & mulch yard discovery, and a strict **1-Page Boss Review** executive report.

## Key Features
- **Company Pricing Guide (`/settings`)**: Standardized crew wages & payroll burden %, truck/trailer MPG & haul capacities, fuel price, overhead/contingency, margin floor & target guardrails, and a commercial production rate library.
- **Commercial Bid Builder (`/bids/[id]`)**: Supports recurring commercial maintenance contracts (equal monthly billing) and enhancements/installs, with built-in Mulch (CY), River Rock (Tons), and Soil calculators plus Self-Haul vs. Supplier Delivery comparison.
- **Live Rock & Mulch Yard Finder (`/suppliers` & inside every Bid)**: Geocodes any US job site address, finds nearby rock/mulch/nursery/dump yards on an interactive map, calculates road driving distances & minutes (OSRM + OpenStreetMap, with optional Google Places API upgrade), displays clickable phone numbers & store hours, and calculates required truck loads.
- **1-Page Boss Executive Report (`/bids/[id]/boss-report`)**: Print-ready US Letter 1-page summary with Hero KPI strip, full cost/fuel/labor breakdown, selected yard details, guardrail alerts, and one-click Approve / Request Revision workflow.
- **Client-Facing Proposal (`/bids/[id]/proposal`)**: Clean commercial proposal PDF hiding all internal costs and margins.

## Local Development
```bash
npm install
npm test
npm run dev
```

## Optional Google Maps Upgrade
Copy `.env.example` to `.env.local` and set `GOOGLE_MAPS_API_KEY` (with Places API New & Geocoding enabled) for live Google ratings and real-time Open/Closed status. Without it, the app works out-of-the-box using live OpenStreetMap + OSRM road routing.
