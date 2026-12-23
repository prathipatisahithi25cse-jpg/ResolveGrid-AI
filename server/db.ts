import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import type {
  ComplaintAdminRecord,
  ComplaintPublicRecord,
  ComplaintStatus,
  Department,
  DepartmentCode,
  IssueDNA,
  PriorityLevel,
  StatusHistoryEntry,
} from '../src/types.js';

const IS_VERCEL = Boolean(process.env.VERCEL);
const DEFAULT_DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'resolvegrid-data')
  : path.resolve(process.cwd(), 'data');

const DEFAULT_DB_PATH = path.join(DEFAULT_DATA_DIR, 'resolvegrid.sqlite');
const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.cwd(), process.env.DATABASE_PATH)
  : DEFAULT_DB_PATH;

const UPLOADS_DIR = path.join(DEFAULT_DATA_DIR, 'uploads');

let dbInstance: DatabaseSync | null = null;

export function getUploadsDir(): string {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  return UPLOADS_DIR;
}

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  getUploadsDir();

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  initSchema(db);
  seedDepartments(db);
  seedDemoComplaints(db);

  dbInstance = db;
  return db;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      description TEXT NOT NULL,
      categories_json TEXT NOT NULL,
      sla_hours INTEGER NOT NULL DEFAULT 48,
      contact_desk TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS citizens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      admin_user_id INTEGER,
      admin_email TEXT NOT NULL,
      admin_name TEXT NOT NULL,
      admin_role TEXT NOT NULL,
      auth_source TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_id TEXT NOT NULL UNIQUE,
      citizen_id INTEGER NOT NULL,
      department_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL,
      state TEXT NOT NULL,
      district TEXT NOT NULL,
      city_or_village TEXT NOT NULL,
      locality TEXT NOT NULL,
      image_url TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (citizen_id) REFERENCES citizens(id) ON DELETE RESTRICT,
      FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS issue_dna (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id INTEGER NOT NULL UNIQUE,
      dna_code TEXT NOT NULL UNIQUE,
      issue_identity TEXT NOT NULL,
      problem_indicators_json TEXT NOT NULL,
      category TEXT NOT NULL,
      location_summary TEXT NOT NULL,
      urgency_level TEXT NOT NULL,
      response_window TEXT NOT NULL,
      affected_infrastructure TEXT NOT NULL,
      affected_public_service TEXT NOT NULL,
      responsible_department TEXT NOT NULL,
      department_code TEXT NOT NULL,
      routing_rationale TEXT NOT NULL,
      suggested_action TEXT NOT NULL,
      keywords_json TEXT NOT NULL,
      summary TEXT NOT NULL,
      generated_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS complaint_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id INTEGER NOT NULL,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      note TEXT NOT NULL,
      updated_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_complaints_tracking_id ON complaints(tracking_id);
    CREATE INDEX IF NOT EXISTS idx_complaints_department_id ON complaints(department_id);
    CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
    CREATE INDEX IF NOT EXISTS idx_complaints_priority ON complaints(priority);
    CREATE INDEX IF NOT EXISTS idx_history_complaint_id ON complaint_status_history(complaint_id);
  `);
}

interface SeedDepartment {
  code: DepartmentCode;
  name: string;
  shortName: string;
  description: string;
  categories: string[];
  slaHours: number;
  contactDesk: string;
}

const DEPARTMENTS: SeedDepartment[] = [
  {
    code: 'ROADS',
    name: 'Roads and Buildings Department',
    shortName: 'Roads & Buildings',
    description:
      'Maintains public carriageways, arterial roads, potholes, sidewalks, bridges, crosswalk markings, and civic buildings.',
    categories: ['Road Damage', 'Footpath & Sidewalk', 'Bridge & Culvert', 'Traffic Surface'],
    slaHours: 48,
    contactDesk: 'roads-dispatch@resolvegrid.gov',
  },
  {
    code: 'SANITATION',
    name: 'Municipal Sanitation Department',
    shortName: 'Sanitation',
    description:
      'Oversees residential garbage collection, waste bin clearance, street sweeping, solid waste transfer, and public cleanliness.',
    categories: ['Garbage Accumulation', 'Missed Waste Collection', 'Illegal Dumping', 'Public Hygiene'],
    slaHours: 24,
    contactDesk: 'sanitation-desk@resolvegrid.gov',
  },
  {
    code: 'WATER',
    name: 'Water Supply Department',
    shortName: 'Water Supply',
    description:
      'Manages municipal drinking water pipelines, supply pressure, contamination reports, public taps, and reservoir distribution.',
    categories: ['Water Supply Interruption', 'Pipeline Leakage', 'Water Quality', 'Low Pressure'],
    slaHours: 12,
    contactDesk: 'water-control@resolvegrid.gov',
  },
  {
    code: 'ELECTRICAL',
    name: 'Electrical Department',
    shortName: 'Electrical',
    description:
      'Responsible for public streetlights, feeder pillars, underground street lighting cables, junction boxes, and dusk-to-dawn timers.',
    categories: ['Streetlight Failure', 'Open Junction Box', 'Power Corridor Outage', 'Pole Damage'],
    slaHours: 24,
    contactDesk: 'electrical-grid@resolvegrid.gov',
  },
  {
    code: 'DRAINAGE',
    name: 'Municipal Drainage Department',
    shortName: 'Drainage',
    description:
      'Handles stormwater drains, manhole covers, desilting, rainwater waterlogging, sewer line blockages, and flood mitigation.',
    categories: ['Drainage Blockage', 'Waterlogging', 'Damaged Manhole', 'Sewer Overflow'],
    slaHours: 24,
    contactDesk: 'drainage-ops@resolvegrid.gov',
  },
  {
    code: 'PUBLIC_ADMIN',
    name: 'General Public Services Department',
    shortName: 'Public Services',
    description:
      'Coordinates cross-departmental civic grievances, parks, public signage, community facilities, and uncategorized service requests.',
    categories: ['Public Park & Space', 'Civic Signage', 'General Service', 'Multi-Department'],
    slaHours: 72,
    contactDesk: 'civic-coordination@resolvegrid.gov',
  },
];

function seedDepartments(db: DatabaseSync): void {
  const stmt = db.prepare(`
    INSERT INTO departments (code, name, short_name, description, categories_json, sla_hours, contact_desk)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET
      name = excluded.name,
      short_name = excluded.short_name,
      description = excluded.description,
      categories_json = excluded.categories_json,
      sla_hours = excluded.sla_hours,
      contact_desk = excluded.contact_desk
  `);

  for (const dept of DEPARTMENTS) {
    stmt.run(
      dept.code,
      dept.name,
      dept.shortName,
      dept.description,
      JSON.stringify(dept.categories),
      dept.slaHours,
      dept.contactDesk,
    );
  }
}

function seedDemoComplaints(db: DatabaseSync): void {
  const existing = db.prepare('SELECT COUNT(*) as count FROM complaints').get() as { count: number };
  if (existing.count > 0) {
    return;
  }

  const getDeptId = (code: DepartmentCode): number => {
    const row = db.prepare('SELECT id FROM departments WHERE code = ?').get(code) as { id: number } | undefined;
    if (!row) {
      throw new Error(`Department not found for seed: ${code}`);
    }
    return row.id;
  };

  const insertCitizen = db.prepare(`
    INSERT INTO citizens (full_name, email, phone, created_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET full_name = excluded.full_name
    RETURNING id
  `);

  const insertComplaint = db.prepare(`
    INSERT INTO complaints (
      tracking_id, citizen_id, department_id, title, description,
      category, priority, status, state, district, city_or_village, locality,
      image_url, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    RETURNING id
  `);

  const insertDna = db.prepare(`
    INSERT INTO issue_dna (
      complaint_id, dna_code, issue_identity, problem_indicators_json, category,
      location_summary, urgency_level, response_window, affected_infrastructure,
      affected_public_service, responsible_department, department_code,
      routing_rationale, suggested_action, keywords_json, summary, generated_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'demonstration-seed', ?)
  `);

  const insertHistory = db.prepare(`
    INSERT INTO complaint_status_history (
      complaint_id, previous_status, new_status, note, updated_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);

  const now = Date.now();
  const daysAgo = (d: number, h = 0) => new Date(now - (d * 24 + h) * 3600 * 1000).toISOString();

  const demoItems: Array<{
    trackingId: string;
    citizen: { name: string; email: string; phone: string };
    departmentCode: DepartmentCode;
    title: string;
    description: string;
    category: string;
    priority: PriorityLevel;
    status: ComplaintStatus;
    state: string;
    district: string;
    cityOrVillage: string;
    locality: string;
    imageUrl: string;
    createdAt: string;
    dna: {
      dnaCode: string;
      issueIdentity: string;
      problemIndicators: string[];
      responseWindow: string;
      affectedInfrastructure: string;
      affectedPublicService: string;
      routingRationale: string;
      suggestedAction: string;
      keywords: string[];
      summary: string;
    };
    history: Array<{ from: ComplaintStatus | null; to: ComplaintStatus; note: string; by: string; at: string }>;
  }> = [
    {
      trackingId: 'RG-2026-1001',
      citizen: { name: 'Rohan Deshmukh', email: 'rohan.demo@example.org', phone: '+91-98000-10011' },
      departmentCode: 'ROADS',
      title: 'Large pothole near MG Road arterial crosswalk',
      description:
        'A wide asphalt pothole roughly four feet across has formed directly ahead of the pedestrian crosswalk on MG Road near Metro Pillar 18. Two-wheelers and buses are swerving abruptly during peak hours, creating a serious collision risk.',
      category: 'Road Damage',
      priority: 'High',
      status: 'In Progress',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      cityOrVillage: 'Bengaluru',
      locality: 'MG Road, Metro Pillar 18',
      imageUrl: '/src/assets/images/sample_pothole_road_1797963935940.jpg',
      createdAt: daysAgo(5, 4),
      dna: {
        dnaCode: 'DNA-RD-DEMO1A',
        issueIdentity: 'Arterial Pavement Failure at Pedestrian Crossing',
        problemIndicators: [
          'Deep asphalt cavity exceeding standard wheel tolerance',
          'Immediate proximity to high-footfall crosswalk',
          'Active traffic swerving and commuter safety hazard',
          'Water retention accelerating base-layer erosion',
        ],
        responseWindow: 'Within 24 hours',
        affectedInfrastructure: 'Arterial carriageway asphalt & crosswalk approach',
        affectedPublicService: 'Public Road Transit & Pedestrian Safety',
        routingRationale:
          'Assigned to Roads and Buildings Department because the grievance involves structural pavement failure (pothole) on a public arterial road corridor.',
        suggestedAction:
          'Place reflective barricades around the crater immediately and dispatch a hot-mix asphalt patching crew during the off-peak window.',
        keywords: ['pothole', 'MG Road', 'crosswalk', 'asphalt', 'traffic hazard'],
        summary:
          'Major structural pothole adjacent to the MG Road crosswalk forcing abrupt lane changes and exposing commuters and pedestrians to collision risk.',
      },
      history: [
        { from: null, to: 'Submitted', note: 'Demonstration complaint registered in the civic queue.', by: 'ResolveGrid Portal', at: daysAgo(5, 4) },
        { from: 'Submitted', to: 'Analyzed & Routed', note: 'Routed to Roads and Buildings Department (Demo Seed).', by: 'Smart Routing Engine', at: daysAgo(5, 3) },
        { from: 'Analyzed & Routed', to: 'In Progress', note: 'Zone-3 asphalt maintenance crew assigned with temporary cones placed.', by: 'District Engineer', at: daysAgo(2, 6) },
      ],
    },
    {
      trackingId: 'RG-2026-1002',
      citizen: { name: 'Ananya Nair', email: 'ananya.demo@example.org', phone: '+91-98000-10022' },
      departmentCode: 'SANITATION',
      title: 'Garbage not collected in Green Park Block C residential lane',
      description:
        'Three municipal waste bins outside Block C apartments have not been cleared for four consecutive days. Overflowing refuse bags and cardboard are spilling onto the pavement and attracting stray animals and odor complaints.',
      category: 'Garbage Accumulation',
      priority: 'Medium',
      status: 'Analyzed & Routed',
      state: 'Maharashtra',
      district: 'Pune',
      cityOrVillage: 'Pune',
      locality: 'Green Park, Block C',
      imageUrl: '/src/assets/images/sample_garbage_area_1797963937730.jpg',
      createdAt: daysAgo(3, 2),
      dna: {
        dnaCode: 'DNA-SN-DEMO2B',
        issueIdentity: 'Uncollected Residential Solid Waste Overflow',
        problemIndicators: [
          'Four-day interruption in scheduled compactor pickup',
          'Overflowing community waste containers on sidewalk',
          'Sidewalk encroachment and sanitation nuisance',
          'Organic waste decomposition risk in residential zone',
        ],
        responseWindow: 'Within 24 hours',
        affectedInfrastructure: 'Community solid waste bins & residential footpath',
        affectedPublicService: 'Municipal Solid Waste Collection',
        routingRationale:
          'Assigned to Municipal Sanitation Department because uncollected household refuse and overflowing roadside waste bins fall under solid waste management.',
        suggestedAction:
          'Dispatch an emergency tipper truck for immediate bin clearance, sanitize the concrete apron, and audit the Block C route schedule.',
        keywords: ['garbage', 'waste bins', 'overflow', 'collection missed', 'Green Park'],
        summary:
          'Multi-day lapse in residential garbage pickup at Green Park Block C has caused overflowing bins and waste spilling across the pedestrian lane.',
      },
      history: [
        { from: null, to: 'Submitted', note: 'Demonstration complaint registered in the civic queue.', by: 'ResolveGrid Portal', at: daysAgo(3, 2) },
        { from: 'Submitted', to: 'Analyzed & Routed', note: 'Routed to Municipal Sanitation Department (Demo Seed).', by: 'Smart Routing Engine', at: daysAgo(3, 1) },
      ],
    },
    {
      trackingId: 'RG-2026-1003',
      citizen: { name: 'Karthik Reddy', email: 'karthik.demo@example.org', phone: '+91-98000-10033' },
      departmentCode: 'WATER',
      title: 'Drinking water supply interruption in Indira Nagar Ward 14',
      description:
        'Approximately 120 households along 4th Main, Indira Nagar Ward 14 have had no municipal drinking water since yesterday morning following valve work at the main junction. Families and senior residents are relying on private tankers.',
      category: 'Water Supply Interruption',
      priority: 'Critical',
      status: 'In Progress',
      state: 'Telangana',
      district: 'Hyderabad',
      cityOrVillage: 'Hyderabad',
      locality: 'Indira Nagar, Ward 14, 4th Main',
      imageUrl: '/src/assets/images/sample_water_supply_1797963937387.jpg',
      createdAt: daysAgo(1, 14),
      dna: {
        dnaCode: 'DNA-WT-DEMO3C',
        issueIdentity: 'Localized Municipal Potable Water Outage',
        problemIndicators: [
          'Complete loss of drinking water across ~120 homes',
          'Outage duration exceeds 24-hour essential service threshold',
          'Follows recent distribution valve maintenance work',
          'High impact on vulnerable households without storage',
        ],
        responseWindow: 'Within 6 hours',
        affectedInfrastructure: 'Primary distribution valve chamber & Ward 14 feeder line',
        affectedPublicService: 'Municipal Drinking Water Supply',
        routingRationale:
          'Assigned to Water Supply Department because potable water pipeline interruptions and distribution valve isolation faults are managed by water utilities.',
        suggestedAction:
          'Inspect main isolation valve positioning immediately, perform line pressure testing, and deploy interim potable water tankers to 4th Main.',
        keywords: ['drinking water', 'supply outage', 'valve chamber', 'Ward 14', 'tanker'],
        summary:
          'Critical potable water outage affecting roughly 120 households in Ward 14 following distribution valve servicing; urgent valve inspection and relief tankers required.',
      },
      history: [
        { from: null, to: 'Submitted', note: 'Demonstration complaint registered in the civic queue.', by: 'ResolveGrid Portal', at: daysAgo(1, 14) },
        { from: 'Submitted', to: 'Analyzed & Routed', note: 'Flagged Critical and routed to Water Supply Department (Demo Seed).', by: 'Smart Routing Engine', at: daysAgo(1, 13) },
        { from: 'Analyzed & Routed', to: 'In Progress', note: 'Field hydraulic crew opened valve pit for pressure diagnostics.', by: 'Water Control Officer', at: daysAgo(0, 18) },
      ],
    },
    {
      trackingId: 'RG-2026-1004',
      citizen: { name: 'Meera Iyer', email: 'meera.demo@example.org', phone: '+91-98000-10044' },
      departmentCode: 'ELECTRICAL',
      title: 'Two consecutive non-functional streetlights on Rose Avenue',
      description:
        'Poles #42 and #43 along Rose Avenue opposite the community clinic remain completely dark after sunset for the past week. The unlit curve makes evening walking unsafe for commuters and elderly visitors.',
      category: 'Streetlight Failure',
      priority: 'High',
      status: 'Submitted',
      state: 'Tamil Nadu',
      district: 'Chennai',
      cityOrVillage: 'Chennai',
      locality: 'Rose Avenue, Near Community Clinic',
      imageUrl: '/src/assets/images/sample_streetlight_outage_1797963938511.jpg',
      createdAt: daysAgo(1, 2),
      dna: {
        dnaCode: 'DNA-EL-DEMO4D',
        issueIdentity: 'Public Corridor Streetlight Luminaire Outage',
        problemIndicators: [
          'Two adjacent LED streetlamps dark over 7 nights',
          'Located on curved road adjacent to healthcare facility',
          'Reduced pedestrian and vehicular visibility after dusk',
          'Possible local driver fault or feeder fuse trip',
        ],
        responseWindow: 'Within 24 hours',
        affectedInfrastructure: 'Streetlight poles #42–43 & dusk-to-dawn feeder circuit',
        affectedPublicService: 'Public Street Lighting & Nighttime Safety',
        routingRationale:
          'Assigned to Electrical Department because non-functional public streetlight luminaires and pole power circuits are overseen by civic electrical teams.',
        suggestedAction:
          'Send a bucket-truck technician to test the feeder breaker, photocell relay, and LED drivers on poles #42 and #43.',
        keywords: ['streetlights', 'Rose Avenue', 'poles 42-43', 'unlit road', 'safety'],
        summary:
          'Consecutive streetlight outages on Rose Avenue outside the community clinic have left a critical pedestrian corridor dark during evening hours.',
      },
      history: [
        { from: null, to: 'Submitted', note: 'Demonstration complaint registered awaiting electrical crew dispatch.', by: 'ResolveGrid Portal', at: daysAgo(1, 2) },
      ],
    },
    {
      trackingId: 'RG-2026-1005',
      citizen: { name: 'Siddharth Kulkarni', email: 'siddharth.demo@example.org', phone: '+91-98000-10055' },
      departmentCode: 'DRAINAGE',
      title: 'Blocked roadside stormwater drainage grate causing pooling',
      description:
        'The storm drain grate beside the elementary school fence on Park Street is clogged with dense wet leaves and silt. Even light rain causes water to pool over the curb and flood the sidewalk where children walk.',
      category: 'Drainage Blockage',
      priority: 'High',
      status: 'Resolved',
      state: 'Gujarat',
      district: 'Ahmedabad',
      cityOrVillage: 'Ahmedabad',
      locality: 'Park Street, Near Primary School',
      imageUrl: '/src/assets/images/sample_drainage_blockage_1797963936842.jpg',
      createdAt: daysAgo(7, 5),
      dna: {
        dnaCode: 'DNA-DR-DEMO5E',
        issueIdentity: 'Stormwater Inlet Silt & Debris Obstruction',
        problemIndicators: [
          'Surface inlet grate choked by organic debris and silt',
          'Standing water pooling onto school-zone sidewalk',
          'Slip hazard and vector-breeding standing water risk',
          'Impaired stormwater runoff ahead of rainfall',
        ],
        responseWindow: 'Within 24 hours',
        affectedInfrastructure: 'Roadside stormwater inlet grate & curb channel',
        affectedPublicService: 'Municipal Stormwater Drainage',
        routingRationale:
          'Assigned to Municipal Drainage Department because clogged stormwater grates and curb rainwater pooling require desilting and inlet clearance.',
        suggestedAction:
          'Manually clear trapped leaf debris, flush the subsurface catch basin with a jetting unit, and schedule pre-rain inspections.',
        keywords: ['drainage', 'stormwater grate', 'blocked', 'rainwater pooling', 'Park Street'],
        summary:
          'Clogged stormwater drain grate on Park Street next to a primary school caused curb-level rainwater pooling; cleared and flushed by drainage crew.',
      },
      history: [
        { from: null, to: 'Submitted', note: 'Demonstration complaint registered in the civic queue.', by: 'ResolveGrid Portal', at: daysAgo(7, 5) },
        { from: 'Submitted', to: 'Analyzed & Routed', note: 'Routed to Municipal Drainage Department (Demo Seed).', by: 'Smart Routing Engine', at: daysAgo(7, 4) },
        { from: 'Analyzed & Routed', to: 'In Progress', note: 'Desilting unit dispatched to Park Street school zone.', by: 'Drainage Supervisor', at: daysAgo(6, 2) },
        { from: 'In Progress', to: 'Resolved', note: 'Grate cleared, catch basin jet-flushed, and water flow verified.', by: 'Drainage Supervisor', at: daysAgo(4, 1) },
      ],
    },
  ];

  db.exec('BEGIN TRANSACTION;');
  try {
    for (const item of demoItems) {
      const citizenRow = insertCitizen.get(
        item.citizen.name,
        item.citizen.email,
        item.citizen.phone,
        item.createdAt,
      ) as { id: number };

      const deptId = getDeptId(item.departmentCode);
      const deptInfo = DEPARTMENTS.find((d) => d.code === item.departmentCode)!;
      const lastUpdate = item.history[item.history.length - 1]?.at ?? item.createdAt;

      const complaintRow = insertComplaint.get(
        item.trackingId,
        citizenRow.id,
        deptId,
        item.title,
        item.description,
        item.category,
        item.priority,
        item.status,
        item.state,
        item.district,
        item.cityOrVillage,
        item.locality,
        item.imageUrl,
        item.createdAt,
        lastUpdate,
      ) as { id: number };

      insertDna.run(
        complaintRow.id,
        item.dna.dnaCode,
        item.dna.issueIdentity,
        JSON.stringify(item.dna.problemIndicators),
        item.category,
        `${item.locality}, ${item.cityOrVillage}, ${item.district}, ${item.state}`,
        item.priority,
        item.dna.responseWindow,
        item.dna.affectedInfrastructure,
        item.dna.affectedPublicService,
        deptInfo.name,
        deptInfo.code,
        item.dna.routingRationale,
        item.dna.suggestedAction,
        JSON.stringify(item.dna.keywords),
        item.dna.summary,
        item.createdAt,
      );

      for (const h of item.history) {
        insertHistory.run(complaintRow.id, h.from, h.to, h.note, h.by, h.at);
      }
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function generateTrackingId(db: DatabaseSync): string {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 10; attempt++) {
    const num = crypto.randomInt(1000, 99999);
    const id = `RG-${year}-${num}`;
    const exists = db.prepare('SELECT 1 FROM complaints WHERE tracking_id = ?').get(id);
    if (!exists) {
      return id;
    }
  }
  return `RG-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function generateDnaCode(db: DatabaseSync, deptCode: DepartmentCode): string {
  const prefixMap: Record<DepartmentCode, string> = {
    ROADS: 'RD',
    SANITATION: 'SN',
    WATER: 'WT',
    ELECTRICAL: 'EL',
    DRAINAGE: 'DR',
    PUBLIC_ADMIN: 'PA',
  };
  const prefix = prefixMap[deptCode] ?? 'RG';
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = `DNA-${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const exists = db.prepare('SELECT 1 FROM issue_dna WHERE dna_code = ?').get(code);
    if (!exists) {
      return code;
    }
  }
  return `DNA-${prefix}-${Date.now().toString(36).toUpperCase()}`;
}

function safeJsonArray(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function mapDepartmentRow(row: Record<string, unknown>): Department {
  return {
    id: Number(row.id),
    code: String(row.code) as DepartmentCode,
    name: String(row.name),
    shortName: String(row.short_name),
    description: String(row.description),
    categories: safeJsonArray(row.categories_json),
    slaHours: Number(row.sla_hours),
    contactDesk: String(row.contact_desk),
    complaintCount: row.complaint_count !== undefined ? Number(row.complaint_count) : undefined,
    openCount: row.open_count !== undefined ? Number(row.open_count) : undefined,
  };
}

export function mapDnaRow(row: Record<string, unknown>): IssueDNA {
  return {
    dnaCode: String(row.dna_code),
    issueIdentity: String(row.issue_identity),
    problemIndicators: safeJsonArray(row.problem_indicators_json),
    category: String(row.category),
    locationSummary: String(row.location_summary),
    urgencyLevel: String(row.urgency_level) as PriorityLevel,
    responseWindow: String(row.response_window),
    affectedInfrastructure: String(row.affected_infrastructure),
    affectedPublicService: String(row.affected_public_service),
    responsibleDepartment: String(row.responsible_department),
    departmentCode: String(row.department_code) as DepartmentCode,
    routingRationale: String(row.routing_rationale),
    suggestedAction: String(row.suggested_action),
    keywords: safeJsonArray(row.keywords_json),
    summary: String(row.summary),
    generatedBy: String(row.generated_by) as 'gemini-helium' | 'demonstration-seed',
    createdAt: String(row.created_at),
  };
}

export function mapHistoryRow(row: Record<string, unknown>): StatusHistoryEntry {
  return {
    id: Number(row.id),
    complaintId: Number(row.complaint_id),
    previousStatus: row.previous_status ? (String(row.previous_status) as ComplaintStatus) : null,
    newStatus: String(row.new_status) as ComplaintStatus,
    note: String(row.note),
    updatedBy: String(row.updated_by),
    createdAt: String(row.created_at),
  };
}

function initialsOf(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function fetchComplaintPublic(
  db: DatabaseSync,
  whereClause: 'c.id = ?' | 'UPPER(c.tracking_id) = UPPER(?)',
  value: number | string,
): ComplaintPublicRecord | null {
  const row = db
    .prepare(
      `
      SELECT
        c.*,
        d.code AS dept_code, d.name AS dept_name, d.short_name AS dept_short_name,
        d.sla_hours AS dept_sla_hours, d.contact_desk AS dept_contact_desk,
        ci.full_name AS citizen_name
      FROM complaints c
      JOIN departments d ON d.id = c.department_id
      JOIN citizens ci ON ci.id = c.citizen_id
      WHERE ${whereClause}
    `,
    )
    .get(value) as Record<string, unknown> | undefined;

  if (!row) return null;

  const dnaRow = db
    .prepare('SELECT * FROM issue_dna WHERE complaint_id = ?')
    .get(Number(row.id)) as Record<string, unknown> | undefined;

  const historyRows = db
    .prepare('SELECT * FROM complaint_status_history WHERE complaint_id = ? ORDER BY created_at ASC, id ASC')
    .all(Number(row.id)) as Array<Record<string, unknown>>;

  return {
    id: Number(row.id),
    trackingId: String(row.tracking_id),
    title: String(row.title),
    description: String(row.description),
    category: String(row.category),
    priority: String(row.priority) as PriorityLevel,
    status: String(row.status) as ComplaintStatus,
    state: String(row.state),
    district: String(row.district),
    cityOrVillage: String(row.city_or_village),
    locality: String(row.locality),
    imageUrl: row.image_url ? String(row.image_url) : null,
    department: {
      code: String(row.dept_code) as DepartmentCode,
      name: String(row.dept_name),
      shortName: String(row.dept_short_name),
      slaHours: Number(row.dept_sla_hours),
      contactDesk: String(row.dept_contact_desk),
    },
    isDemo: Number(row.is_demo) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    citizenNameInitials: initialsOf(String(row.citizen_name)),
    issueDna: dnaRow ? mapDnaRow(dnaRow) : undefined,
    statusHistory: historyRows.map(mapHistoryRow),
  };
}

export function fetchComplaintAdmin(db: DatabaseSync, id: number): ComplaintAdminRecord | null {
  const row = db
    .prepare(
      `
      SELECT
        c.*,
        d.code AS dept_code, d.name AS dept_name, d.short_name AS dept_short_name,
        d.sla_hours AS dept_sla_hours, d.contact_desk AS dept_contact_desk,
        ci.id AS ci_id, ci.full_name AS ci_name, ci.email AS ci_email, ci.phone AS ci_phone
      FROM complaints c
      JOIN departments d ON d.id = c.department_id
      JOIN citizens ci ON ci.id = c.citizen_id
      WHERE c.id = ?
    `,
    )
    .get(id) as Record<string, unknown> | undefined;

  if (!row) return null;

  const dnaRow = db
    .prepare('SELECT * FROM issue_dna WHERE complaint_id = ?')
    .get(id) as Record<string, unknown> | undefined;

  const historyRows = db
    .prepare('SELECT * FROM complaint_status_history WHERE complaint_id = ? ORDER BY created_at ASC, id ASC')
    .all(id) as Array<Record<string, unknown>>;

  return {
    id: Number(row.id),
    trackingId: String(row.tracking_id),
    title: String(row.title),
    description: String(row.description),
    category: String(row.category),
    priority: String(row.priority) as PriorityLevel,
    status: String(row.status) as ComplaintStatus,
    state: String(row.state),
    district: String(row.district),
    cityOrVillage: String(row.city_or_village),
    locality: String(row.locality),
    imageUrl: row.image_url ? String(row.image_url) : null,
    department: {
      code: String(row.dept_code) as DepartmentCode,
      name: String(row.dept_name),
      shortName: String(row.dept_short_name),
      slaHours: Number(row.dept_sla_hours),
      contactDesk: String(row.dept_contact_desk),
    },
    isDemo: Number(row.is_demo) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    citizen: {
      id: Number(row.ci_id),
      fullName: String(row.ci_name),
      email: String(row.ci_email),
      phone: String(row.ci_phone),
    },
    issueDna: dnaRow
      ? mapDnaRow(dnaRow)
      : {
          dnaCode: 'PENDING',
          issueIdentity: String(row.title),
          problemIndicators: [],
          category: String(row.category),
          locationSummary: `${row.locality}, ${row.city_or_village}`,
          urgencyLevel: String(row.priority) as PriorityLevel,
          responseWindow: `Within ${row.dept_sla_hours} hours`,
          affectedInfrastructure: String(row.category),
          affectedPublicService: String(row.dept_name),
          responsibleDepartment: String(row.dept_name),
          departmentCode: String(row.dept_code) as DepartmentCode,
          routingRationale: 'Routed to responsible department.',
          suggestedAction: 'Review complaint details.',
          keywords: [],
          summary: String(row.description),
          generatedBy: 'demonstration-seed',
          createdAt: String(row.created_at),
        },
    statusHistory: historyRows.map(mapHistoryRow),
  };
}

export function getAllDepartments(db: DatabaseSync): Department[] {
  const rows = db
    .prepare(
      `
      SELECT
        d.*,
        COUNT(c.id) AS complaint_count,
        SUM(CASE WHEN c.status IN ('Submitted', 'Analyzed & Routed', 'In Progress') THEN 1 ELSE 0 END) AS open_count
      FROM departments d
      LEFT JOIN complaints c ON c.department_id = d.id
      GROUP BY d.id
      ORDER BY d.id ASC
    `,
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map(mapDepartmentRow);
}
