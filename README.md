# RescueNet AI — Disaster Management System

A basic, zero-dependency **Disaster Management System** built with pure **HTML, CSS, and JavaScript**. Open `index.html` directly in any modern browser—no server, build tool, or API keys required.

## Features

- **Command Dashboard**: Live KPI cards (Active Alerts, Critical Incidents, Available Teams, Evacuees Sheltered, Avg. AI Response Score) and a real-time critical alert ticker.
- **Interactive Tactical Map**: Pure SVG region map displaying color-coded incident pins, shelter markers, and rescue unit positions. Click any marker to inspect details or click on the map while reporting to auto-fill coordinates.
- **Incident Reporting & Workflow**: Add new disaster reports with severity, type, affected people, zone, and description. Filter by type, severity, and status; update status from `Pending` → `Dispatched` → `Resolved`; or delete reports.
- **Built-in AI Triage Engine**: Automatically scores each incident (`0–100`) based on severity, disaster type, population affected, and keywords in the description. Recommends the best rescue team and estimated response priority.
- **RescueNet AI Assistant**: Interactive rule-based chat assistant that reads live dashboard data to answer queries (e.g., highest-priority incident, shelter capacity, available units, earthquake/flood/wildfire safety steps) and supports one-click **Auto-Dispatch**.
- **Rescue Teams & Dispatch Board**: Track team status (`Available`, `En Route`, `On Scene`), assign teams to pending incidents, and mark missions complete to free teams.
- **Shelter & Supply Tracker**: Monitor shelter occupancy bars, adjust evacuee counts with quick `+ / −` buttons, and check supply availability (Water, Food, Medical, Power).
- **Emergency Checklists & Export**: Interactive preparedness checklists per disaster type, CSV/JSON report export, and `localStorage` persistence with a **Reset Demo Data** button.
- **Publish & Ask Help in Social Media**: Dedicated column in the Active Incidents table, Dashboard social hub card, and **Social Help** page featuring the Instagram `@disaster_help` link and QR code (`assets/instagram-qr.jpg`), plus the **Rescue Net** WhatsApp Channel share composer and QR upload slot.

## Project Structure

```text
rescuenet-ai/
├── index.html   # Main application markup and views
├── styles.css   # Responsive dark emergency command-center styling
├── data.js      # Default demo incidents, teams, shelters, and checklists
├── app.js       # State management, map rendering, AI triage, chat, and UI logic
└── README.md    # Project overview and usage instructions
```

## How to Run

1. Open the `rescuenet-ai` folder.
2. Double-click `index.html` to launch it in Chrome, Edge, Firefox, or Safari.
   *(Optional)* You can also serve it with VS Code **Live Server** or `python -m http.server`.

## Customization

- **Demo Data**: Edit `data.js` to change default zones, shelters, teams, or emergency contacts.
- **AI Triage Rules**: Edit `calculateTriage()` and `generateAIReply()` inside `app.js` to adjust scoring weights or connect to a real backend/LLM API later.
- **Theme Colors**: Adjust CSS variables at the top of `styles.css`.
