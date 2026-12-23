
const STORAGE_KEY = 'raksha_setu_state_v1';
const LEGACY_STORAGE_KEY = 'rescuenet_ai_state_v1';

const INSTAGRAM_HELP_URL = 'https://www.instagram.com/disaster_help?evlk=MWZxczlua2c4NjB4dw==';

const VIEW_TITLES = {
  preparedness: 'Safety Guide & Contacts',
  teams: 'Connect Teams & Dispatch',
  social: 'Publish & Ask Help in Social Media',
  dashboard: 'Command Dashboard',
  incidents: 'Incidents Management',
  shelters: 'Shelters & Supplies',
  assistant: 'Raksha Setu Assistant'
};

let state = loadState();
let selectedMapItem = null;

// ---------------- State Persistence ----------------
function getDefaultState() {
  return {
    incidents: structuredClone(DEFAULT_INCIDENTS),
    teams: structuredClone(DEFAULT_TEAMS),
    shelters: structuredClone(DEFAULT_SHELTERS),
    checklistDone: {},
    nextIncidentNum: 107,
    whatsappChannelUrl: '',
    whatsappQrDataUrl: '',
    chatHistory: [
      {
        role: 'bot',
        text: 'Hello Commander. I am Raksha Setu Assistant.\nI monitor your live incidents, teams, and shelters. Ask me which alert is most urgent, request a shelter summary, ask for disaster safety steps, or tell me to auto-dispatch the best team.'
      }
    ]
  };
}

function loadState() {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    }
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed.incidents || !parsed.teams || !parsed.shelters) return getDefaultState();
    if (Array.isArray(parsed.chatHistory)) {
      parsed.chatHistory = parsed.chatHistory.map(m =>
        m && typeof m.text === 'string'
          ? { ...m, text: m.text.replace(/RescueNet AI/g, 'Raksha Setu') }
          : m
      );
    }
    return parsed;
  } catch {
    return getDefaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function resetDemoData() {
  if (!confirm('Reset all incidents, teams, shelters, and checklists to default demo data?')) return;
  state = getDefaultState();
  selectedMapItem = null;
  saveState();
  renderAll();
  showToast('Demo data restored.');
}

// ---------------- Helpers ----------------
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3200);
}

function getSeverityBadgeClass(severity) {
  return {
    Critical: 'badge-critical',
    High: 'badge-high',
    Medium: 'badge-medium',
    Low: 'badge-low'
  }[severity] || 'badge-neutral';
}

function getStatusBadgeClass(status) {
  return {
    Pending: 'badge-high',
    Dispatched: 'badge-info',
    Resolved: 'badge-low',
    Available: 'badge-low',
    'En Route': 'badge-info',
    'On Scene': 'badge-medium'
  }[status] || 'badge-neutral';
}

function getTeamById(teamId) {
  return state.teams.find(t => t.id === teamId) || null;
}

function getIncidentById(incidentId) {
  return state.incidents.find(i => i.id === incidentId) || null;
}

function distance(a, b) {
  const dx = (a.x ?? 50) - (b.x ?? 50);
  const dy = (a.y ?? 50) - (b.y ?? 50);
  return Math.sqrt(dx * dx + dy * dy);
}

// ---------------- AI Triage Engine ----------------
function calculateTriage(incident) {
  const severityWeights = { Critical: 45, High: 32, Medium: 20, Low: 10 };
  const typeWeights = {
    Flood: 14,
    Wildfire: 14,
    Earthquake: 13,
    Cyclone: 11,
    Landslide: 10,
    Medical: 9
  };

  let score = (severityWeights[incident.severity] || 15) + (typeWeights[incident.type] || 8);

  const affected = Number(incident.affected) || 0;
  score += Math.min(25, Math.round(Math.log10(affected + 1) * 11));

  const text = `${incident.title || ''} ${incident.description || ''}`.toLowerCase();
  const urgentKeywords = [
    'trapped', 'rooftop', 'gas leak', 'collapsed', 'unconscious',
    'bleeding', 'fire', 'rapidly', 'evacuation', 'injured', 'levee', 'smoke'
  ];
  const matchedKeywords = urgentKeywords.filter(k => text.includes(k));
  score += Math.min(16, matchedKeywords.length * 4);

  score = Math.max(5, Math.min(100, score));

  const tier = score >= 80 ? 'critical' : score >= 60 ? 'high' : 'normal';
  const etaMinutes = score >= 80 ? '6–10 min' : score >= 60 ? '12–18 min' : '20–30 min';

  return {
    score,
    tier,
    etaMinutes,
    keywords: matchedKeywords,
    recommendedTeam: findBestAvailableTeam(incident)
  };
}

function findBestAvailableTeam(incident) {
  const available = state.teams.filter(t => t.status === 'Available');
  if (available.length === 0) return null;

  const ranked = available
    .map(team => {
      const specialtyBonus = team.specialty === incident.type ? 50 : 0;
      const distPenalty = distance(team, incident);
      return { team, rank: specialtyBonus - distPenalty };
    })
    .sort((a, b) => b.rank - a.rank);

  return ranked[0].team;
}

// ---------------- Dispatch & Workflow Actions ----------------
function dispatchTeamToIncident(incidentId, teamId = null) {
  const incident = getIncidentById(incidentId);
  if (!incident) return;

  if (incident.status === 'Resolved') {
    showToast('Incident is already resolved.');
    return;
  }

  const team = teamId ? getTeamById(teamId) : findBestAvailableTeam(incident);
  if (!team) {
    showToast('No available rescue teams right now. Mark a mission complete first.');
    return;
  }

  if (team.status !== 'Available' && team.assignedIncidentId !== incident.id) {
    showToast(`${team.name} is currently busy.`);
    return;
  }

  // Free previously assigned team if different
  if (incident.assignedTeamId && incident.assignedTeamId !== team.id) {
    const oldTeam = getTeamById(incident.assignedTeamId);
    if (oldTeam) {
      oldTeam.status = 'Available';
      oldTeam.assignedIncidentId = null;
    }
  }

  incident.status = 'Dispatched';
  incident.assignedTeamId = team.id;

  team.status = 'En Route';
  team.assignedIncidentId = incident.id;

  saveState();
  renderAll();
  showToast(`Dispatched ${team.name} to ${incident.id}.`);
}

function autoDispatchTopIncident() {
  const pending = state.incidents
    .filter(i => i.status === 'Pending')
    .sort((a, b) => calculateTriage(b).score - calculateTriage(a).score);

  if (pending.length === 0) {
    showToast('No pending incidents need dispatch.');
    return null;
  }

  const target = pending[0];
  const bestTeam = findBestAvailableTeam(target);
  if (!bestTeam) {
    showToast('All rescue teams are currently deployed.');
    return null;
  }

  dispatchTeamToIncident(target.id, bestTeam.id);
  return { incident: target, team: bestTeam };
}

function resolveIncident(incidentId) {
  const incident = getIncidentById(incidentId);
  if (!incident) return;

  incident.status = 'Resolved';
  if (incident.assignedTeamId) {
    const team = getTeamById(incident.assignedTeamId);
    if (team) {
      team.status = 'Available';
      team.assignedIncidentId = null;
    }
    incident.assignedTeamId = null;
  }

  saveState();
  renderAll();
  showToast(`Marked ${incident.id} as Resolved.`);
}

function deleteIncident(incidentId) {
  const incident = getIncidentById(incidentId);
  if (!incident) return;
  if (!confirm(`Delete incident ${incident.id} ("${incident.title}")?`)) return;

  if (incident.assignedTeamId) {
    const team = getTeamById(incident.assignedTeamId);
    if (team) {
      team.status = 'Available';
      team.assignedIncidentId = null;
    }
  }

  state.incidents = state.incidents.filter(i => i.id !== incidentId);
  if (selectedMapItem && selectedMapItem.kind === 'incident' && selectedMapItem.id === incidentId) {
    selectedMapItem = null;
  }

  saveState();
  renderAll();
  showToast(`Deleted ${incidentId}.`);
}

function setTeamStatus(teamId, newStatus) {
  const team = getTeamById(teamId);
  if (!team) return;

  if (newStatus === 'Available') {
    if (team.assignedIncidentId) {
      const inc = getIncidentById(team.assignedIncidentId);
      if (inc && inc.status !== 'Resolved') {
        inc.status = 'Resolved';
        inc.assignedTeamId = null;
      }
    }
    team.assignedIncidentId = null;
  }

  team.status = newStatus;
  saveState();
  renderAll();
  showToast(`${team.name} status set to ${newStatus}.`);
}

function updateShelterOccupancy(shelterId, delta) {
  const shelter = state.shelters.find(s => s.id === shelterId);
  if (!shelter) return;
  shelter.occupied = Math.max(0, Math.min(shelter.capacity, shelter.occupied + delta));
  saveState();
  renderAll();
}

// ---------------- Rendering ----------------
function renderAll() {
  renderAlertBanner();
  renderKPIs();
  renderMap();
  renderPriorityQueue();
  renderDashboardTable();
  renderIncidentsView();
  renderTeamsView();
  renderSheltersView();
  renderAssistantView();
  renderSocialView();
  renderPreparednessView();

  const unresolvedCount = state.incidents.filter(i => i.status !== 'Resolved').length;
  document.getElementById('nav-incident-count').textContent = unresolvedCount;
}

function renderAlertBanner() {
  const banner = document.getElementById('alert-banner');
  const textEl = document.getElementById('alert-banner-text');
  const btnEl = document.getElementById('alert-dispatch-btn');

  const pendingCritical = state.incidents
    .filter(i => i.status === 'Pending')
    .sort((a, b) => calculateTriage(b).score - calculateTriage(a).score);

  if (pendingCritical.length > 0) {
    const top = pendingCritical[0];
    const triage = calculateTriage(top);
    banner.classList.remove('calm');
    banner.querySelector('.alert-tag').textContent = top.severity.toUpperCase();
    textEl.textContent = `${top.id}: ${top.title} (${top.zone}) — ${top.affected} affected · AI Score ${triage.score}/100`;
    btnEl.style.display = 'inline-block';
  } else {
    banner.classList.add('calm');
    banner.querySelector('.alert-tag').textContent = 'STABLE';
    textEl.textContent = 'All reported incidents are either dispatched or resolved. Standby monitoring active.';
    btnEl.style.display = 'none';
  }
}

function renderKPIs() {
  const unresolved = state.incidents.filter(i => i.status !== 'Resolved');
  const criticalCount = unresolved.filter(i => i.severity === 'Critical').length;
  const availableTeams = state.teams.filter(t => t.status === 'Available').length;
  const totalOccupied = state.shelters.reduce((sum, s) => sum + s.occupied, 0);
  const totalCapacity = state.shelters.reduce((sum, s) => sum + s.capacity, 0);
  const occupancyPct = totalCapacity ? Math.round((totalOccupied / totalCapacity) * 100) : 0;
  const avgScore = unresolved.length
    ? Math.round(unresolved.reduce((sum, i) => sum + calculateTriage(i).score, 0) / unresolved.length)
    : 0;

  const cards = [
    {
      label: 'Active Alerts',
      value: unresolved.length,
      meta: `${state.incidents.filter(i => i.status === 'Pending').length} awaiting dispatch`,
      color: 'var(--orange)'
    },
    {
      label: 'Critical Incidents',
      value: criticalCount,
      meta: 'Immediate priority response',
      color: 'var(--red)'
    },
    {
      label: 'Teams Available',
      value: `${availableTeams}/${state.teams.length}`,
      meta: `${state.teams.length - availableTeams} currently deployed`,
      color: 'var(--brown)'
    },
    {
      label: 'Sheltered Evacuees',
      value: totalOccupied.toLocaleString(),
      meta: `${occupancyPct}% of ${totalCapacity.toLocaleString()} capacity`,
      color: 'var(--green)'
    },
    {
      label: 'Avg. AI Urgency',
      value: `${avgScore}`,
      meta: 'Triage index out of 100',
      color: 'var(--yellow)'
    }
  ];

  document.getElementById('kpi-grid').innerHTML = cards.map(c => `
    <div class="kpi-card" style="--kpi-color:${c.color}">
      <div class="kpi-label">${escapeHtml(c.label)}</div>
      <div class="kpi-value">${escapeHtml(c.value)}</div>
      <div class="kpi-meta">${escapeHtml(c.meta)}</div>
    </div>
  `).join('');
}

function renderMap() {
  const svg = document.getElementById('tactical-map');
  const gridLines = [];
  for (let i = 10; i < 100; i += 10) {
    gridLines.push(`<line x1="${i}" y1="0" x2="${i}" y2="100" stroke="#E4D4B7" stroke-width="0.35" />`);
    gridLines.push(`<line x1="0" y1="${i}" x2="100" y2="${i}" stroke="#E4D4B7" stroke-width="0.35" />`);
  }

  // Terrain & river (flat civic atlas styling)
  const terrain = `
    <path d="M 65 0 Q 58 24, 68 45 T 62 100" fill="none" stroke="#90CAF9" stroke-width="3.2" />
    <path d="M 0 18 Q 16 14, 30 22 T 58 10" fill="none" stroke="#B3D9F7" stroke-width="2" />
    <circle cx="20" cy="74" r="14" fill="#F0E4C8" stroke="#CBB69A" stroke-width="0.45" />
    <circle cx="48" cy="48" r="12" fill="#F5EBD6" stroke="#CBB69A" stroke-width="0.45" />
  `;

  const zoneLabels = DEFAULT_ZONES.map(z => `
    <text x="${z.x}" y="${z.y + 7}" text-anchor="middle" fill="#3E2723" font-size="2.7" font-weight="700">
      ${escapeHtml(z.name)}
    </text>
  `).join('');

  const shelterMarkers = state.shelters.map(s => `
    <g class="map-marker" data-kind="shelter" data-id="${escapeHtml(s.id)}">
      <rect x="${s.x - 2.2}" y="${s.y - 2.2}" width="4.4" height="4.4" rx="0.6" fill="#2E7D32" stroke="#FFFFFF" stroke-width="0.5" />
      <text x="${s.x}" y="${s.y + 1}" text-anchor="middle" fill="#FFFFFF" font-size="2.6" font-weight="800">S</text>
    </g>
  `).join('');

  const teamMarkers = state.teams.map(t => `
    <g class="map-marker" data-kind="team" data-id="${escapeHtml(t.id)}">
      <polygon points="${t.x},${t.y - 2.7} ${t.x + 2.5},${t.y + 2.1} ${t.x - 2.5},${t.y + 2.1}" fill="#3E2723" stroke="#FFF8E7" stroke-width="0.5" />
    </g>
  `).join('');

  const incidentMarkers = state.incidents
    .filter(i => i.status !== 'Resolved')
    .map(i => {
      const color = i.severity === 'Critical' ? '#C62828' : i.severity === 'High' ? '#EF6C00' : i.severity === 'Medium' ? '#FFC107' : '#2E7D32';
      const ring = i.severity === 'Critical'
        ? `<circle cx="${i.x}" cy="${i.y}" r="4.6" fill="none" stroke="${color}" stroke-width="0.5" />`
        : '';
      return `
        <g class="map-marker" data-kind="incident" data-id="${escapeHtml(i.id)}">
          ${ring}
          <circle cx="${i.x}" cy="${i.y}" r="2.7" fill="${color}" stroke="#3E2723" stroke-width="0.55" />
        </g>
      `;
    }).join('');

  svg.innerHTML = gridLines.join('') + terrain + zoneLabels + shelterMarkers + teamMarkers + incidentMarkers;

  svg.querySelectorAll('.map-marker').forEach(el => {
    el.addEventListener('click', () => {
      selectedMapItem = { kind: el.dataset.kind, id: el.dataset.id };
      renderMapInspector();
    });
  });

  renderMapInspector();
}

function renderMapInspector() {
  const box = document.getElementById('map-inspector');
  if (!selectedMapItem) {
    box.innerHTML = `
      <strong>Select a map marker</strong>
      <p>Click any incident pin (circle), rescue team (triangle), or shelter (green square) to inspect live details.</p>
    `;
    return;
  }

  if (selectedMapItem.kind === 'incident') {
    const inc = getIncidentById(selectedMapItem.id);
    if (!inc) {
      selectedMapItem = null;
      renderMapInspector();
      return;
    }
    const triage = calculateTriage(inc);
    const assigned = getTeamById(inc.assignedTeamId);
    box.innerHTML = `
      <span class="badge ${getSeverityBadgeClass(inc.severity)}">${escapeHtml(inc.severity)} · ${escapeHtml(inc.type)}</span>
      <strong>${escapeHtml(inc.title)}</strong>
      <p>${escapeHtml(inc.zone)} · ${inc.affected} affected</p>
      <p><strong>AI Score:</strong> ${triage.score}/100 (ETA ${triage.etaMinutes})</p>
      <p><strong>Team:</strong> ${assigned ? escapeHtml(assigned.name) : 'Unassigned'}</p>
      ${inc.status === 'Pending'
        ? `<button class="btn-primary btn-sm" onclick="dispatchTeamToIncident('${escapeHtml(inc.id)}')">Dispatch Best Team</button>`
        : inc.status === 'Dispatched'
          ? `<button class="btn-secondary btn-sm" onclick="resolveIncident('${escapeHtml(inc.id)}')">Mark Resolved</button>`
          : ''
      }
    `;
  } else if (selectedMapItem.kind === 'team') {
    const team = getTeamById(selectedMapItem.id);
    if (!team) return;
    box.innerHTML = `
      <span class="badge ${getStatusBadgeClass(team.status)}">${escapeHtml(team.status)}</span>
      <strong>${escapeHtml(team.name)}</strong>
      <p>Specialty: ${escapeHtml(team.specialty)}</p>
      <p>Crew: ${team.members} · ${escapeHtml(team.vehicle)}</p>
      <p>Base: ${escapeHtml(team.baseZone)}</p>
      ${team.assignedIncidentId ? `<p><strong>Assigned:</strong> ${escapeHtml(team.assignedIncidentId)}</p>` : ''}
    `;
  } else if (selectedMapItem.kind === 'shelter') {
    const sh = state.shelters.find(s => s.id === selectedMapItem.id);
    if (!sh) return;
    const pct = Math.round((sh.occupied / sh.capacity) * 100);
    box.innerHTML = `
      <span class="badge badge-low">Shelter</span>
      <strong>${escapeHtml(sh.name)}</strong>
      <p>${escapeHtml(sh.zone)}</p>
      <p>Occupancy: ${sh.occupied} / ${sh.capacity} (${pct}%)</p>
      <p>Water: ${escapeHtml(sh.supplies.water)} · Food: ${escapeHtml(sh.supplies.food)}</p>
    `;
  }
}

function renderPriorityQueue() {
  const container = document.getElementById('priority-list');
  const active = state.incidents
    .filter(i => i.status !== 'Resolved')
    .map(inc => ({ inc, triage: calculateTriage(inc) }))
    .sort((a, b) => b.triage.score - a.triage.score)
    .slice(0, 4);

  if (active.length === 0) {
    container.innerHTML = `<div class="empty-state">All clear — no active incidents in queue.</div>`;
    return;
  }

  container.innerHTML = active.map(({ inc, triage }) => `
    <div class="priority-item">
      <div class="priority-info">
        <strong>${escapeHtml(inc.title)}</strong>
        <span>${escapeHtml(inc.id)} · ${escapeHtml(inc.zone)} · ${escapeHtml(inc.status)}</span>
        <span>${triage.recommendedTeam ? `Best: ${escapeHtml(triage.recommendedTeam.name)}` : 'No team free'} · ETA ${triage.etaMinutes}</span>
      </div>
      <div class="score-pill ${triage.tier}">${triage.score}</div>
    </div>
  `).join('');
}

function renderDashboardTable() {
  const tbody = document.getElementById('dashboard-incidents-tbody');
  const active = state.incidents
    .filter(i => i.status !== 'Resolved')
    .sort((a, b) => calculateTriage(b).score - calculateTriage(a).score)
    .slice(0, 5);

  if (active.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--brown-soft);padding:20px;">No active incidents right now.</td></tr>`;
    return;
  }

  tbody.innerHTML = active.map(inc => {
    const triage = calculateTriage(inc);
    const assigned = getTeamById(inc.assignedTeamId);
    return `
      <tr>
        <td>
          <strong>${escapeHtml(inc.title)}</strong>
          <div class="row-sub">${escapeHtml(inc.id)} · ${escapeHtml(inc.zone)} · ${escapeHtml(inc.reportedAt)}</div>
        </td>
        <td>${escapeHtml(inc.type)}</td>
        <td><span class="badge ${getSeverityBadgeClass(inc.severity)}">${escapeHtml(inc.severity)}</span></td>
        <td><strong>${triage.score}</strong>/100</td>
        <td>${inc.affected}</td>
        <td>
          <span class="badge ${getStatusBadgeClass(inc.status)}">${escapeHtml(inc.status)}</span>
          ${assigned ? `<div class="row-sub">${escapeHtml(assigned.name)}</div>` : ''}
        </td>
        <td>
          <button class="btn-secondary btn-sm" onclick="openSocialModal('${escapeHtml(inc.id)}')">Ask Help</button>
        </td>
        <td>
          ${inc.status === 'Pending'
            ? `<button class="btn-primary btn-sm" onclick="dispatchTeamToIncident('${escapeHtml(inc.id)}')">Dispatch</button>`
            : `<button class="btn-secondary btn-sm" onclick="resolveIncident('${escapeHtml(inc.id)}')">Resolve</button>`
          }
        </td>
      </tr>
    `;
  }).join('');
}

function renderIncidentsView() {
  const container = document.getElementById('incidents-list');
  const query = document.getElementById('filter-search').value.trim().toLowerCase();
  const typeFilter = document.getElementById('filter-type').value;
  const severityFilter = document.getElementById('filter-severity').value;
  const statusFilter = document.getElementById('filter-status').value;

  const filtered = state.incidents
    .filter(inc => {
      const matchesQuery = !query ||
        inc.title.toLowerCase().includes(query) ||
        inc.zone.toLowerCase().includes(query) ||
        inc.id.toLowerCase().includes(query) ||
        inc.description.toLowerCase().includes(query);
      const matchesType = typeFilter === 'All' || inc.type === typeFilter;
      const matchesSev = severityFilter === 'All' || inc.severity === severityFilter;
      const matchesStatus = statusFilter === 'All' || inc.status === statusFilter;
      return matchesQuery && matchesType && matchesSev && matchesStatus;
    })
    .sort((a, b) => calculateTriage(b).score - calculateTriage(a).score);

  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No incidents match your current filters.</div>`;
    return;
  }

  container.innerHTML = filtered.map(inc => {
    const triage = calculateTriage(inc);
    const assigned = getTeamById(inc.assignedTeamId);
    const borderClass = `${inc.severity.toLowerCase()}-border`;
    return `
      <article class="entity-card ${borderClass}">
        <div class="entity-top">
          <div>
            <div class="entity-meta" style="margin-bottom:4px;">
              <span>${escapeHtml(inc.id)}</span>
              <span class="badge ${getSeverityBadgeClass(inc.severity)}">${escapeHtml(inc.severity)}</span>
              <span class="badge ${getStatusBadgeClass(inc.status)}">${escapeHtml(inc.status)}</span>
            </div>
            <h3>${escapeHtml(inc.title)}</h3>
          </div>
          <div class="score-pill ${triage.tier}" title="AI Triage Score">${triage.score}</div>
        </div>
        <div class="entity-meta">
          <span>Type: <strong>${escapeHtml(inc.type)}</strong></span>
          <span>Zone: <strong>${escapeHtml(inc.zone)}</strong></span>
          <span>Affected: <strong>${inc.affected}</strong></span>
        </div>
        <p class="entity-desc">${escapeHtml(inc.description)}</p>
        <div class="entity-meta">
          <span>${assigned ? `Assigned: <strong>${escapeHtml(assigned.name)}</strong>` : `AI Recommends: <strong>${triage.recommendedTeam ? escapeHtml(triage.recommendedTeam.name) : 'Waitlist'}</strong>`}</span>
        </div>
        <div class="entity-actions">
          ${inc.status === 'Pending'
            ? `<button class="btn-primary btn-sm" onclick="dispatchTeamToIncident('${escapeHtml(inc.id)}')">Auto-Dispatch</button>`
            : ''
          }
          ${inc.status !== 'Resolved'
            ? `<button class="btn-secondary btn-sm" onclick="resolveIncident('${escapeHtml(inc.id)}')">Mark Resolved</button>`
            : ''
          }
          <button class="btn-ghost btn-sm" onclick="openSocialModal('${escapeHtml(inc.id)}')">Ask on Social</button>
          <button class="btn-danger btn-sm" style="margin-left:auto;" onclick="deleteIncident('${escapeHtml(inc.id)}')">Delete</button>
        </div>
      </article>
    `;
  }).join('');
}

function renderTeamsView() {
  const container = document.getElementById('teams-grid');
  const pendingIncidents = state.incidents.filter(i => i.status === 'Pending');

  container.innerHTML = state.teams.map(team => {
    const assigned = getIncidentById(team.assignedIncidentId);
    return `
      <article class="entity-card">
        <div class="entity-top">
          <div>
            <h3>${escapeHtml(team.name)}</h3>
            <div class="row-sub">${escapeHtml(team.id)} · Specialty: ${escapeHtml(team.specialty)}</div>
          </div>
          <span class="badge ${getStatusBadgeClass(team.status)}">${escapeHtml(team.status)}</span>
        </div>
        <div class="entity-meta">
          <span>Crew: <strong>${team.members}</strong></span>
          <span>Base: <strong>${escapeHtml(team.baseZone)}</strong></span>
        </div>
        <p class="entity-desc">Equipment: ${escapeHtml(team.vehicle)}</p>
        ${assigned
          ? `<div class="sitrep-box" style="margin-top:0;"><strong>Active Assignment:</strong> ${escapeHtml(assigned.id)} — ${escapeHtml(assigned.title)} (${escapeHtml(assigned.zone)})</div>`
          : `<div class="row-sub">Standing by for emergency dispatch.</div>`
        }
        <div class="entity-actions">
          ${team.status === 'Available' && pendingIncidents.length > 0
            ? `<select class="select" style="flex:1;" id="assign-${escapeHtml(team.id)}">
                ${pendingIncidents.map(i => `<option value="${escapeHtml(i.id)}">${escapeHtml(i.id)}: ${escapeHtml(i.title)}</option>`).join('')}
               </select>
               <button class="btn-primary btn-sm" onclick="dispatchSelected('${escapeHtml(team.id)}')">Assign</button>`
            : team.status === 'En Route'
              ? `<button class="btn-secondary btn-sm" onclick="setTeamStatus('${escapeHtml(team.id)}', 'On Scene')">Mark On Scene</button>
                 <button class="btn-primary btn-sm" onclick="setTeamStatus('${escapeHtml(team.id)}', 'Available')">Complete Mission</button>`
              : team.status === 'On Scene'
                ? `<button class="btn-primary btn-sm" onclick="setTeamStatus('${escapeHtml(team.id)}', 'Available')">Complete & Recall</button>`
                : `<span class="row-sub">No pending incidents to assign.</span>`
          }
        </div>
      </article>
    `;
  }).join('');
}

function dispatchSelected(teamId) {
  const sel = document.getElementById(`assign-${teamId}`);
  if (sel && sel.value) {
    dispatchTeamToIncident(sel.value, teamId);
  }
}

function renderSheltersView() {
  const container = document.getElementById('shelters-grid');
  container.innerHTML = state.shelters.map(s => {
    const pct = Math.round((s.occupied / s.capacity) * 100);
    const barClass = pct >= 90 ? 'full' : pct >= 70 ? 'warn' : 'ok';
    const remaining = s.capacity - s.occupied;
    return `
      <article class="entity-card">
        <div class="entity-top">
          <div>
            <h3>${escapeHtml(s.name)}</h3>
            <div class="row-sub">${escapeHtml(s.id)} · ${escapeHtml(s.zone)}</div>
          </div>
          <span class="badge ${pct >= 90 ? 'badge-critical' : pct >= 70 ? 'badge-high' : 'badge-low'}">${pct}% Full</span>
        </div>
        <div class="progress-wrap">
          <div class="progress-meta">
            <span>${s.occupied} / ${s.capacity} occupied</span>
            <span>${remaining} beds open</span>
          </div>
          <div class="progress-bar">
            <div class="progress-fill ${barClass}" style="width:${pct}%"></div>
          </div>
        </div>
        <div class="supply-grid">
          <div class="supply-item"><span>Water</span><strong>${escapeHtml(s.supplies.water)}</strong></div>
          <div class="supply-item"><span>Food</span><strong>${escapeHtml(s.supplies.food)}</strong></div>
          <div class="supply-item"><span>Medical</span><strong>${escapeHtml(s.supplies.medical)}</strong></div>
          <div class="supply-item"><span>Power</span><strong>${escapeHtml(s.supplies.power)}</strong></div>
        </div>
        <div class="entity-actions">
          <button class="btn-secondary btn-sm" onclick="updateShelterOccupancy('${escapeHtml(s.id)}', -10)">-10 Check-out</button>
          <button class="btn-primary btn-sm" onclick="updateShelterOccupancy('${escapeHtml(s.id)}', 10)">+10 Check-in</button>
        </div>
      </article>
    `;
  }).join('');
}

// ---------------- AI Assistant ----------------
function renderAssistantView() {
  const chatEl = document.getElementById('chat-messages');
  chatEl.innerHTML = state.chatHistory.map(m => `
    <div class="msg ${m.role === 'user' ? 'user' : 'bot'}">${escapeHtml(m.text)}</div>
  `).join('');
  chatEl.scrollTop = chatEl.scrollHeight;

  const pending = state.incidents.filter(i => i.status === 'Pending');
  const dispatched = state.incidents.filter(i => i.status === 'Dispatched');
  const availTeams = state.teams.filter(t => t.status === 'Available');
  const openBeds = state.shelters.reduce((sum, s) => sum + (s.capacity - s.occupied), 0);

  document.getElementById('ai-sitrep').textContent =
    `Pending Alerts: ${pending.length}\n` +
    `Active Dispatches: ${dispatched.length}\n` +
    `Teams on Standby: ${availTeams.length} of ${state.teams.length}\n` +
    `Open Shelter Beds: ${openBeds}\n` +
    `Recommended Action: ${pending.length > 0 ? 'Dispatch standby team to highest-scoring pending incident.' : 'Maintain monitoring and restock low-supply shelters.'}`;
}

function generateAIReply(prompt) {
  const q = prompt.toLowerCase();

  // Auto-dispatch intent
  if (q.includes('auto-dispatch') || q.includes('auto dispatch') || (q.includes('dispatch') && q.includes('top'))) {
    const result = autoDispatchTopIncident();
    if (result) {
      return `Done. I dispatched ${result.team.name} (${result.team.specialty}) to ${result.incident.id}: "${result.incident.title}" in ${result.incident.zone}.`;
    }
    return 'Unable to auto-dispatch right now. Either there are no pending incidents or all rescue teams are currently deployed.';
  }

  // Highest priority
  if (q.includes('priority') || q.includes('urgent') || q.includes('top') || q.includes('worst')) {
    const active = state.incidents
      .filter(i => i.status !== 'Resolved')
      .map(i => ({ inc: i, triage: calculateTriage(i) }))
      .sort((a, b) => b.triage.score - a.triage.score);
    if (!active.length) return 'All incidents are currently resolved. No urgent threats detected.';
    const top = active[0];
    return `Highest priority incident:\n• ${top.inc.id}: ${top.inc.title}\n• Zone: ${top.inc.zone} | Severity: ${top.inc.severity}\n• AI Triage Score: ${top.triage.score}/100 (ETA ${top.triage.etaMinutes})\n• Status: ${top.inc.status}\n• Recommended Team: ${top.triage.recommendedTeam ? top.triage.recommendedTeam.name : 'All teams busy right now'}`;
  }

  // Shelter status
  if (q.includes('shelter') || q.includes('bed') || q.includes('capacity') || q.includes('evac')) {
    const lines = state.shelters.map(s => {
      const free = s.capacity - s.occupied;
      const pct = Math.round((s.occupied / s.capacity) * 100);
      return `• ${s.name}: ${s.occupied}/${s.capacity} (${pct}% full, ${free} open) — Food: ${s.supplies.food}`;
    });
    const lowFood = state.shelters.filter(s => s.supplies.food === 'Low');
    const note = lowFood.length ? `\n\nAlert: Low food supplies reported at ${lowFood.map(s => s.name).join(', ')}.` : '';
    return `Current Shelter Status:\n${lines.join('\n')}${note}`;
  }

  // Available teams
  if (q.includes('team') || q.includes('unit') || q.includes('available')) {
    const avail = state.teams.filter(t => t.status === 'Available');
    if (!avail.length) return 'All rescue teams are currently deployed. Complete an active mission to free a unit.';
    return `Available Rescue Teams (${avail.length}):\n` +
      avail.map(t => `• ${t.name} — ${t.specialty} (${t.members} crew, ${t.vehicle})`).join('\n');
  }

  // Safety playbooks by disaster type
  for (const type of Object.keys(EMERGENCY_CHECKLISTS)) {
    if (q.includes(type.toLowerCase())) {
      return `${type} Emergency Action Plan:\n` +
        EMERGENCY_CHECKLISTS[type].map((step, idx) => `${idx + 1}. ${step}`).join('\n');
    }
  }

  // Summary fallback
  const pending = state.incidents.filter(i => i.status === 'Pending').length;
  const critical = state.incidents.filter(i => i.status !== 'Resolved' && i.severity === 'Critical').length;
  const availTeams = state.teams.filter(t => t.status === 'Available').length;
  return `Live Raksha Setu Summary:\n• Pending incidents: ${pending} (${critical} critical active)\n• Available rescue teams: ${availTeams}/${state.teams.length}\n\nTry asking: "Highest priority?", "Auto-dispatch top alert", "Shelter status", "Available teams", or "Earthquake playbook".`;
}

// ---------------- Social Media Publish & Ask Help ----------------
function buildSocialPostText(incident = null) {
  const waLine = state.whatsappChannelUrl
    ? `WhatsApp Channel (Rescue Net): ${state.whatsappChannelUrl}`
    : 'WhatsApp Channel: Rescue Net';

  if (!incident) {
    const topPending = state.incidents
      .filter(i => i.status !== 'Resolved')
      .sort((a, b) => calculateTriage(b).score - calculateTriage(a).score)[0];
    if (topPending) incident = topPending;
  }

  if (!incident) {
    return (
      `URGENT — RAKSHA SETU DISASTER HELP APPEAL\n` +
      `Follow live disaster updates and volunteer requests:\n` +
      `Instagram: ${INSTAGRAM_HELP_URL}\n` +
      `${waLine}\n` +
      `#RakshaSetu #DisasterHelp #EmergencyRelief`
    );
  }

  return (
    `URGENT HELP NEEDED — ${incident.severity.toUpperCase()} ${incident.type.toUpperCase()}\n` +
    `Incident: ${incident.title} (${incident.id})\n` +
    `Zone: ${incident.zone}\n` +
    `People Affected: ${incident.affected}\n` +
    `Details: ${incident.description}\n\n` +
    `Please share & tag @disaster_help on Instagram:\n${INSTAGRAM_HELP_URL}\n` +
    `${waLine}\n` +
    `#RakshaSetu #DisasterHelp #${incident.type.replace(/\s+/g, '')}`
  );
}

function getWaQrPlaceholderMarkup() {
  return `
    <div class="qr-placeholder">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1"/>
        <rect x="14" y="3" width="7" height="7" rx="1"/>
        <rect x="3" y="14" width="7" height="7" rx="1"/>
        <path d="M14 14h3v3h-3z"/>
        <path d="M20 14v.01"/>
        <path d="M14 20h.01"/>
        <path d="M17 20h4v-3"/>
      </svg>
      <strong>Rescue Net QR</strong>
      <span>Upload your WhatsApp Channel QR image to display it here.</span>
    </div>
  `;
}

function renderSocialView() {
  const waQr = state.whatsappQrDataUrl || '';
  const dashQrEl = document.getElementById('dash-wa-qr-container');
  const pageQrEl = document.getElementById('page-wa-qr-container');
  const modalQrEl = document.getElementById('modal-wa-qr-box');
  const removeBtn = document.getElementById('remove-wa-qr-btn');

  if (waQr) {
    const imgMarkup = `<img src="${escapeHtml(waQr)}" alt="WhatsApp Channel Rescue Net QR code" />`;
    dashQrEl.classList.add('has-qr');
    pageQrEl.classList.add('has-qr');
    dashQrEl.innerHTML = imgMarkup;
    pageQrEl.innerHTML = imgMarkup;
    modalQrEl.innerHTML = `${imgMarkup}<span>WhatsApp: Rescue Net</span>`;
    removeBtn.style.display = 'inline-block';
  } else {
    dashQrEl.classList.remove('has-qr');
    pageQrEl.classList.remove('has-qr');
    dashQrEl.innerHTML = getWaQrPlaceholderMarkup();
    pageQrEl.innerHTML = getWaQrPlaceholderMarkup();
    modalQrEl.innerHTML = `<div class="mini-wa-placeholder">Upload Rescue Net WA QR in Social Help</div><span>WhatsApp: Rescue Net</span>`;
    removeBtn.style.display = 'none';
  }

  const waUrl = (state.whatsappChannelUrl || '').trim();
  const waUrlInput = document.getElementById('wa-channel-url-input');
  if (document.activeElement !== waUrlInput) {
    waUrlInput.value = waUrl;
  }

  const fallbackShare = `https://wa.me/?text=${encodeURIComponent(buildSocialPostText())}`;
  const targetWaHref = waUrl || fallbackShare;
  document.getElementById('dash-wa-channel-link').href = targetWaHref;
  document.getElementById('page-wa-channel-link').href = targetWaHref;

  // Populate incident selector
  const sel = document.getElementById('social-incident-select');
  const prevVal = sel.value;
  sel.innerHTML = `<option value="">— Custom / Top Urgent Incident —</option>` +
    state.incidents.map(i => `<option value="${escapeHtml(i.id)}">${escapeHtml(i.id)}: ${escapeHtml(i.title)} (${escapeHtml(i.severity)})</option>`).join('');
  if (prevVal && state.incidents.some(i => i.id === prevVal)) {
    sel.value = prevVal;
  }

  const postTextarea = document.getElementById('social-post-text');
  if (!postTextarea.value.trim()) {
    postTextarea.value = buildSocialPostText(sel.value ? getIncidentById(sel.value) : null);
  }
}

function copyText(text, successMsg = 'Copied to clipboard.') {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text)
      .then(() => showToast(successMsg))
      .catch(() => fallbackCopy(text, successMsg));
  } else {
    fallbackCopy(text, successMsg);
  }
}

function fallbackCopy(text, successMsg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast(successMsg);
  } catch {
    showToast('Copy failed — please select and copy manually.');
  }
  ta.remove();
}

function shareOnWhatsApp(message) {
  const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

function openSocialModal(incidentId = null) {
  const inc = incidentId ? getIncidentById(incidentId) : null;
  document.getElementById('modal-social-text').value = buildSocialPostText(inc);
  document.getElementById('social-modal').classList.add('open');
  document.getElementById('social-modal').setAttribute('aria-hidden', 'false');
}

function closeSocialModal() {
  document.getElementById('social-modal').classList.remove('open');
  document.getElementById('social-modal').setAttribute('aria-hidden', 'true');
}

function triggerWaQrUpload() {
  document.getElementById('wa-qr-file-input').click();
}

function handleWaQrUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('Please select a PNG, JPG, or WebP image file.');
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    showToast('Image too large. Please choose a QR image under 2 MB.');
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    state.whatsappQrDataUrl = reader.result;
    try {
      saveState();
    } catch {
      showToast('Browser storage full — try a smaller QR image.');
      return;
    }
    renderSocialView();
    showToast('Rescue Net WhatsApp QR saved.');
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}

function saveWaChannelUrl() {
  const raw = document.getElementById('wa-channel-url-input').value.trim();
  if (raw && !/^https?:\/\//i.test(raw)) {
    showToast('Please enter a valid URL starting with https://');
    return;
  }
  state.whatsappChannelUrl = raw;
  saveState();
  renderSocialView();
  showToast(raw ? 'Rescue Net WhatsApp Channel link saved.' : 'Cleared WhatsApp Channel link.');
}

// ---------------- Safety Guide / Preparedness ----------------
function renderPreparednessView() {
  const type = document.getElementById('checklist-select').value;
  const items = EMERGENCY_CHECKLISTS[type] || [];
  const saved = state.checklistDone[type] || {};
  const doneCount = items.filter((_, i) => Boolean(saved[i])).length;
  const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;

  document.getElementById('checklist-progress-label').textContent = `${doneCount} of ${items.length} completed`;
  document.getElementById('checklist-progress-pct').textContent = `${pct}%`;
  const fill = document.getElementById('checklist-progress-fill');
  fill.style.width = `${pct}%`;
  fill.className = `progress-fill ${pct === 100 ? 'ok' : pct >= 50 ? '' : 'warn'}`;

  document.getElementById('checklist-items').innerHTML = items.map((text, idx) => {
    const checked = Boolean(saved[idx]);
    return `
      <label class="check-row ${checked ? 'done' : ''}">
        <input type="checkbox" ${checked ? 'checked' : ''} data-type="${escapeHtml(type)}" data-idx="${idx}" />
        <span>${escapeHtml(text)}</span>
      </label>
    `;
  }).join('');

  document.querySelectorAll('#checklist-items input[type="checkbox"]').forEach(cb => {
    cb.addEventListener('change', () => {
      const t = cb.dataset.type;
      const i = cb.dataset.idx;
      if (!state.checklistDone[t]) state.checklistDone[t] = {};
      state.checklistDone[t][i] = cb.checked;
      saveState();
      renderPreparednessView();
    });
  });

  document.getElementById('contacts-list').innerHTML = EMERGENCY_CONTACTS.map(c => {
    const telHref = `tel:${String(c.number).replace(/[^\d+]/g, '')}`;
    return `
    <div class="contact-row">
      <div>
        <strong>${escapeHtml(c.label)}</strong>
        <span>${escapeHtml(c.note)}</span>
      </div>
      <a class="contact-num-link" href="${escapeHtml(telHref)}" aria-label="Call ${escapeHtml(c.label)} at ${escapeHtml(c.number)}">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/></svg>
        <span>${escapeHtml(c.number)}</span>
      </a>
    </div>
  `;
  }).join('');
}

// ---------------- Report Incident Modal ----------------
function populateZoneSelect() {
  document.getElementById('inc-zone').innerHTML = DEFAULT_ZONES
    .map(z => `<option value="${escapeHtml(z.name)}">${escapeHtml(z.name)}</option>`)
    .join('');
}

function updateLiveTriagePreview() {
  const draft = {
    title: document.getElementById('inc-title').value,
    type: document.getElementById('inc-type').value,
    severity: document.getElementById('inc-severity').value,
    zone: document.getElementById('inc-zone').value,
    affected: document.getElementById('inc-affected').value,
    description: document.getElementById('inc-desc').value
  };
  const zoneObj = DEFAULT_ZONES.find(z => z.name === draft.zone);
  draft.x = zoneObj ? zoneObj.x : 50;
  draft.y = zoneObj ? zoneObj.y : 50;

  const triage = calculateTriage(draft);
  const scoreEl = document.getElementById('ai-preview-score');
  scoreEl.textContent = triage.score;
  scoreEl.className = `score-pill ${triage.tier}`;

  document.getElementById('ai-preview-rec').textContent =
    triage.recommendedTeam
      ? `Recommended: ${triage.recommendedTeam.name} (ETA ${triage.etaMinutes})`
      : `All teams busy · Priority ETA target ${triage.etaMinutes}`;
}

function openReportModal() {
  document.getElementById('report-modal').classList.add('open');
  document.getElementById('report-modal').setAttribute('aria-hidden', 'false');
  updateLiveTriagePreview();
}

function closeReportModal() {
  document.getElementById('report-modal').classList.remove('open');
  document.getElementById('report-modal').setAttribute('aria-hidden', 'true');
}

function handleReportSubmit(e) {
  e.preventDefault();
  const zoneName = document.getElementById('inc-zone').value;
  const zoneObj = DEFAULT_ZONES.find(z => z.name === zoneName) || { x: 50, y: 50 };
  const jitterX = Math.max(8, Math.min(92, zoneObj.x + (Math.random() * 10 - 5)));
  const jitterY = Math.max(8, Math.min(92, zoneObj.y + (Math.random() * 10 - 5)));

  const newInc = {
    id: `INC-${state.nextIncidentNum++}`,
    title: document.getElementById('inc-title').value.trim(),
    type: document.getElementById('inc-type').value,
    severity: document.getElementById('inc-severity').value,
    zone: zoneName,
    x: Number(jitterX.toFixed(1)),
    y: Number(jitterY.toFixed(1)),
    affected: Math.max(1, Number(document.getElementById('inc-affected').value) || 1),
    status: 'Pending',
    description: document.getElementById('inc-desc').value.trim(),
    reportedAt: 'Just now',
    assignedTeamId: null
  };

  state.incidents.unshift(newInc);
  saveState();
  e.target.reset();
  closeReportModal();
  renderAll();
  showToast(`Logged ${newInc.id} — AI Triage Score ${calculateTriage(newInc).score}/100`);
}

// ---------------- CSV Export ----------------
function exportIncidentsCSV() {
  const headers = ['ID', 'Title', 'Type', 'Severity', 'Zone', 'Affected', 'Status', 'AI Score', 'Assigned Team', 'Description'];
  const csvEscape = val => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const rows = state.incidents.map(i => {
    const score = calculateTriage(i).score;
    const team = getTeamById(i.assignedTeamId);
    return [i.id, i.title, i.type, i.severity, i.zone, i.affected, i.status, score, team ? team.name : 'Unassigned', i.description]
      .map(csvEscape)
      .join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `raksha-setu-incidents-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast('Exported incidents CSV.');
}

// ---------------- Navigation & Clock ----------------
function switchView(viewName) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-item').forEach(btn => {
    const isActive = btn.dataset.view === viewName;
    btn.classList.toggle('active', isActive);
    if (isActive) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });

  document.getElementById('page-title').textContent = VIEW_TITLES[viewName] || 'Raksha Setu';
  const topNav = document.getElementById('top-nav');
  if (topNav) topNav.classList.remove('open');
  const mobileBtn = document.getElementById('mobile-menu-btn');
  if (mobileBtn) mobileBtn.setAttribute('aria-expanded', 'false');
}

function attachImageFallbacks() {
  document.querySelectorAll('img[data-ig-qr="true"]').forEach(img => {
    img.addEventListener('error', () => {
      if (img.dataset.fallbackApplied) return;
      img.dataset.fallbackApplied = 'true';
      const wrapper = img.parentElement;
      if (!wrapper) return;
      const fallback = document.createElement('div');
      fallback.className = 'qr-fallback';
      fallback.innerHTML = `<strong>@disaster_help</strong><span>Instagram QR image (assets/instagram-qr.jpg) could not load.</span><a href="${escapeHtml(INSTAGRAM_HELP_URL)}" target="_blank" rel="noopener noreferrer">Open Instagram Page</a>`;
      img.replaceWith(fallback);
    });
  });

  const bannerImg = document.getElementById('safety-banner-img');
  if (bannerImg) {
    bannerImg.addEventListener('error', () => {
      bannerImg.style.display = 'none';
    });
  }
}

function updateClock() {
  const now = new Date();
  document.getElementById('live-clock').textContent =
    `Live Emergency Operations Center · ${now.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
}

// ---------------- Event Wiring ----------------
function init() {
  populateZoneSelect();
  attachImageFallbacks();
  renderAll();
  updateClock();
  setInterval(updateClock, 1000);

  // Navigation buttons
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.querySelectorAll('[data-goto]').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.goto));
  });

  // Mobile navigation toggle
  document.getElementById('mobile-menu-btn').addEventListener('click', () => {
    const topNav = document.getElementById('top-nav');
    const isOpen = topNav.classList.toggle('open');
    document.getElementById('mobile-menu-btn').setAttribute('aria-expanded', String(isOpen));
  });

  // Header & Banner actions
  document.getElementById('open-report-btn').addEventListener('click', openReportModal);
  document.getElementById('close-report-modal').addEventListener('click', closeReportModal);
  document.getElementById('cancel-report-btn').addEventListener('click', closeReportModal);
  document.getElementById('report-modal').addEventListener('click', e => {
    if (e.target.id === 'report-modal') closeReportModal();
  });
  document.getElementById('report-form').addEventListener('submit', handleReportSubmit);

  ['inc-title', 'inc-type', 'inc-severity', 'inc-zone', 'inc-affected', 'inc-desc'].forEach(id => {
    document.getElementById(id).addEventListener('input', updateLiveTriagePreview);
    document.getElementById(id).addEventListener('change', updateLiveTriagePreview);
  });

  document.getElementById('alert-dispatch-btn').addEventListener('click', autoDispatchTopIncident);
  document.getElementById('export-csv-btn').addEventListener('click', exportIncidentsCSV);
  document.getElementById('reset-data-btn').addEventListener('click', resetDemoData);

  // Incident filters
  ['filter-search', 'filter-type', 'filter-severity', 'filter-status'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderIncidentsView);
    document.getElementById(id).addEventListener('change', renderIncidentsView);
  });
  document.getElementById('clear-filters-btn').addEventListener('click', () => {
    document.getElementById('filter-search').value = '';
    document.getElementById('filter-type').value = 'All';
    document.getElementById('filter-severity').value = 'All';
    document.getElementById('filter-status').value = 'All';
    renderIncidentsView();
  });

  // AI chat
  document.getElementById('chat-form').addEventListener('submit', e => {
    e.preventDefault();
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    if (!text) return;
    state.chatHistory.push({ role: 'user', text });
    const reply = generateAIReply(text);
    state.chatHistory.push({ role: 'bot', text: reply });
    input.value = '';
    saveState();
    renderAssistantView();
  });

  document.querySelectorAll('#quick-prompts .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const prompt = chip.dataset.prompt;
      state.chatHistory.push({ role: 'user', text: prompt });
      const reply = generateAIReply(prompt);
      state.chatHistory.push({ role: 'bot', text: reply });
      saveState();
      renderAssistantView();
    });
  });

  // Social media publish & ask help
  document.getElementById('dash-copy-ig-btn').addEventListener('click', () => copyText(INSTAGRAM_HELP_URL, 'Instagram link copied!'));
  document.getElementById('social-copy-ig-btn').addEventListener('click', () => copyText(INSTAGRAM_HELP_URL, 'Instagram link copied!'));
  document.getElementById('dash-upload-wa-qr-btn').addEventListener('click', triggerWaQrUpload);
  document.getElementById('page-upload-wa-qr-btn').addEventListener('click', triggerWaQrUpload);
  document.getElementById('wa-qr-file-input').addEventListener('change', handleWaQrUpload);
  document.getElementById('remove-wa-qr-btn').addEventListener('click', () => {
    state.whatsappQrDataUrl = '';
    saveState();
    renderSocialView();
    showToast('Removed WhatsApp QR image.');
  });
  document.getElementById('save-wa-url-btn').addEventListener('click', saveWaChannelUrl);

  document.getElementById('social-incident-select').addEventListener('change', e => {
    const inc = e.target.value ? getIncidentById(e.target.value) : null;
    document.getElementById('social-post-text').value = buildSocialPostText(inc);
  });
  document.getElementById('social-copy-post-btn').addEventListener('click', () => {
    copyText(document.getElementById('social-post-text').value, 'Help message copied!');
  });
  document.getElementById('social-share-wa-btn').addEventListener('click', () => {
    shareOnWhatsApp(document.getElementById('social-post-text').value);
  });

  // Social modal
  document.getElementById('close-social-modal').addEventListener('click', closeSocialModal);
  document.getElementById('social-modal').addEventListener('click', e => {
    if (e.target.id === 'social-modal') closeSocialModal();
  });
  document.getElementById('modal-copy-social-btn').addEventListener('click', () => {
    copyText(document.getElementById('modal-social-text').value, 'Help message copied!');
  });
  document.getElementById('modal-share-wa-btn').addEventListener('click', () => {
    shareOnWhatsApp(document.getElementById('modal-social-text').value);
  });

  // Checklist selector
  document.getElementById('checklist-select').addEventListener('change', renderPreparednessView);
}

document.addEventListener('DOMContentLoaded', init);
