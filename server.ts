import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  fetchComplaintAdmin,
  fetchComplaintPublic,
  generateDnaCode,
  generateTrackingId,
  getAllDepartments,
  getDb,
  getUploadsDir,
  mapDnaRow,
  mapHistoryRow,
} from './server/db.js';
import {
  createSession,
  extractBearerToken,
  getAuthenticatedAdmin,
  getEnvAdminEmail,
  hasDatabaseAdmin,
  hashPassword,
  isEnvAdminConfigured,
  needsAdminBootstrap,
  requireAdmin,
  revokeSession,
  timingSafeEqualStrings,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.js';
import {
  AIConfigurationError,
  analyzeComplaintWithGemini,
  isGeminiConfigured,
} from './server/ai.js';
import {
  adminBootstrapSchema,
  adminLoginSchema,
  complaintSubmissionSchema,
  statusUpdateSchema,
  validateAndSaveUploadedImage,
} from './server/validation.js';
import type {
  AdminDashboardStats,
  AdminUser,
  ComplaintAdminRecord,
  ComplaintPublicRecord,
  ComplaintStatus,
  DepartmentCode,
  PriorityLevel,
  PublicOverviewStats,
} from './src/types.js';

const PORT = Number(process.env.PORT || 3000);
const SAFE_UPLOAD_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

async function startServer(): Promise<void> {
  const db = getDb();
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // --- Public health & overview endpoints ---

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      aiConfigured: isGeminiConfigured(),
      database: 'sqlite',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/overview', (_req, res) => {
    const row = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved,
          SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS in_progress,
          SUM(CASE WHEN status IN ('Submitted', 'Analyzed & Routed') THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN is_demo = 1 THEN 1 ELSE 0 END) AS demo_count,
          SUM(CASE WHEN is_demo = 0 THEN 1 ELSE 0 END) AS live_count
        FROM complaints
      `,
      )
      .get() as Record<string, unknown>;

    const deptCount = db.prepare('SELECT COUNT(*) as count FROM departments').get() as { count: number };

    const stats: PublicOverviewStats = {
      totalComplaints: Number(row.total ?? 0),
      resolvedComplaints: Number(row.resolved ?? 0),
      inProgressComplaints: Number(row.in_progress ?? 0),
      pendingComplaints: Number(row.pending ?? 0),
      demoCount: Number(row.demo_count ?? 0),
      liveCount: Number(row.live_count ?? 0),
      departmentsCount: Number(deptCount.count ?? 0),
      aiConfigured: isGeminiConfigured(),
    };
    res.json(stats);
  });

  app.get('/api/departments', (_req, res) => {
    const departments = getAllDepartments(db);
    res.json({ departments });
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!SAFE_UPLOAD_NAME.test(filename)) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }

    const uploadsDir = getUploadsDir();
    const resolved = path.resolve(uploadsDir, filename);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Uploaded evidence photo not found.' });
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const mime =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // --- Complaints: Submission, Public Listing, Tracking ---

  app.post('/api/complaints', async (req, res) => {
    const parsed = complaintSubmissionSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      res.status(400).json({
        error: firstIssue?.message || 'Invalid complaint submission data.',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const input = parsed.data;
    let savedImage: ReturnType<typeof validateAndSaveUploadedImage> = null;
    try {
      savedImage = validateAndSaveUploadedImage(input.imageData, input.imageMimeType);
    } catch (err: unknown) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid uploaded image.',
      });
      return;
    }

    const departments = getAllDepartments(db);

    let aiResult;
    try {
      aiResult = await analyzeComplaintWithGemini({
        title: input.title,
        description: input.description,
        state: input.state,
        district: input.district,
        cityOrVillage: input.cityOrVillage,
        locality: input.locality,
        departments,
        imageBase64: savedImage?.cleanBase64 ?? null,
        imageMimeType: savedImage?.mimeType ?? null,
      });
    } catch (err: unknown) {
      // Remove orphan image if AI failed before DB commit
      if (savedImage) {
        const filename = path.basename(savedImage.imageUrl);
        const filePath = path.resolve(getUploadsDir(), filename);
        if (filePath.startsWith(getUploadsDir() + path.sep) && fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
      if (err instanceof AIConfigurationError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Complaint AI analysis failed:', err);
      res.status(502).json({
        error: 'Unable to complete AI analysis for this complaint. Please verify AI configuration and retry.',
      });
      return;
    }

    const targetDept =
      departments.find((d) => d.code === aiResult.departmentCode) ??
      departments.find((d) => d.code === 'PUBLIC_ADMIN') ??
      departments[0];

    const now = new Date().toISOString();
    const trackingId = generateTrackingId(db);
    const dnaCode = generateDnaCode(db, targetDept.code);
    const locationSummary = `${input.locality}, ${input.cityOrVillage}, ${input.district}, ${input.state}`;

    let complaintId = 0;
    db.exec('BEGIN TRANSACTION;');
    try {
      const citizenRow = db
        .prepare(
          `
          INSERT INTO citizens (full_name, email, phone, created_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(email) DO UPDATE SET
            full_name = excluded.full_name,
            phone = excluded.phone
          RETURNING id
        `,
        )
        .get(input.citizenName, input.email.toLowerCase(), input.phone, now) as { id: number };

      const complaintRow = db
        .prepare(
          `
          INSERT INTO complaints (
            tracking_id, citizen_id, department_id, title, description,
            category, priority, status, state, district, city_or_village, locality,
            image_url, is_demo, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Analyzed & Routed', ?, ?, ?, ?, ?, 0, ?, ?)
          RETURNING id
        `,
        )
        .get(
          trackingId,
          citizenRow.id,
          targetDept.id,
          input.title,
          input.description,
          aiResult.issueCategory,
          aiResult.priorityLevel,
          input.state,
          input.district,
          input.cityOrVillage,
          input.locality,
          savedImage?.imageUrl ?? null,
          now,
          now,
        ) as { id: number };

      complaintId = complaintRow.id;

      db.prepare(
        `
        INSERT INTO issue_dna (
          complaint_id, dna_code, issue_identity, problem_indicators_json, category,
          location_summary, urgency_level, response_window, affected_infrastructure,
          affected_public_service, responsible_department, department_code,
          routing_rationale, suggested_action, keywords_json, summary, generated_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'gemini-helium', ?)
      `,
      ).run(
        complaintId,
        dnaCode,
        aiResult.issueIdentity,
        JSON.stringify(aiResult.problemIndicators),
        aiResult.issueCategory,
        locationSummary,
        aiResult.priorityLevel,
        aiResult.responseWindow,
        aiResult.affectedInfrastructure,
        aiResult.affectedPublicService,
        targetDept.name,
        targetDept.code,
        aiResult.routingRationale,
        aiResult.suggestedAction,
        JSON.stringify(aiResult.importantKeywords),
        aiResult.issueSummary,
        now,
      );

      db.prepare(
        `
        INSERT INTO complaint_status_history (
          complaint_id, previous_status, new_status, note, updated_by, created_at
        ) VALUES (?, NULL, 'Submitted', ?, 'ResolveGrid Portal', ?)
      `,
      ).run(complaintId, 'Complaint submitted and persisted in ResolveGrid registry.', now);

      db.prepare(
        `
        INSERT INTO complaint_status_history (
          complaint_id, previous_status, new_status, note, updated_by, created_at
        ) VALUES (?, 'Submitted', 'Analyzed & Routed', ?, 'ResolveGrid AI Engine', ?)
      `,
      ).run(
        complaintId,
        `Issue DNA ${dnaCode} generated. Priority classified as ${aiResult.priorityLevel} and routed to ${targetDept.name}.`,
        now,
      );

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      console.error('Failed to persist complaint:', err);
      res.status(500).json({ error: 'Database error while storing complaint record.' });
      return;
    }

    const created = fetchComplaintPublic(db, 'c.id = ?', complaintId);
    res.status(201).json({ complaint: created });
  });

  app.get('/api/complaints', (req, res) => {
    const department = typeof req.query.department === 'string' ? req.query.department.trim().toUpperCase() : '';
    const priority = typeof req.query.priority === 'string' ? req.query.priority.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const limitRaw = Number(req.query.limit ?? 25);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(100, Math.floor(limitRaw))) : 25;

    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (department) {
      conditions.push('d.code = ?');
      params.push(department);
    }
    if (priority) {
      conditions.push('c.priority = ?');
      params.push(priority);
    }
    if (status) {
      conditions.push('c.status = ?');
      params.push(status);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(limit);

    const rows = db
      .prepare(
        `
        SELECT
          c.id, c.tracking_id, c.title, c.description, c.category, c.priority,
          c.status, c.state, c.district, c.city_or_village, c.locality,
          c.image_url, c.is_demo, c.created_at, c.updated_at,
          d.code AS dept_code, d.name AS dept_name, d.short_name AS dept_short_name,
          d.sla_hours AS dept_sla_hours, d.contact_desk AS dept_contact_desk
        FROM complaints c
        JOIN departments d ON d.id = c.department_id
        ${where}
        ORDER BY c.created_at DESC, c.id DESC
        LIMIT ?
      `,
      )
      .all(...params) as Array<Record<string, unknown>>;

    const complaints: ComplaintPublicRecord[] = rows.map((row) => ({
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
    }));

    res.json({ complaints });
  });

  app.get('/api/complaints/track/:tracking_id', (req, res) => {
    const trackingId = String(req.params.tracking_id || '').trim();
    if (!trackingId || trackingId.length > 40) {
      res.status(400).json({ error: 'Provide a valid tracking ID.' });
      return;
    }

    const record = fetchComplaintPublic(db, 'UPPER(c.tracking_id) = UPPER(?)', trackingId);
    if (!record) {
      res.status(404).json({ error: `No grievance found with tracking ID "${trackingId}".` });
      return;
    }

    res.json({ complaint: record });
  });

  app.get('/api/complaints/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid complaint ID.' });
      return;
    }

    const admin = getAuthenticatedAdmin(req);
    if (admin) {
      const fullRecord = fetchComplaintAdmin(db, id);
      if (!fullRecord) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }
      res.json({ complaint: fullRecord });
      return;
    }

    const publicRecord = fetchComplaintPublic(db, 'c.id = ?', id);
    if (!publicRecord) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    res.json({ complaint: publicRecord });
  });

  // --- Admin Auth Endpoints ---

  app.get('/api/admin/auth/status', (req, res) => {
    const admin = getAuthenticatedAdmin(req);
    res.json({
      needsBootstrap: needsAdminBootstrap(),
      envManaged: isEnvAdminConfigured(),
      authenticated: Boolean(admin),
      admin,
    });
  });

  app.post('/api/admin/auth/bootstrap', (req, res) => {
    if (isEnvAdminConfigured()) {
      res.status(403).json({
        error: 'Administrator credentials are already managed via environment variables.',
      });
      return;
    }
    if (hasDatabaseAdmin()) {
      res.status(403).json({
        error: 'Initial administrator account has already been created. Please sign in.',
      });
      return;
    }

    const parsed = adminBootstrapSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid setup fields.',
      });
      return;
    }

    const { fullName, email, password } = parsed.data;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    let admin: AdminUser;
    db.exec('BEGIN IMMEDIATE;');
    try {
      const countRow = db.prepare('SELECT COUNT(*) as count FROM admin_users').get() as { count: number };
      if (countRow.count > 0) {
        db.exec('ROLLBACK;');
        res.status(403).json({ error: 'Initial administrator account has already been created.' });
        return;
      }

      const inserted = db
        .prepare(
          `
          INSERT INTO admin_users (full_name, email, password_hash, role, created_at)
          VALUES (?, ?, ?, 'super_admin', ?)
          RETURNING id
        `,
        )
        .get(fullName, email.toLowerCase(), passwordHash, now) as { id: number };

      db.exec('COMMIT;');
      admin = {
        id: inserted.id,
        fullName,
        email: email.toLowerCase(),
        role: 'super_admin',
        source: 'database',
      };
    } catch (err) {
      db.exec('ROLLBACK;');
      console.error('Bootstrap error:', err);
      res.status(500).json({ error: 'Failed to create initial administrator account.' });
      return;
    }

    const session = createSession(admin);
    res.status(201).json({ token: session.token, expiresAt: session.expiresAt, admin });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.password;

    // 1. Environment-managed admin credentials always override DB bootstrap accounts
    if (isEnvAdminConfigured()) {
      const envEmail = getEnvAdminEmail();
      const envPass = process.env.ADMIN_PASSWORD ?? '';
      if (
        timingSafeEqualStrings(email, envEmail) &&
        timingSafeEqualStrings(password, envPass)
      ) {
        const admin: AdminUser = {
          id: 0,
          fullName: 'Civic Administrator',
          email: envEmail,
          role: 'super_admin',
          source: 'env',
        };
        const session = createSession(admin);
        res.json({ token: session.token, expiresAt: session.expiresAt, admin });
        return;
      }
      res.status(401).json({ error: 'Invalid administrator email or password.' });
      return;
    }

    // 2. Database-managed admin accounts
    const row = db
      .prepare('SELECT id, full_name, email, password_hash, role FROM admin_users WHERE email = ?')
      .get(email) as Record<string, unknown> | undefined;

    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: 'Invalid administrator email or password.' });
      return;
    }

    const admin: AdminUser = {
      id: Number(row.id),
      fullName: String(row.full_name),
      email: String(row.email),
      role: String(row.role) as 'super_admin' | 'admin',
      source: 'database',
    };
    const session = createSession(admin);
    res.json({ token: session.token, expiresAt: session.expiresAt, admin });
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      revokeSession(token);
    }
    res.json({ ok: true });
  });

  // --- Protected Admin Endpoints ---

  app.get('/api/admin/dashboard', requireAdmin, (_req: AuthedRequest, res) => {
    const totalsRow = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status IN ('Submitted', 'Analyzed & Routed') THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS in_progress,
          SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved,
          SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) AS rejected,
          SUM(CASE WHEN priority = 'High' THEN 1 ELSE 0 END) AS high_priority,
          SUM(CASE WHEN priority = 'Critical' THEN 1 ELSE 0 END) AS critical_priority,
          SUM(CASE WHEN is_demo = 1 THEN 1 ELSE 0 END) AS demo_count,
          SUM(CASE WHEN is_demo = 0 THEN 1 ELSE 0 END) AS live_count
        FROM complaints
      `,
      )
      .get() as Record<string, unknown>;

    const byDeptRows = db
      .prepare(
        `
        SELECT
          d.code, d.name, d.short_name,
          COUNT(c.id) AS total,
          SUM(CASE WHEN c.status = 'Resolved' THEN 1 ELSE 0 END) AS resolved,
          SUM(CASE WHEN c.status IN ('Submitted', 'Analyzed & Routed', 'In Progress') THEN 1 ELSE 0 END) AS open
        FROM departments d
        LEFT JOIN complaints c ON c.department_id = d.id
        GROUP BY d.id
        ORDER BY total DESC, d.id ASC
      `,
      )
      .all() as Array<Record<string, unknown>>;

    const byCatRows = db
      .prepare(
        `
        SELECT category, COUNT(*) AS count
        FROM complaints
        GROUP BY category
        ORDER BY count DESC, category ASC
      `,
      )
      .all() as Array<Record<string, unknown>>;

    const byPriorityRows = db
      .prepare(
        `
        SELECT priority, COUNT(*) AS count
        FROM complaints
        GROUP BY priority
      `,
      )
      .all() as Array<Record<string, unknown>>;

    const byStatusRows = db
      .prepare(
        `
        SELECT status, COUNT(*) AS count
        FROM complaints
        GROUP BY status
      `,
      )
      .all() as Array<Record<string, unknown>>;

    const recentIds = db
      .prepare('SELECT id FROM complaints ORDER BY created_at DESC, id DESC LIMIT 6')
      .all() as Array<{ id: number }>;

    const recentComplaints: ComplaintAdminRecord[] = recentIds
      .map((r) => fetchComplaintAdmin(db, r.id))
      .filter((r): r is ComplaintAdminRecord => r !== null);

    const priorityOrder: PriorityLevel[] = ['Critical', 'High', 'Medium', 'Low'];
    const priorityMap = new Map(byPriorityRows.map((r) => [String(r.priority), Number(r.count)]));

    const statusOrder: ComplaintStatus[] = [
      'Submitted',
      'Analyzed & Routed',
      'In Progress',
      'Resolved',
      'Rejected',
    ];
    const statusMap = new Map(byStatusRows.map((r) => [String(r.status), Number(r.count)]));

    const dashboard: AdminDashboardStats = {
      totals: {
        total: Number(totalsRow.total ?? 0),
        pending: Number(totalsRow.pending ?? 0),
        inProgress: Number(totalsRow.in_progress ?? 0),
        resolved: Number(totalsRow.resolved ?? 0),
        rejected: Number(totalsRow.rejected ?? 0),
        highPriority: Number(totalsRow.high_priority ?? 0),
        criticalPriority: Number(totalsRow.critical_priority ?? 0),
        demoCount: Number(totalsRow.demo_count ?? 0),
        liveCount: Number(totalsRow.live_count ?? 0),
      },
      byDepartment: byDeptRows.map((r) => ({
        code: String(r.code) as DepartmentCode,
        name: String(r.name),
        shortName: String(r.short_name),
        total: Number(r.total ?? 0),
        resolved: Number(r.resolved ?? 0),
        open: Number(r.open ?? 0),
      })),
      byCategory: byCatRows.map((r) => ({
        category: String(r.category),
        count: Number(r.count ?? 0),
      })),
      byPriority: priorityOrder.map((p) => ({
        priority: p,
        count: priorityMap.get(p) ?? 0,
      })),
      byStatus: statusOrder.map((s) => ({
        status: s,
        count: statusMap.get(s) ?? 0,
      })),
      recentComplaints,
    };

    res.json(dashboard);
  });

  app.get('/api/admin/complaints', requireAdmin, (req: AuthedRequest, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const priority = typeof req.query.priority === 'string' ? req.query.priority.trim() : '';
    const department = typeof req.query.department === 'string' ? req.query.department.trim().toUpperCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (search) {
      const like = `%${search}%`;
      conditions.push(
        '(LOWER(c.tracking_id) LIKE ? OR LOWER(c.title) LIKE ? OR LOWER(c.description) LIKE ? OR LOWER(c.locality) LIKE ? OR LOWER(c.city_or_village) LIKE ? OR LOWER(ci.full_name) LIKE ?)',
      );
      params.push(like, like, like, like, like, like);
    }
    if (category) {
      conditions.push('c.category = ?');
      params.push(category);
    }
    if (priority) {
      conditions.push('c.priority = ?');
      params.push(priority);
    }
    if (department) {
      conditions.push('d.code = ?');
      params.push(department);
    }
    if (status) {
      conditions.push('c.status = ?');
      params.push(status);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = db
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
        ${where}
        ORDER BY c.created_at DESC, c.id DESC
        LIMIT 200
      `,
      )
      .all(...params) as Array<Record<string, unknown>>;

    const complaints: ComplaintAdminRecord[] = rows.map((row) => {
      const id = Number(row.id);
      const dnaRow = db
        .prepare('SELECT * FROM issue_dna WHERE complaint_id = ?')
        .get(id) as Record<string, unknown> | undefined;
      const historyRows = db
        .prepare('SELECT * FROM complaint_status_history WHERE complaint_id = ? ORDER BY created_at ASC, id ASC')
        .all(id) as Array<Record<string, unknown>>;

      return {
        id,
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
              suggestedAction: 'Review complaint.',
              keywords: [],
              summary: String(row.description),
              generatedBy: 'demonstration-seed',
              createdAt: String(row.created_at),
            },
        statusHistory: historyRows.map(mapHistoryRow),
      };
    });

    res.json({ complaints });
  });

  app.put('/api/complaints/:id/status', requireAdmin, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid complaint ID.' });
      return;
    }

    const parsed = statusUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid status update payload.' });
      return;
    }

    const existing = db
      .prepare(
        `
        SELECT c.id, c.status, c.department_id, d.code AS dept_code, d.name AS dept_name
        FROM complaints c
        JOIN departments d ON d.id = c.department_id
        WHERE c.id = ?
      `,
      )
      .get(id) as
      | { id: number; status: ComplaintStatus; department_id: number; dept_code: DepartmentCode; dept_name: string }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const now = new Date().toISOString();
    const { status: newStatus, note, departmentCode } = parsed.data;
    const actor = req.adminUser?.fullName || req.adminUser?.email || 'Administrator';

    let newDeptId = existing.department_id;
    let reassignedDeptName: string | null = null;
    let reassignedDeptCode: DepartmentCode | null = null;

    if (departmentCode && departmentCode !== existing.dept_code) {
      const dept = db
        .prepare('SELECT id, name, code FROM departments WHERE code = ?')
        .get(departmentCode) as { id: number; name: string; code: DepartmentCode } | undefined;
      if (!dept) {
        res.status(400).json({ error: 'Target department does not exist.' });
        return;
      }
      newDeptId = dept.id;
      reassignedDeptName = dept.name;
      reassignedDeptCode = dept.code;
    }

    const historyNote =
      note && note.length > 0
        ? reassignedDeptName
          ? `${note} (Reassigned to ${reassignedDeptName})`
          : note
        : reassignedDeptName
          ? `Status updated to ${newStatus} and reassigned to ${reassignedDeptName}.`
          : `Status updated from ${existing.status} to ${newStatus}.`;

    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare('UPDATE complaints SET status = ?, department_id = ?, updated_at = ? WHERE id = ?').run(
        newStatus,
        newDeptId,
        now,
        id,
      );

      if (reassignedDeptName && reassignedDeptCode) {
        db.prepare(
          'UPDATE issue_dna SET responsible_department = ?, department_code = ? WHERE complaint_id = ?',
        ).run(reassignedDeptName, reassignedDeptCode, id);
      }

      db.prepare(
        `
        INSERT INTO complaint_status_history (
          complaint_id, previous_status, new_status, note, updated_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?)
      `,
      ).run(id, existing.status, newStatus, historyNote, actor, now);

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      console.error('Status update failed:', err);
      res.status(500).json({ error: 'Failed to update complaint status.' });
      return;
    }

    const updated = fetchComplaintAdmin(db, id);
    res.json({ complaint: updated });
  });

  app.delete('/api/admin/complaints/:id', requireAdmin, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid complaint ID.' });
      return;
    }

    const existing = db
      .prepare('SELECT id, image_url FROM complaints WHERE id = ?')
      .get(id) as { id: number; image_url: string | null } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    db.prepare('DELETE FROM complaints WHERE id = ?').run(id);

    if (existing.image_url && existing.image_url.startsWith('/api/uploads/')) {
      const filename = path.basename(existing.image_url);
      if (SAFE_UPLOAD_NAME.test(filename)) {
        const target = path.resolve(getUploadsDir(), filename);
        if (target.startsWith(getUploadsDir() + path.sep) && fs.existsSync(target)) {
          fs.unlinkSync(target);
        }
      }
    }

    res.json({ deleted: true, id });
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // --- Vite dev middleware or static production build ---
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ResolveGrid AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
