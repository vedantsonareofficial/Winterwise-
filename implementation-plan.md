# WinterWise — Implementation Plan (AWS Winter Hacks)

This document tracks the step-by-step plan to turn the finalized Google Stitch design (`Project Winterwise Design.pdf`) into a working, transparent winter weather application backed by Open-Meteo and AWS Lambda + API Gateway.

---

## Project Priorities

1. **Preserve the Stitch design exactly**: dark winter theme, typography, layout, hourly chart, wind compass dial, precaution banners, interactive checklist, and 3-tab bottom navigation (`Today`, `Forecast`, `Prepare`).
2. **Small, testable stages**: complete and verify one stage at a time before moving on.
3. **Real Open-Meteo weather data**: no invented weather values; clearly distinguish sample data from live API data.
4. **Transparent environmental recommendation engine**: deterministic, inspectable rules with clear human-readable reasoning.
5. **Genuine AWS Lambda + API Gateway backend**: real serverless API integration with CORS and environment-based frontend configuration.

---

## How to Run Locally

Because PowerShell on this machine blocks `npm.ps1`, use `npm.cmd` in PowerShell (or run commands from Command Prompt `cmd`):

```powershell
cd "d:\Project winterwise\winterwise-app"
npm.cmd run dev
```

* App URL: `http://localhost:3000`
* Type-check & production build: `npm.cmd run build`
* Linter: `npm.cmd run lint`

---

## Stages

### Stage 1 — Stitch Design Tokens & App Shell (`Complete`)
* **Goal**: Establish the dark Stitch color palette, Inter typography, responsive mobile-first frame (`430px` max width), persistent top bar (`WinterWise` + location pill), 3-tab bottom navigation (`Today`, `Forecast`, `Prepare`), routing, and ESLint configuration.
* **Key Files**:
  * `winterwise-app/index.html`, `winterwise-app/public/snowflake.svg`
  * `winterwise-app/src/index.css`, `winterwise-app/src/App.css`, `winterwise-app/src/App.tsx`
  * `winterwise-app/src/components/AppShell.tsx`, `winterwise-app/src/components/AppShell.css`, `winterwise-app/src/components/Icons.tsx`
  * `winterwise-app/.eslintrc.cjs`
* **Verification**:
  * `npm.cmd run build` passed.
  * `npm.cmd run lint` passed (0 warnings).

---

### Stage 2 — Today, Forecast, and Prepare Stitch Screens (`Complete`)
* **Goal**: Implement all 3 screens from `Project Winterwise Design.pdf` using the exact baseline sample dataset before connecting live APIs.
* **Key Files**:
  * `winterwise-app/src/data/sampleWeather.ts` (baseline Stitch view-model)
  * `winterwise-app/src/components/WindCompass.tsx`, `winterwise-app/src/components/WindCompass.css` (SVG directional wind dial)
  * `winterwise-app/src/components/HourlyTemperatureChart.tsx`, `winterwise-app/src/components/HourlyTemperatureChart.css` (Recharts dual-line `Feels like` vs. `Air temperature` chart with warmest-hour highlight band)
  * `winterwise-app/src/pages/TodayPage.tsx`, `winterwise-app/src/pages/TodayPage.css`
  * `winterwise-app/src/pages/ForecastPage.tsx`, `winterwise-app/src/pages/ForecastPage.css`
  * `winterwise-app/src/pages/PreparePage.tsx`, `winterwise-app/src/pages/PreparePage.css` (interactive checklist persisted in `localStorage`)
* **Verification**:
  * `npm.cmd run build` passed.
  * `npm.cmd run lint` passed (0 warnings).
  * Verified live in browser via Vite dev server (`http://localhost:3000/`).

---

### Stage 3 — Real Open-Meteo Weather & Geocoding Integration (`Complete`)
* **Goal**: Replace the sample dataset with live weather and location search powered by Open-Meteo (free, no API key required).
* **Planned Work**:
  * Extend `winterwise-app/src/types/weather.ts` and `winterwise-app/src/services/weatherService.ts` to fetch:
    * **Current**: `temperature_2m`, `apparent_temperature`, `weather_code`, `wind_speed_10m`, `wind_direction_10m`, `relative_humidity_2m`
    * **Hourly**: `temperature_2m`, `apparent_temperature`, `snowfall`, `visibility`
    * **Daily**: `sunset`
  * Add a shared weather state/context so **Today**, **Forecast**, and **Prepare** stay synchronized for the selected city.
  * Make the header location pill (`Minneapolis`) interactive: city search modal via Open-Meteo Geocoding (`https://geocoding-api.open-meteo.com/v1/search`) plus optional browser geolocation.
  * Update the footer attribution accurately (`Live Open-Meteo data · All times local`, or an explicit fallback/error banner if offline).
* **Verification**:
  * Search multiple cities (e.g., Minneapolis, Ottawa, Reykjavik) and confirm temperature, wind compass angle, hourly chart, warmest-hour callout, snowfall, visibility, humidity, and sunset update from real API data.
  * Run `npm.cmd run build` and `npm.cmd run lint`.

---

### Stage 4 — Transparent Environmental Recommendation Engine (`Complete`)
* **Goal**: Replace static precaution and checklist text with a deterministic, explainable rule engine driven by live weather metrics.
* **Planned Work**:
  * Upgrade `winterwise-app/src/services/recommendationService.ts` with clear, documented rules evaluating:
    * **Ice & slip risk**: sub-zero temperatures combined with humidity, recent/active snow, or melting/refreeze thresholds.
    * **Wind chill & extreme cold**: `apparent_temperature` and `wind_speed_10m` thresholds.
    * **Low visibility / snow**: `visibility` (km) and `snowfall` (cm) thresholds.
    * **Daylight / sunset proximity**: time remaining until `sunset` for reflective gear reminders.
  * Drive the **Priority Precaution** card (on `Today` and `Prepare`), dynamic **Outdoor checklist** items, and **Rest of today** guidance.
  * Expose transparent rule reasoning (e.g., exact threshold + observed metric that triggered each item) cleanly within the Stitch UI.
* **Verification**:
  * Unit/scenario-test extreme cold, icy humidity, snowy low-visibility, and mild conditions to confirm deterministic output and accurate explanations.
  * Run `npm.cmd run build` and `npm.cmd run lint`.

---

### Stage 5 — Genuine AWS Lambda & API Gateway Integration (`Complete — Ready for AWS Deploy`)
* **Goal**: Move weather aggregation and recommendation evaluation behind a real serverless AWS backend for AWS Winter Hacks.
* **Planned Work**:
  * Create an `aws/` backend directory containing:
    * Node.js/TypeScript AWS Lambda handler (`GET /weather?lat=...&lon=...&name=...`) that fetches Open-Meteo data, runs the transparent recommendation engine server-side, and returns a unified JSON payload with CORS headers.
    * AWS SAM template (`template.yaml`) defining the Lambda function and Amazon API Gateway HTTP/REST endpoint.
    * Step-by-step beginner deployment guide (AWS CLI / SAM CLI + AWS Console).
  * Update the frontend (`VITE_API_BASE_URL` in `.env.example` / service layer) to call the deployed API Gateway endpoint when configured, while keeping graceful error handling.
* **Verification**:
  * Test the Lambda handler locally.
  * Deploy to AWS Lambda + API Gateway, call the live endpoint, and verify the frontend renders real data served from AWS without CORS or runtime errors.
  * Run `npm.cmd run build` and `npm.cmd run lint`.
