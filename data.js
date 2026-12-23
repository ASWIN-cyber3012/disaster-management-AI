// Default demo data for Raksha Setu Disaster Management System

const DEFAULT_ZONES = [
  { id: 'Z1', name: 'North Harbor', x: 24, y: 22 },
  { id: 'Z2', name: 'Riverbank East', x: 74, y: 28 },
  { id: 'Z3', name: 'Central Metro', x: 48, y: 48 },
  { id: 'Z4', name: 'Pine Ridge Hills', x: 20, y: 74 },
  { id: 'Z5', name: 'South Industrial', x: 76, y: 72 },
  { id: 'Z6', name: 'Westwood Valley', x: 36, y: 60 }
];

const DEFAULT_INCIDENTS = [
  {
    id: 'INC-101',
    title: 'Flash Flood at Riverbank East',
    type: 'Flood',
    severity: 'Critical',
    zone: 'Riverbank East',
    x: 72,
    y: 26,
    affected: 140,
    status: 'Pending',
    description: 'Water levels rose rapidly after levee overflow. Families trapped on rooftops need boat evacuation immediately.',
    reportedAt: '10 mins ago',
    assignedTeamId: null
  },
  {
    id: 'INC-102',
    title: 'Wildfire Near Pine Ridge Homes',
    type: 'Wildfire',
    severity: 'Critical',
    zone: 'Pine Ridge Hills',
    x: 22,
    y: 70,
    affected: 85,
    status: 'Dispatched',
    description: 'Fast-moving brush fire pushed by strong winds toward residential blocks. Heavy smoke reducing visibility.',
    reportedAt: '24 mins ago',
    assignedTeamId: 'TEAM-1'
  },
  {
    id: 'INC-103',
    title: 'Structural Crack After Tremor',
    type: 'Earthquake',
    severity: 'High',
    zone: 'Central Metro',
    x: 50,
    y: 46,
    affected: 62,
    status: 'Pending',
    description: '4-story apartment block reported cracked load-bearing columns following a 5.4 tremor. Gas leak suspected.',
    reportedAt: '38 mins ago',
    assignedTeamId: null
  },
  {
    id: 'INC-104',
    title: 'Coastal Storm Surge Warning',
    type: 'Cyclone',
    severity: 'High',
    zone: 'North Harbor',
    x: 26,
    y: 24,
    affected: 110,
    status: 'Dispatched',
    description: 'High tide combined with gale winds causing pier flooding and fallen power lines across harbor road.',
    reportedAt: '52 mins ago',
    assignedTeamId: 'TEAM-3'
  },
  {
    id: 'INC-105',
    title: 'Slope Mudslide Blocking Highway',
    type: 'Landslide',
    severity: 'Medium',
    zone: 'Westwood Valley',
    x: 37,
    y: 59,
    affected: 28,
    status: 'Pending',
    description: 'Heavy rain triggered a mudslide covering two lanes. Three vehicles stranded; no critical injuries reported yet.',
    reportedAt: '1 hr ago',
    assignedTeamId: null
  },
  {
    id: 'INC-106',
    title: 'Emergency Triage Request at Plant B',
    type: 'Medical',
    severity: 'Medium',
    zone: 'South Industrial',
    x: 78,
    y: 71,
    affected: 14,
    status: 'Resolved',
    description: 'Minor chemical smoke exposure during backup generator failure. Area ventilated and patients stabilized.',
    reportedAt: '2 hrs ago',
    assignedTeamId: null
  }
];

const DEFAULT_TEAMS = [
  {
    id: 'TEAM-1',
    name: 'Alpha Fire & Rescue',
    specialty: 'Wildfire',
    members: 12,
    vehicle: '2 Fire Trucks + Drone',
    status: 'On Scene',
    baseZone: 'Pine Ridge Hills',
    x: 25,
    y: 67,
    assignedIncidentId: 'INC-102'
  },
  {
    id: 'TEAM-2',
    name: 'AquaBoat Unit 4',
    specialty: 'Flood',
    members: 8,
    vehicle: '3 Inflatable Rescue Boats',
    status: 'Available',
    baseZone: 'North Harbor',
    x: 34,
    y: 28,
    assignedIncidentId: null
  },
  {
    id: 'TEAM-3',
    name: 'StormLine Utility & SAR',
    specialty: 'Cyclone',
    members: 10,
    vehicle: '2 Heavy Utility Rigs',
    status: 'En Route',
    baseZone: 'North Harbor',
    x: 31,
    y: 21,
    assignedIncidentId: 'INC-104'
  },
  {
    id: 'TEAM-4',
    name: 'MedRapid Response 2',
    specialty: 'Medical',
    members: 6,
    vehicle: '2 ALS Ambulances',
    status: 'Available',
    baseZone: 'Central Metro',
    x: 45,
    y: 52,
    assignedIncidentId: null
  },
  {
    id: 'TEAM-5',
    name: 'QuakeSearch K9 Unit',
    specialty: 'Earthquake',
    members: 9,
    vehicle: 'SAR Van + Thermal Camera',
    status: 'Available',
    baseZone: 'Central Metro',
    x: 54,
    y: 42,
    assignedIncidentId: null
  },
  {
    id: 'TEAM-6',
    name: 'RidgeClear Heavy Ops',
    specialty: 'Landslide',
    members: 7,
    vehicle: 'Loader + Tow Rig',
    status: 'Available',
    baseZone: 'Westwood Valley',
    x: 41,
    y: 64,
    assignedIncidentId: null
  }
];

const DEFAULT_SHELTERS = [
  {
    id: 'SHL-1',
    name: 'Central Civic Arena',
    zone: 'Central Metro',
    x: 46,
    y: 38,
    capacity: 500,
    occupied: 340,
    supplies: { water: 'High', food: 'High', medical: 'Medium', power: 'Generator Ready' }
  },
  {
    id: 'SHL-2',
    name: 'North High Gymnasium',
    zone: 'North Harbor',
    x: 18,
    y: 32,
    capacity: 250,
    occupied: 215,
    supplies: { water: 'Medium', food: 'Low', medical: 'Medium', power: 'Grid + Backup' }
  },
  {
    id: 'SHL-3',
    name: 'Eastwood Community Hall',
    zone: 'Riverbank East',
    x: 68,
    y: 36,
    capacity: 300,
    occupied: 180,
    supplies: { water: 'High', food: 'Medium', medical: 'High', power: 'Solar + Battery' }
  },
  {
    id: 'SHL-4',
    name: 'South Tech Auditorium',
    zone: 'South Industrial',
    x: 70,
    y: 64,
    capacity: 280,
    occupied: 95,
    supplies: { water: 'High', food: 'High', medical: 'High', power: 'Grid Active' }
  }
];

const EMERGENCY_CHECKLISTS = {
  Flood: [
    'Move immediately to higher ground and avoid low-lying roads.',
    'Do not walk, swim, or drive through moving floodwater.',
    'Turn off electricity and gas valves if instructed by officials.',
    'Pack waterproof bag with ID, medicines, drinking water, and torch.',
    'Monitor Raksha Setu alerts for official evacuation routes.'
  ],
  Earthquake: [
    'Drop, Cover, and Hold On under sturdy furniture away from glass.',
    'Stay indoors until shaking stops; do not use elevators.',
    'Expect aftershocks and check for gas leaks before using flames.',
    'Move to an open area away from damaged buildings and power lines.',
    'Text instead of calling to keep emergency phone lines open.'
  ],
  Wildfire: [
    'Close all windows, doors, and vents to keep out smoke and embers.',
    'Evacuate immediately when notified—do not wait for visible flames.',
    'Wear N95 mask or damp cloth to protect lungs from heavy smoke.',
    'Move flammable items away from porches and outer walls if safe.',
    'Keep vehicle headlights on and follow designated exit corridors.'
  ],
  Cyclone: [
    'Secure loose outdoor objects and reinforce windows with shutters.',
    'Charge phones, power banks, and keep battery-powered radio ready.',
    'Stay inside an interior windowless room during peak wind gusts.',
    'Stay clear of coastal zones during storm surge advisories.',
    'Watch out for downed power lines and flooded streets after the eye passes.'
  ],
  Landslide: [
    'Move away from steep slopes, drainage channels, and cliff edges.',
    'Listen for unusual sounds like cracking trees or shifting boulders.',
    'Avoid crossing mudflow paths or blocked mountain roads.',
    'Check neighboring homes for tilted poles or foundation cracks.',
    'Report newly observed ground fissures immediately via the portal.'
  ],
  Medical: [
    'Ensure the scene is safe before approaching injured individuals.',
    'Call local emergency medical services and report exact zone & count.',
    'Apply direct pressure for severe bleeding using clean cloth.',
    'Keep conscious patients calm, warm, and seated upright if breathing is hard.',
    'Clear access routes so incoming ambulances can reach quickly.'
  ]
};

const EMERGENCY_CONTACTS = [
  { label: 'National Emergency', number: '112', note: 'Police, Fire & Ambulance (All-in-One)' },
  { label: 'NDMA Disaster Helpline', number: '1078', note: 'National Disaster Management Authority' },
  { label: 'State Control Room', number: '1070', note: '24/7 State Emergency Operations' },
  { label: 'District Control Room', number: '1077', note: 'District Relief & Rescue Coordination' },
  { label: 'Fire', number: '101', note: 'Fire Brigade & Rescue Services' },
  { label: 'Ambulance', number: '108', note: 'Emergency Medical & Trauma Response' },
  { label: 'Coast Guard', number: '1554', note: 'Coastal, Flood & Water Rescue' }
];
