# PulseMesh — Disaster-Resilient Emergency Communication & Offline Navigation Simulator

> **TakeOff to Tech / IEEE Communications Society Software Challenge — Challenge 04**

PulseMesh is a full-stack, offline-first emergency communication simulator and survivor navigation web app modeled around **Banashankari, Bengaluru South**. When cellular towers fail or power blackouts partition neighborhoods, PulseMesh automatically shifts emergency traffic across **BLE 5.0 phone-to-phone spider-web mesh**, **915 MHz LoRa / pager-band RF**, **Delay-Tolerant Networking (DTN) store-and-forward queues**, and **Autonomous Aerial Drone Relays**—while providing **Google-Maps-style offline turn-by-turn walking directions** and a **multilingual AI rescue assistant (`EN` / `हिं` / `ಕನ್ನಡ`)**.

---

## Architecture Overview

```text
+-------------------------------------------------------------------------+
| React 18 + TypeScript + Vite Frontend (frontend/)                       |
| - Animated Splash + 6-Step Guided Tour + EN / HI / KN Switcher          |
| - Offline Vector Map (BLE 5.0 spider-web, 915 MHz LoRa, Cell, Drone RF) |
| - Deterministic Hub Selection & Turn-by-Turn Offline Directions         |
| - 1-Tap Quick SOS Presets, 915 MHz Pager, Persisted Feed, AI Chatbot    |
+------------------------------------+------------------------------------+
                                     | REST / JSON (/api/*)
+------------------------------------v------------------------------------+
| FastAPI Backend (backend/app/)                                          |
| - Lifespan startup & SQLAlchemy ORM (SQLite mesh_sim.db / PostgreSQL)   |
| - Multi-Bearer Dijkstra Router + Haversine Geodesy & Compass Bearing    |
| - DTN Store-and-Forward Queue Flusher                                   |
| - Multilingual Chatbot (Optional LLM + Deterministic Offline Rulebook)  |
+-------------------------------------------------------------------------+
```

---

## Multi-Bearer Routing Formula & DTN Logic

### 1. Haversine Distance & Compass Bearing
For node coordinates $(\phi_1, \lambda_1)$ and $(\phi_2, \lambda_2)$ with Earth radius $R = 6{,}371{,}000\text{ m}$:

$$
d = 2R \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right)}\right)
$$

Walking ETA assumes a brisk emergency pace of $4.5\text{ km/h}$ ($75\text{ m/min}$), bounded below at $1.0\text{ min}$ for non-zero distances.

### 2. Multi-Bearer Dijkstra Edge Cost
For every active bidirectional wireless link $e$ whose endpoints are not `offline`, `backend/app/routing.py` computes:

$$
C(e) = \left(\frac{d_e}{1000}\right) \cdot w_{\text{bearer}} + \frac{\text{latency}_e}{1000} + (1 - \text{reliability}_e) \cdot 5.0 + 0.15
$$

Where bearer weights reflect real-world trade-offs:
- **Cellular 4G/5G (`cell`)**: $w = 0.80$ (lowest cost when towers are online; deactivated during `Cut Towers` and `Blackout`).
- **BLE 5.0 Phone Mesh (`ble`)**: $w = 1.05$ (short-range urban spider-web cluster, $\sim 1250\text{–}1400\text{ kbps}$).
- **Aerial Drone Relay (`drone_rf`)**: $w = 1.35$ (bridges blackout partitions at $\sim 8500\text{ kbps}$ when `SkyRelay Drone-01` is deployed).
- **915 MHz LoRa RF (`lora`)**: $w = 1.65$ (long-range low-bandwidth $\sim 5.4\text{ kbps}$ RF backbone).

### 3. Delay-Tolerant Networking (DTN) Store-and-Forward
If no active radio/mesh path exists (e.g., during a severe `Blackout`), `POST /api/sos` persists the message in SQLAlchemy with `status = "queued"` (`"Saved in phone"`). As soon as `POST /api/scenarios/drone` or `POST /api/scenarios/reset` restores connectivity, `flush_dtn_queue()` re-runs Dijkstra for every queued message and delivers it automatically.

---

## Backend API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service & database health + active `map_mode` |
| `GET` | `/api/state?language=en` | Full persisted snapshot (`simulation`, `nodes`, `links`, `hubs_summary`, `messages`, `dtn_queue_count`) |
| `POST` | `/api/gps` | Syncs user GPS (`lat`, `lng`, `live`), recomputes link distances & persists |
| `POST` | `/api/scenarios/cut-towers` | Cuts cellular links (`towers_online=false`), traffic shifts to BLE/LoRa mesh |
| `POST` | `/api/scenarios/blackout` | Simulates grid/relay blackout (`blackout_active=true`), partitions hubs so SOS queues in DTN |
| `POST` | `/api/scenarios/drone` | Deploys `SkyRelay Drone-01` (`drone_deployed=true`) and auto-flushes DTN queue |
| `POST` | `/api/scenarios/reset` | Restores Banashankari baseline topology and flushes any queued DTN alerts |
| `POST` | `/api/route` | Runs Dijkstra from `source_id` to `target_id`; rejects same-node or unknown IDs with HTTP `400` |
| `POST` | `/api/sos` | Sends SOS (or stores in DTN queue if partitioned) and persists |
| `POST` | `/api/pager` | Broadcasts 915 MHz LoRa one-way pager alert (`902.0–928.0 MHz`) and persists |
| `POST` | `/api/dtn/flush` | Manually retries queued DTN messages |
| `GET` | `/api/messages` | Returns persisted emergency messages newest-first |
| `POST` | `/api/chat` | Multilingual (`en`, `hi`, `kn`) rescue assistant (LLM if configured, offline rulebook fallback) |

---

## Setup & Deployment

### Prerequisites
- Python 3.10+
- Node.js 18+

### 1. Environment Configuration
```bash
cp .env.example .env
```
By default, `DATABASE_URL` uses local SQLite (`backend/mesh_sim.db`) and `LLM_API_KEY` is blank so the chatbot runs 100% offline. For production PostgreSQL, set `DATABASE_URL=postgresql+psycopg2://...` in `.env`.

### 2. Run Backend (`backend/`)
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. Run Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. In production, build `frontend/dist` (`npm run build`) and serve behind Nginx/Caddy or static hosting with `VITE_API_BASE_URL` pointing to your FastAPI service.

### 4. Run Automated Backend Tests
```bash
cd backend
pytest -v
```

---

## 3–4 Minute Live Demo Script (Judge Walkthrough)
1. **0:00 – 0:45 | Intro, Tour & Offline Map:** Show the expanding-ripple splash screen sliding into the Banashankari map. Toggle `EN` -> `हिं` -> `ಕನ್ನಡ` to demonstrate low-literacy & regional accessibility.
2. **0:45 – 1:30 | Deterministic Hub Navigation:** Click **Fire Station** on the map chip or sidebar—show `selectedHubId` updating deterministically, route drawn via shortest path, Haversine distance, walking ETA, compass bearing, and localized turn-by-turn steps. Click **Sync GPS** to show live geolocation or graceful offline fallback.
3. **1:30 – 2:15 | Cut Towers & Multi-Hop Mesh:** Click **Cut Towers**. Point out cellular links dimming red while routes smoothly switch to **BLE 5.0 spider-web mesh** and **915 MHz LoRa**. Send a **915 MHz Radio Pager** broadcast (`"Pager sent"`).
4. **2:15 – 3:15 | Blackout, DTN Store-and-Forward & Drone Recovery:** Click **Blackout**. Send a **Fire** 1-tap SOS—observe it persisted as **`Saved in phone`** (`queued` in DTN). Refresh the browser page to prove SQLite/SQLAlchemy persistence! Then click **Drone Link**—`SkyRelay Drone-01` activates, bridges the partition, and automatically flushes the queued SOS to **`Delivered`**.
5. **3:15 – 3:45 | Offline Multilingual AI Rescue Assistant:** Open **PulseBot AI Rescue**, switch to Hindi or Kannada, ask *"Where do I go?"* or *"How do I send SOS offline?"*, and click the recommended **Show Directions** action chip.

---

## UN SDG Alignment
- **SDG 9 (Industry, Innovation & Infrastructure):** Resilient multi-bearer emergency mesh architecture (`BLE 5.0 + 915 MHz LoRa + Drone Relay`) when terrestrial telecoms fail.
- **SDG 11 (Sustainable Cities & Communities):** Offline survivor navigation to Banashankari hospitals, police, fire stations, and relief helplines.
- **SDG 10 (Reduced Inequalities):** Icon-first low-literacy controls with instant **English, Hindi, and Kannada** support.

---

## Simulated vs. Live Hardware Note
- **Real / Live in this build:** FastAPI REST API, SQLAlchemy + SQLite/PostgreSQL persistence across refreshes & restarts, Haversine geodesy, multi-bearer Dijkstra routing, DTN store-and-forward queue flushing, browser `navigator.geolocation` GPS sync, and optional live LLM API integration.
- **Simulated in browser/server:** Physical RF transceivers (BLE 5.0 GATT advertisements, 915 MHz LoRa SX1276 packets, cellular tower backhaul outages, and aerial drone telemetry) are simulated as topology/link state transitions in the backend database.

---

## Key Capabilities
- **Top Action Strip:** One-tap **I NEED HELP (SOS)**, **I AM SAFE**, **Speak SOS** (Web Speech API), **Video SOS** (`getUserMedia` camera preview/clip metadata queued for DTN), Role Switcher (`Civilian`, `Rescuer`, `Command`), 6-language toggle (`EN`, `हिं`, `ಕನ್ನಡ`, `தமிழ்`, `മലയാളം`, `తెలుగు`), continuous `watchPosition` GPS tracking, and an automatic splash/ripple intro on every load.
- **General Survival Instructions:** Dedicated **Survival Guide** tab with icon-first cards for Flood & Tsunami, Earthquake & Landslide, Fire & Smoke, First Aid & Triage, and Water/Power/Radio Hygiene in all 6 languages with TTS **Listen** support and preparedness disclaimer.
- **Explainability & Dual-Mode Map:** Live *"What Happened to Your Message?"* card (`ACKNOWLEDGED` / `QUEUED_DTN` / `BROADCAST_RF`), `Priority + Nearest` vs. `Nearest First` sorting, Google Maps (Online) with automatic fallback to the Offline Tactical Vector Map, and a docked **LIFELINE AI Voice Assistant** bottom bar with **Auto-Call Nearest**.

## 5 Built-In JSON Disaster Scenarios

The simulator includes 5 deterministic scenarios in `frontend/src/sim/scenarios.ts` (and mirrored via backend `/api/scenarios/*`):

```json
[
  { "id": "normal", "name": "Normal Baseline", "towersOnline": true, "blackoutActive": false, "droneDeployed": false, "weatherAttenuation": false, "floodActive": false },
  { "id": "urban_flood", "name": "Monsoon Flash Flood", "towersOnline": true, "blackoutActive": false, "droneDeployed": false, "weatherAttenuation": true, "floodActive": true },
  { "id": "cut_towers", "name": "Cellular Towers Cut", "towersOnline": false, "blackoutActive": false, "droneDeployed": false, "weatherAttenuation": false, "floodActive": false },
  { "id": "blackout_isolated", "name": "Grid Blackout (DTN)", "towersOnline": false, "blackoutActive": true, "droneDeployed": false, "weatherAttenuation": true, "floodActive": true },
  { "id": "drone_dtn_recovery", "name": "Drone + DTN Recovery", "towersOnline": false, "blackoutActive": false, "droneDeployed": true, "weatherAttenuation": false, "floodActive": true }
]
```

## Assumptions & Limitations
- **RF Physics Abstraction:** BLE 5.0, 915 MHz LoRa, VHF/UHF, HF, Satellite, and Acoustic/Morse links are modeled via deterministic distance, attenuation, latency, and reliability weights rather than full-wave electromagnetic propagation.
- **Browser APIs:** Live GPS (`navigator.geolocation`), Web Speech TTS/STT, and Google Maps JS SDK degrade gracefully to offline Banashankari coordinates, text input, and the Offline Tactical Canvas when unavailable or offline.

---

## AI-Use Disclosure
AI coding assistance was used to accelerate scaffolding, TypeScript/FastAPI boilerplate, multilingual UI copy (`EN`/`HI`/`KN`), and automated `pytest` test authoring. All routing formulas, DTN persistence state machines, and test suites were verified directly against executed test runs and builds.

---

## Quick Verification Checklist
- [ ] `cd backend && pytest -v` passes all 7 test cases without manual `PYTHONPATH` edits.
- [ ] `cd frontend && npm run build` completes with zero TypeScript or Vite bundling errors.
- [ ] Selecting **Fire Station** routes strictly to **Fire Station** (never falls back to Police Station).
- [ ] `Cut Towers` -> `Blackout` -> Send SOS (`Saved in phone`) -> Refresh browser -> SOS still persisted -> `Drone Link` auto-flushes SOS to `Delivered`.
- [ ] Language switcher (`EN` / `हिं` / `ಕನ್ನಡ`) updates UI, directions, tour, and AI chatbot offline.
