import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { INITIAL_SEED_CATALOGUE } from "./seed-data";
import {
  AddOn,
  AnalyticsEventType,
  AnalyticsSummary,
  BillingCycle,
  CataloguePayload,
  CuratedPackage,
  CustomerDetailsInput,
  Deliverable,
  DependencyRule,
  DependencyType,
  PricingBreakdown,
  QuotationFeedback,
  QuotationRevisionRecord,
  QuotationStatus,
  SelectedServiceConfig,
  ServiceCategory,
  ServiceTier,
  ServiceWithDetails,
  StoredQuotation,
  StudioSettings,
  TierKey,
} from "../lib/types";
import { generateReferenceNumber } from "../lib/format";

declare global {
  // eslint-disable-next-line no-var
  var __quotationDbInstance: DatabaseSync | undefined;
}

function getDatabasePath(): string {
  if (process.env.DATABASE_PATH) {
    return path.resolve(process.cwd(), process.env.DATABASE_PATH);
  }
  return path.resolve(process.cwd(), "data", "quotation-engine.db");
}

/**
 * Adds a separately selectable revision-round option to every one-time service.
 * INSERT OR IGNORE makes this an idempotent migration for both existing and new DBs.
 */
function ensureAdditionalRevisionOptions(db: DatabaseSync): void {
  db.prepare(`
    INSERT OR IGNORE INTO add_ons (
      id, service_id, name, description, price, billing_cycle,
      supports_quantity, unit_label, max_quantity, requires_assessment,
      is_external_expense, is_active
    )
    SELECT
      'ao-extra-revision-' || id,
      id,
      'Additional Revision Round',
      'One additional consolidated revision round for this service. New pages, features, or changes to approved scope are quoted separately.',
      750,
      'one_time',
      1,
      'revision round',
      10,
      0,
      0,
      1
    FROM services
    WHERE billing_cycle = 'one_time'
  `).run();
}

export function getDb(): DatabaseSync {
  if (global.__quotationDbInstance) {
    return global.__quotationDbInstance;
  }

  const dbPath = getDatabasePath();
  if (dbPath !== ":memory:") {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  initializeSchema(db);
  seedIfEmpty(db);
  ensureAdditionalRevisionOptions(db);

  if (dbPath !== ":memory:") {
    global.__quotationDbInstance = db;
  }
  return db;
}

export function createIsolatedTestDb(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");
  initializeSchema(db);
  seedIfEmpty(db);
  ensureAdditionalRevisionOptions(db);
  return db;
}

function initializeSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS studio_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      payload_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS service_categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      icon_name TEXT NOT NULL DEFAULT 'Layers',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL REFERENCES service_categories(id),
      phase_number INTEGER NOT NULL DEFAULT 1,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      short_description TEXT NOT NULL,
      detailed_description TEXT NOT NULL,
      who_needs_this TEXT NOT NULL,
      billing_cycle TEXT NOT NULL DEFAULT 'one_time',
      supports_multiple_quantity INTEGER NOT NULL DEFAULT 0,
      quantity_unit_label TEXT,
      max_quantity INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_illustrative_pricing INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      internal_estimated_hours REAL,
      internal_cost_notes TEXT
    );

    CREATE TABLE IF NOT EXISTS service_tiers (
      id TEXT PRIMARY KEY,
      service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      tier_key TEXT NOT NULL,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      price INTEGER NOT NULL,
      billing_cycle TEXT NOT NULL DEFAULT 'one_time',
      delivery_days_min INTEGER NOT NULL DEFAULT 0,
      delivery_days_max INTEGER NOT NULL DEFAULT 0,
      revisions_included INTEGER NOT NULL DEFAULT 1,
      requires_assessment INTEGER NOT NULL DEFAULT 0,
      assessment_note TEXT,
      is_recommended INTEGER NOT NULL DEFAULT 0,
      UNIQUE(service_id, tier_key)
    );

    CREATE TABLE IF NOT EXISTS deliverables (
      id TEXT PRIMARY KEY,
      service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      tier_key TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS add_ons (
      id TEXT PRIMARY KEY,
      service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price INTEGER NOT NULL,
      billing_cycle TEXT NOT NULL DEFAULT 'one_time',
      supports_quantity INTEGER NOT NULL DEFAULT 0,
      unit_label TEXT,
      max_quantity INTEGER NOT NULL DEFAULT 1,
      requires_assessment INTEGER NOT NULL DEFAULT 0,
      is_external_expense INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS dependencies (
      id TEXT PRIMARY KEY,
      source_service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      target_service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      reason TEXT NOT NULL,
      min_target_tier TEXT
    );

    CREATE TABLE IF NOT EXISTS curated_packages (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      best_for TEXT NOT NULL,
      estimated_timeline TEXT NOT NULL,
      items_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      business_name TEXT,
      phone TEXT NOT NULL,
      email TEXT,
      project_type TEXT NOT NULL,
      location TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotation_seq (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id TEXT PRIMARY KEY,
      reference_number TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'submitted',
      customer_id TEXT NOT NULL REFERENCES customers(id),
      additional_requirements TEXT,
      selections_json TEXT NOT NULL,
      pricing_snapshot_json TEXT NOT NULL,
      admin_confirmed_total INTEGER,
      admin_timeline_note TEXT,
      admin_payment_milestones TEXT,
      admin_scope_exclusions TEXT,
      admin_internal_notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotation_items (
      id TEXT PRIMARY KEY,
      quotation_id TEXT NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
      service_id TEXT NOT NULL,
      service_name TEXT NOT NULL,
      tier_key TEXT NOT NULL,
      tier_name TEXT NOT NULL,
      unit_price INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      item_one_time_total INTEGER NOT NULL,
      item_recurring_monthly_total INTEGER NOT NULL,
      snapshot_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotation_revisions (
      id TEXT PRIMARY KEY,
      quotation_id TEXT NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
      version_number INTEGER NOT NULL,
      changed_by TEXT NOT NULL,
      change_summary TEXT NOT NULL,
      status_at_snapshot TEXT NOT NULL,
      pricing_snapshot_json TEXT NOT NULL,
      admin_notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotation_feedback (
      id TEXT PRIMARY KEY,
      quotation_id TEXT NOT NULL UNIQUE REFERENCES quotations(id) ON DELETE CASCADE,
      ease_rating TEXT NOT NULL,
      comment TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      service_id TEXT,
      tier_key TEXT,
      package_id TEXT,
      quotation_id TEXT,
      created_at TEXT NOT NULL
    );
  `);
}

export function seedIfEmpty(db: DatabaseSync) {
  const existingSettings = db
    .prepare("SELECT id FROM studio_settings WHERE id = 1")
    .get();
  if (existingSettings) {
    return;
  }

  const now = new Date().toISOString();
  db.exec("BEGIN TRANSACTION;");
  try {
    db.prepare(
      "INSERT INTO studio_settings (id, payload_json, updated_at) VALUES (1, ?, ?)"
    ).run(JSON.stringify(INITIAL_SEED_CATALOGUE.settings), now);

    const insertCat = db.prepare(`
      INSERT INTO service_categories (id, slug, name, description, sort_order, icon_name, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of INITIAL_SEED_CATALOGUE.categories) {
      insertCat.run(
        c.id,
        c.slug,
        c.name,
        c.description,
        c.sortOrder,
        c.iconName,
        c.isActive ? 1 : 0
      );
    }

    const insertSvc = db.prepare(`
      INSERT INTO services (
        id, category_id, phase_number, slug, name, short_description,
        detailed_description, who_needs_this, billing_cycle,
        supports_multiple_quantity, quantity_unit_label, max_quantity,
        is_active, is_illustrative_pricing, sort_order,
        internal_estimated_hours, internal_cost_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertTier = db.prepare(`
      INSERT INTO service_tiers (
        id, service_id, tier_key, name, tagline, price, billing_cycle,
        delivery_days_min, delivery_days_max, revisions_included,
        requires_assessment, assessment_note, is_recommended
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertDel = db.prepare(`
      INSERT INTO deliverables (id, service_id, tier_key, title, description, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const insertAo = db.prepare(`
      INSERT INTO add_ons (
        id, service_id, name, description, price, billing_cycle,
        supports_quantity, unit_label, max_quantity, requires_assessment,
        is_external_expense, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const svc of INITIAL_SEED_CATALOGUE.services) {
      insertSvc.run(
        svc.id,
        svc.categoryId,
        svc.phaseNumber,
        svc.slug,
        svc.name,
        svc.shortDescription,
        svc.detailedDescription,
        svc.whoNeedsThis,
        svc.billingCycle,
        svc.supportsMultipleQuantity ? 1 : 0,
        svc.quantityUnitLabel ?? null,
        svc.maxQuantity,
        svc.isActive ? 1 : 0,
        svc.isIllustrativePricing ? 1 : 0,
        svc.sortOrder,
        svc.phaseNumber * 10, // private internal estimation hours (never exposed publicly)
        "Internal baseline effort estimate — private to studio admin"
      );

      for (const t of svc.tiers) {
        insertTier.run(
          t.id,
          svc.id,
          t.tierKey,
          t.name,
          t.tagline,
          t.price,
          t.billingCycle,
          t.deliveryDaysMin,
          t.deliveryDaysMax,
          t.revisionsIncluded,
          t.requiresAssessment ? 1 : 0,
          t.assessmentNote ?? null,
          t.isRecommended ? 1 : 0
        );
      }

      for (const d of svc.deliverables) {
        insertDel.run(
          d.id,
          svc.id,
          d.tierKey,
          d.title,
          d.description ?? null,
          d.sortOrder
        );
      }

      for (const ao of svc.addOns) {
        insertAo.run(
          ao.id,
          svc.id,
          ao.name,
          ao.description,
          ao.price,
          ao.billingCycle,
          ao.supportsQuantity ? 1 : 0,
          ao.unitLabel ?? null,
          ao.maxQuantity,
          ao.requiresAssessment ? 1 : 0,
          ao.isExternalExpense ? 1 : 0,
          ao.isActive ? 1 : 0
        );
      }
    }

    const insertDep = db.prepare(`
      INSERT INTO dependencies (id, source_service_id, target_service_id, type, reason, min_target_tier)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const dep of INITIAL_SEED_CATALOGUE.dependencies) {
      insertDep.run(
        dep.id,
        dep.sourceServiceId,
        dep.targetServiceId,
        dep.type,
        dep.reason,
        dep.minTargetTier ?? null
      );
    }

    const insertPkg = db.prepare(`
      INSERT INTO curated_packages (
        id, slug, name, subtitle, best_for, estimated_timeline, items_json, sort_order, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const pkg of INITIAL_SEED_CATALOGUE.packages) {
      insertPkg.run(
        pkg.id,
        pkg.slug,
        pkg.name,
        pkg.subtitle,
        pkg.bestFor,
        pkg.estimatedTimeline,
        JSON.stringify(pkg.items),
        pkg.sortOrder,
        pkg.isActive ? 1 : 0
      );
    }

    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

/**
 * Fetches the public customer-facing catalogue (strictly omitting internal costing fields).
 */
export function getPublicCatalogue(
  db: DatabaseSync = getDb(),
  includeInactive = false
): CataloguePayload {
  ensureAdditionalRevisionOptions(db);
  const settingsRow = db
    .prepare("SELECT payload_json FROM studio_settings WHERE id = 1")
    .get() as { payload_json: string } | undefined;

  const settings: StudioSettings = settingsRow
    ? JSON.parse(settingsRow.payload_json)
    : INITIAL_SEED_CATALOGUE.settings;

  const catQuery = includeInactive
    ? "SELECT * FROM service_categories ORDER BY sort_order ASC"
    : "SELECT * FROM service_categories WHERE is_active = 1 ORDER BY sort_order ASC";
  const catRows = db.prepare(catQuery).all() as Array<Record<string, unknown>>;

  const categories: ServiceCategory[] = catRows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description),
    sortOrder: Number(r.sort_order),
    iconName: String(r.icon_name),
    isActive: Boolean(r.is_active),
  }));

  const svcQuery = includeInactive
    ? "SELECT * FROM services ORDER BY phase_number ASC, sort_order ASC"
    : "SELECT * FROM services WHERE is_active = 1 ORDER BY phase_number ASC, sort_order ASC";
  const svcRows = db.prepare(svcQuery).all() as Array<Record<string, unknown>>;

  const allTierRows = db
    .prepare("SELECT * FROM service_tiers")
    .all() as Array<Record<string, unknown>>;
  const allDelRows = db
    .prepare("SELECT * FROM deliverables ORDER BY sort_order ASC")
    .all() as Array<Record<string, unknown>>;
  const aoQuery = includeInactive
    ? "SELECT * FROM add_ons"
    : "SELECT * FROM add_ons WHERE is_active = 1";
  const allAoRows = db.prepare(aoQuery).all() as Array<Record<string, unknown>>;

  const tierOrder: Record<string, number> = { basic: 1, standard: 2, advanced: 3 };

  const services: ServiceWithDetails[] = svcRows.map((r) => {
    const svcId = String(r.id);

    const tiers: ServiceTier[] = allTierRows
      .filter((t) => String(t.service_id) === svcId)
      .sort(
        (a, b) =>
          (tierOrder[String(a.tier_key)] ?? 99) -
          (tierOrder[String(b.tier_key)] ?? 99)
      )
      .map((t) => ({
        id: String(t.id),
        serviceId: svcId,
        tierKey: String(t.tier_key) as TierKey,
        name: String(t.name),
        tagline: String(t.tagline),
        price: Number(t.price),
        billingCycle: String(t.billing_cycle) as BillingCycle,
        deliveryDaysMin: Number(t.delivery_days_min),
        deliveryDaysMax: Number(t.delivery_days_max),
        revisionsIncluded: Number(t.revisions_included),
        requiresAssessment: Boolean(t.requires_assessment),
        assessmentNote: t.assessment_note ? String(t.assessment_note) : undefined,
        isRecommended: Boolean(t.is_recommended),
      }));

    const deliverables: Deliverable[] = allDelRows
      .filter((d) => String(d.service_id) === svcId)
      .map((d) => ({
        id: String(d.id),
        serviceId: svcId,
        tierKey: String(d.tier_key) as TierKey | "all",
        title: String(d.title),
        description: d.description ? String(d.description) : undefined,
        sortOrder: Number(d.sort_order),
      }));

    const addOns: AddOn[] = allAoRows
      .filter((ao) => String(ao.service_id) === svcId)
      .map((ao) => ({
        id: String(ao.id),
        serviceId: svcId,
        name: String(ao.name),
        description: String(ao.description),
        price: Number(ao.price),
        billingCycle: String(ao.billing_cycle) as BillingCycle,
        supportsQuantity: Boolean(ao.supports_quantity),
        unitLabel: ao.unit_label ? String(ao.unit_label) : undefined,
        maxQuantity: Number(ao.max_quantity),
        requiresAssessment: Boolean(ao.requires_assessment),
        isExternalExpense: Boolean(ao.is_external_expense),
        isActive: Boolean(ao.is_active),
      }));

    return {
      id: svcId,
      categoryId: String(r.category_id),
      phaseNumber: Number(r.phase_number),
      slug: String(r.slug),
      name: String(r.name),
      shortDescription: String(r.short_description),
      detailedDescription: String(r.detailed_description),
      whoNeedsThis: String(r.who_needs_this),
      billingCycle: String(r.billing_cycle) as BillingCycle,
      supportsMultipleQuantity: Boolean(r.supports_multiple_quantity),
      quantityUnitLabel: r.quantity_unit_label
        ? String(r.quantity_unit_label)
        : undefined,
      maxQuantity: Number(r.max_quantity),
      isActive: Boolean(r.is_active),
      isIllustrativePricing: Boolean(r.is_illustrative_pricing),
      sortOrder: Number(r.sort_order),
      tiers,
      deliverables,
      addOns,
    };
  });

  const depRows = db
    .prepare("SELECT * FROM dependencies")
    .all() as Array<Record<string, unknown>>;
  const dependencies: DependencyRule[] = depRows.map((d) => ({
    id: String(d.id),
    sourceServiceId: String(d.source_service_id),
    targetServiceId: String(d.target_service_id),
    type: String(d.type) as DependencyType,
    reason: String(d.reason),
    minTargetTier: d.min_target_tier
      ? (String(d.min_target_tier) as TierKey)
      : undefined,
  }));

  const pkgQuery = includeInactive
    ? "SELECT * FROM curated_packages ORDER BY sort_order ASC"
    : "SELECT * FROM curated_packages WHERE is_active = 1 ORDER BY sort_order ASC";
  const pkgRows = db.prepare(pkgQuery).all() as Array<Record<string, unknown>>;
  const packages: CuratedPackage[] = pkgRows.map((p) => ({
    id: String(p.id),
    slug: String(p.slug),
    name: String(p.name),
    subtitle: String(p.subtitle),
    bestFor: String(p.best_for),
    estimatedTimeline: String(p.estimated_timeline),
    items: JSON.parse(String(p.items_json)),
    sortOrder: Number(p.sort_order),
    isActive: Boolean(p.is_active),
  }));

  return {
    settings,
    categories,
    services,
    dependencies,
    packages,
  };
}

/**
 * Admin-only service metadata (includes internal hours & cost notes that never go to storefront).
 */
export interface AdminInternalServiceMeta {
  serviceId: string;
  internalEstimatedHours: number | null;
  internalCostNotes: string | null;
}

export function getAdminInternalMeta(
  db: DatabaseSync = getDb()
): Record<string, AdminInternalServiceMeta> {
  const rows = db
    .prepare(
      "SELECT id, internal_estimated_hours, internal_cost_notes FROM services"
    )
    .all() as Array<Record<string, unknown>>;

  const map: Record<string, AdminInternalServiceMeta> = {};
  for (const r of rows) {
    const id = String(r.id);
    map[id] = {
      serviceId: id,
      internalEstimatedHours:
        r.internal_estimated_hours !== null
          ? Number(r.internal_estimated_hours)
          : null,
      internalCostNotes: r.internal_cost_notes
        ? String(r.internal_cost_notes)
        : null,
    };
  }
  return map;
}

/**
 * Creates a stored quotation with immutable price snapshots and initial revision record.
 */
export function createQuotationRecord(
  params: {
    customer: CustomerDetailsInput;
    selections: SelectedServiceConfig[];
    pricingSnapshot: PricingBreakdown;
  },
  db: DatabaseSync = getDb()
): StoredQuotation {
  const now = new Date().toISOString();
  const customerId = `cust-${crypto.randomUUID()}`;
  const quotationId = `quot-${crypto.randomUUID()}`;

  db.exec("BEGIN TRANSACTION;");
  try {
    const referenceNumber = generateReferenceNumber();

    db.prepare(
      `INSERT INTO customers (id, customer_name, business_name, phone, email, project_type, location, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      customerId,
      params.customer.customerName.trim(),
      params.customer.businessName?.trim() || null,
      params.customer.phone.trim(),
      params.customer.email?.trim() || null,
      params.customer.projectType.trim(),
      params.customer.location.trim(),
      now
    );

    db.prepare(
      `INSERT INTO quotations (
        id, reference_number, status, customer_id, additional_requirements,
        selections_json, pricing_snapshot_json, created_at, updated_at
      ) VALUES (?, ?, 'submitted', ?, ?, ?, ?, ?, ?)`
    ).run(
      quotationId,
      referenceNumber,
      customerId,
      params.customer.additionalRequirements?.trim() || null,
      JSON.stringify(params.selections),
      JSON.stringify(params.pricingSnapshot),
      now,
      now
    );

    const insertItem = db.prepare(
      `INSERT INTO quotation_items (
        id, quotation_id, service_id, service_name, tier_key, tier_name,
        unit_price, quantity, item_one_time_total, item_recurring_monthly_total, snapshot_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const item of params.pricingSnapshot.items) {
      insertItem.run(
        `qi-${crypto.randomUUID()}`,
        quotationId,
        item.serviceId,
        item.serviceName,
        item.tierKey,
        item.tierName,
        item.unitTierPrice,
        item.quantity,
        item.itemOneTimeTotal,
        item.itemRecurringMonthlyTotal,
        JSON.stringify(item)
      );
    }

    db.prepare(
      `INSERT INTO quotation_revisions (
        id, quotation_id, version_number, changed_by, change_summary,
        status_at_snapshot, pricing_snapshot_json, created_at
      ) VALUES (?, ?, 1, 'customer', 'Initial customer quotation request submitted', 'submitted', ?, ?)`
    ).run(
      `rev-${crypto.randomUUID()}`,
      quotationId,
      JSON.stringify(params.pricingSnapshot),
      now
    );

    db.exec("COMMIT;");

    return getQuotationByReference(referenceNumber, db)!;
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function getQuotationByReference(
  referenceNumber: string,
  db: DatabaseSync = getDb()
): StoredQuotation | null {
  const row = db
    .prepare(
      `SELECT q.*, c.customer_name, c.business_name, c.phone, c.email, c.project_type, c.location
       FROM quotations q
       JOIN customers c ON c.id = q.customer_id
       WHERE q.reference_number = ?`
    )
    .get(referenceNumber) as Record<string, unknown> | undefined;

  if (!row) return null;
  return hydrateQuotationRow(row, db);
}

export function getQuotationById(
  id: string,
  db: DatabaseSync = getDb()
): StoredQuotation | null {
  const row = db
    .prepare(
      `SELECT q.*, c.customer_name, c.business_name, c.phone, c.email, c.project_type, c.location
       FROM quotations q
       JOIN customers c ON c.id = q.customer_id
       WHERE q.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;

  if (!row) return null;
  return hydrateQuotationRow(row, db);
}

export function listAllQuotations(
  db: DatabaseSync = getDb()
): StoredQuotation[] {
  const rows = db
    .prepare(
      `SELECT q.*, c.customer_name, c.business_name, c.phone, c.email, c.project_type, c.location
       FROM quotations q
       JOIN customers c ON c.id = q.customer_id
       ORDER BY q.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => hydrateQuotationRow(r, db));
}

function hydrateQuotationRow(
  row: Record<string, unknown>,
  db: DatabaseSync
): StoredQuotation {
  const quotationId = String(row.id);

  const revRows = db
    .prepare(
      "SELECT * FROM quotation_revisions WHERE quotation_id = ? ORDER BY version_number DESC"
    )
    .all(quotationId) as Array<Record<string, unknown>>;

  const revisions: QuotationRevisionRecord[] = revRows.map((rev) => ({
    id: String(rev.id),
    quotationId,
    versionNumber: Number(rev.version_number),
    changedBy: String(rev.changed_by) as "customer" | "admin",
    changeSummary: String(rev.change_summary),
    statusAtSnapshot: String(rev.status_at_snapshot) as QuotationStatus,
    pricingSnapshot: JSON.parse(String(rev.pricing_snapshot_json)),
    adminNotes: rev.admin_notes ? String(rev.admin_notes) : undefined,
    createdAt: String(rev.created_at),
  }));

  const fbRow = db
    .prepare("SELECT * FROM quotation_feedback WHERE quotation_id = ?")
    .get(quotationId) as Record<string, unknown> | undefined;

  const feedback: QuotationFeedback | null = fbRow
    ? {
        id: String(fbRow.id),
        quotationId,
        easeRating: String(fbRow.ease_rating) as QuotationFeedback["easeRating"],
        comment: fbRow.comment ? String(fbRow.comment) : undefined,
        createdAt: String(fbRow.created_at),
      }
    : null;

  return {
    id: quotationId,
    referenceNumber: String(row.reference_number),
    status: String(row.status) as QuotationStatus,
    customer: {
      id: String(row.customer_id),
      customerName: String(row.customer_name),
      businessName: row.business_name ? String(row.business_name) : undefined,
      phone: String(row.phone),
      email: row.email ? String(row.email) : undefined,
      projectType: String(row.project_type),
      location: String(row.location),
      additionalRequirements: row.additional_requirements
        ? String(row.additional_requirements)
        : undefined,
    },
    selections: JSON.parse(String(row.selections_json)),
    pricingSnapshot: JSON.parse(String(row.pricing_snapshot_json)),
    adminConfirmedTotal:
      row.admin_confirmed_total !== null && row.admin_confirmed_total !== undefined
        ? Number(row.admin_confirmed_total)
        : null,
    adminTimelineNote: row.admin_timeline_note
      ? String(row.admin_timeline_note)
      : undefined,
    adminPaymentMilestones: row.admin_payment_milestones
      ? String(row.admin_payment_milestones)
      : undefined,
    adminScopeExclusions: row.admin_scope_exclusions
      ? String(row.admin_scope_exclusions)
      : undefined,
    adminInternalNotes: row.admin_internal_notes
      ? String(row.admin_internal_notes)
      : undefined,
    feedback,
    revisions,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

/**
 * Updates quotation status, commercial review notes, or confirmed formal pricing,
 * and records an immutable revision entry.
 */
export function updateQuotationAdminReview(
  quotationId: string,
  updates: {
    status: QuotationStatus;
    adminConfirmedTotal?: number | null;
    adminTimelineNote?: string;
    adminPaymentMilestones?: string;
    adminScopeExclusions?: string;
    adminInternalNotes?: string;
    changeSummary?: string;
  },
  db: DatabaseSync = getDb()
): StoredQuotation | null {
  const existing = getQuotationById(quotationId, db);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextVersion =
    (existing.revisions[0]?.versionNumber ?? 1) + 1;

  const summaryParts: string[] = [];
  if (updates.status !== existing.status) {
    summaryParts.push(`Status changed from ${existing.status} to ${updates.status}`);
  }
  if (
    updates.adminConfirmedTotal !== undefined &&
    updates.adminConfirmedTotal !== existing.adminConfirmedTotal
  ) {
    summaryParts.push(
      updates.adminConfirmedTotal !== null
        ? `Confirmed proposal total set to ₹${updates.adminConfirmedTotal.toLocaleString("en-IN")}`
        : "Cleared confirmed proposal total override"
    );
  }
  const changeSummary =
    updates.changeSummary?.trim() ||
    summaryParts.join("; ") ||
    "Updated commercial review details";

  db.exec("BEGIN TRANSACTION;");
  try {
    db.prepare(
      `UPDATE quotations
       SET status = ?,
           admin_confirmed_total = ?,
           admin_timeline_note = ?,
           admin_payment_milestones = ?,
           admin_scope_exclusions = ?,
           admin_internal_notes = ?,
           updated_at = ?
       WHERE id = ?`
    ).run(
      updates.status,
      updates.adminConfirmedTotal ?? null,
      updates.adminTimelineNote?.trim() || null,
      updates.adminPaymentMilestones?.trim() || null,
      updates.adminScopeExclusions?.trim() || null,
      updates.adminInternalNotes?.trim() || null,
      now,
      quotationId
    );

    db.prepare(
      `INSERT INTO quotation_revisions (
        id, quotation_id, version_number, changed_by, change_summary,
        status_at_snapshot, pricing_snapshot_json, admin_notes, created_at
      ) VALUES (?, ?, ?, 'admin', ?, ?, ?, ?, ?)`
    ).run(
      `rev-${crypto.randomUUID()}`,
      quotationId,
      nextVersion,
      changeSummary,
      updates.status,
      JSON.stringify(existing.pricingSnapshot),
      updates.adminInternalNotes?.trim() || null,
      now
    );

    db.exec("COMMIT;");
    return getQuotationById(quotationId, db);
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function saveQuotationFeedback(
  referenceNumber: string,
  easeRating: QuotationFeedback["easeRating"],
  comment?: string,
  db: DatabaseSync = getDb()
): QuotationFeedback | null {
  const quotation = getQuotationByReference(referenceNumber, db);
  if (!quotation) return null;

  const now = new Date().toISOString();
  const id = `fb-${crypto.randomUUID()}`;

  db.prepare(
    `INSERT INTO quotation_feedback (id, quotation_id, ease_rating, comment, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(quotation_id) DO UPDATE SET
       ease_rating = excluded.ease_rating,
       comment = excluded.comment,
       created_at = excluded.created_at`
  ).run(id, quotation.id, easeRating, comment?.trim() || null, now);

  return getQuotationByReference(referenceNumber, db)?.feedback ?? null;
}

export function updateStudioSettings(
  settings: StudioSettings,
  db: DatabaseSync = getDb()
): StudioSettings {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO studio_settings (id, payload_json, updated_at)
     VALUES (1, ?, ?)
     ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
  ).run(JSON.stringify(settings), now);
  return settings;
}

/**
 * Updates a service, its tiers, deliverables, add-ons, and private internal estimation metadata.
 * Never mutates previously stored quotation snapshots.
 */
export function upsertServiceFromAdmin(
  payload: {
    service: ServiceWithDetails;
    internalEstimatedHours?: number | null;
    internalCostNotes?: string | null;
  },
  db: DatabaseSync = getDb()
): ServiceWithDetails {
  const { service } = payload;
  db.exec("BEGIN TRANSACTION;");
  try {
    db.prepare(
      `INSERT INTO services (
        id, category_id, phase_number, slug, name, short_description,
        detailed_description, who_needs_this, billing_cycle,
        supports_multiple_quantity, quantity_unit_label, max_quantity,
        is_active, is_illustrative_pricing, sort_order,
        internal_estimated_hours, internal_cost_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        category_id = excluded.category_id,
        phase_number = excluded.phase_number,
        slug = excluded.slug,
        name = excluded.name,
        short_description = excluded.short_description,
        detailed_description = excluded.detailed_description,
        who_needs_this = excluded.who_needs_this,
        billing_cycle = excluded.billing_cycle,
        supports_multiple_quantity = excluded.supports_multiple_quantity,
        quantity_unit_label = excluded.quantity_unit_label,
        max_quantity = excluded.max_quantity,
        is_active = excluded.is_active,
        is_illustrative_pricing = excluded.is_illustrative_pricing,
        sort_order = excluded.sort_order,
        internal_estimated_hours = COALESCE(excluded.internal_estimated_hours, services.internal_estimated_hours),
        internal_cost_notes = COALESCE(excluded.internal_cost_notes, services.internal_cost_notes)`
    ).run(
      service.id,
      service.categoryId,
      service.phaseNumber,
      service.slug,
      service.name,
      service.shortDescription,
      service.detailedDescription,
      service.whoNeedsThis,
      service.billingCycle,
      service.supportsMultipleQuantity ? 1 : 0,
      service.quantityUnitLabel ?? null,
      service.maxQuantity,
      service.isActive ? 1 : 0,
      service.isIllustrativePricing ? 1 : 0,
      service.sortOrder,
      payload.internalEstimatedHours ?? null,
      payload.internalCostNotes ?? null
    );

    // Replace tiers
    db.prepare("DELETE FROM service_tiers WHERE service_id = ?").run(service.id);
    const insertTier = db.prepare(`
      INSERT INTO service_tiers (
        id, service_id, tier_key, name, tagline, price, billing_cycle,
        delivery_days_min, delivery_days_max, revisions_included,
        requires_assessment, assessment_note, is_recommended
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of service.tiers) {
      insertTier.run(
        t.id || `tier-${crypto.randomUUID()}`,
        service.id,
        t.tierKey,
        t.name,
        t.tagline,
        Math.max(0, Math.round(t.price)),
        t.billingCycle,
        Math.max(0, Math.round(t.deliveryDaysMin)),
        Math.max(0, Math.round(t.deliveryDaysMax)),
        Math.max(0, Math.round(t.revisionsIncluded)),
        t.requiresAssessment ? 1 : 0,
        t.assessmentNote ?? null,
        t.isRecommended ? 1 : 0
      );
    }

    // Replace deliverables
    db.prepare("DELETE FROM deliverables WHERE service_id = ?").run(service.id);
    const insertDel = db.prepare(`
      INSERT INTO deliverables (id, service_id, tier_key, title, description, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    service.deliverables.forEach((d, idx) => {
      if (!d.title.trim()) return;
      insertDel.run(
        d.id || `del-${crypto.randomUUID()}`,
        service.id,
        d.tierKey,
        d.title.trim(),
        d.description?.trim() || null,
        d.sortOrder ?? idx + 1
      );
    });

    // Replace add-ons
    db.prepare("DELETE FROM add_ons WHERE service_id = ?").run(service.id);
    const insertAo = db.prepare(`
      INSERT INTO add_ons (
        id, service_id, name, description, price, billing_cycle,
        supports_quantity, unit_label, max_quantity, requires_assessment,
        is_external_expense, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ao of service.addOns) {
      if (!ao.name.trim()) continue;
      insertAo.run(
        ao.id || `ao-${crypto.randomUUID()}`,
        service.id,
        ao.name.trim(),
        ao.description.trim(),
        Math.max(0, Math.round(ao.price)),
        ao.billingCycle,
        ao.supportsQuantity ? 1 : 0,
        ao.unitLabel?.trim() || null,
        Math.max(1, Math.round(ao.maxQuantity || 1)),
        ao.requiresAssessment ? 1 : 0,
        ao.isExternalExpense ? 1 : 0,
        ao.isActive ? 1 : 0
      );
    }

    db.exec("COMMIT;");
    const updatedCatalogue = getPublicCatalogue(db, true);
    return updatedCatalogue.services.find((s) => s.id === service.id)!;
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

export function upsertDependencyRule(
  rule: DependencyRule,
  db: DatabaseSync = getDb()
): DependencyRule[] {
  const id = rule.id || `dep-${crypto.randomUUID()}`;
  db.prepare(
    `INSERT INTO dependencies (id, source_service_id, target_service_id, type, reason, min_target_tier)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       source_service_id = excluded.source_service_id,
       target_service_id = excluded.target_service_id,
       type = excluded.type,
       reason = excluded.reason,
       min_target_tier = excluded.min_target_tier`
  ).run(
    id,
    rule.sourceServiceId,
    rule.targetServiceId,
    rule.type,
    rule.reason.trim(),
    rule.minTargetTier ?? null
  );
  return getPublicCatalogue(db, true).dependencies;
}

export function deleteDependencyRule(
  id: string,
  db: DatabaseSync = getDb()
): DependencyRule[] {
  db.prepare("DELETE FROM dependencies WHERE id = ?").run(id);
  return getPublicCatalogue(db, true).dependencies;
}

export function recordAnalyticsEvent(
  event: {
    eventType: AnalyticsEventType;
    serviceId?: string;
    tierKey?: string;
    packageId?: string;
    quotationId?: string;
  },
  db: DatabaseSync = getDb()
) {
  db.prepare(
    `INSERT INTO analytics_events (id, event_type, service_id, tier_key, package_id, quotation_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    `evt-${crypto.randomUUID()}`,
    event.eventType,
    event.serviceId ?? null,
    event.tierKey ?? null,
    event.packageId ?? null,
    event.quotationId ?? null,
    new Date().toISOString()
  );
}

export function getAnalyticsSummary(
  db: DatabaseSync = getDb()
): AnalyticsSummary {
  const catalogue = getPublicCatalogue(db, true);
  const quotations = listAllQuotations(db);

  const viewsRow = db
    .prepare(
      "SELECT COUNT(*) as cnt FROM analytics_events WHERE event_type = 'catalogue_view'"
    )
    .get() as { cnt: number };

  const totalCatalogueViews = Number(viewsRow.cnt || 0);
  const totalSubmissions = quotations.length;
  const conversionRatePercent =
    totalCatalogueViews > 0
      ? Math.min(100, Math.round((totalSubmissions / totalCatalogueViews) * 1000) / 10)
      : totalSubmissions > 0
      ? 100
      : 0;

  const averageQuotationValue =
    totalSubmissions > 0
      ? Math.round(
          quotations.reduce(
            (sum, q) => sum + q.pricingSnapshot.oneTimeTotalWithTax,
            0
          ) / totalSubmissions
        )
      : 0;

  const totalUnderReviewCount = quotations.filter(
    (q) => q.status === "under_review" || q.status === "submitted"
  ).length;
  const totalApprovedCount = quotations.filter(
    (q) => q.status === "approved"
  ).length;

  const evtRows = db
    .prepare("SELECT event_type, service_id, tier_key FROM analytics_events")
    .all() as Array<Record<string, unknown>>;

  const tierPopularity: Record<TierKey, number> = {
    basic: 0,
    standard: 0,
    advanced: 0,
  };

  const submittedServiceCounts = new Map<string, number>();
  for (const q of quotations) {
    for (const item of q.pricingSnapshot.items) {
      submittedServiceCounts.set(
        item.serviceId,
        (submittedServiceCounts.get(item.serviceId) ?? 0) + 1
      );
      if (item.tierKey in tierPopularity) {
        tierPopularity[item.tierKey] += 1;
      }
    }
  }

  const serviceMetrics = catalogue.services.map((svc) => {
    const svcEvents = evtRows.filter((e) => String(e.service_id) === svc.id);
    return {
      serviceId: svc.id,
      serviceName: svc.name,
      detailViews: svcEvents.filter(
        (e) => e.event_type === "service_detail_open"
      ).length,
      selections: svcEvents.filter((e) => e.event_type === "service_select")
        .length,
      removals: svcEvents.filter((e) => e.event_type === "service_remove")
        .length,
      submittedCount: submittedServiceCounts.get(svc.id) ?? 0,
    };
  });

  const feedbackRows = db
    .prepare(
      `SELECT f.ease_rating, f.comment, f.created_at, q.reference_number
       FROM quotation_feedback f
       JOIN quotations q ON q.id = f.quotation_id
       ORDER BY f.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  return {
    totalCatalogueViews,
    totalSubmissions,
    conversionRatePercent,
    averageQuotationValue,
    totalUnderReviewCount,
    totalApprovedCount,
    serviceMetrics,
    tierPopularity,
    feedbackSummary: {
      totalResponses: feedbackRows.length,
      veryEasyCount: feedbackRows.filter((f) => f.ease_rating === "very_easy")
        .length,
      mostlyClearCount: feedbackRows.filter(
        (f) => f.ease_rating === "mostly_clear"
      ).length,
      neededHelpCount: feedbackRows.filter(
        (f) => f.ease_rating === "needed_help"
      ).length,
      recentComments: feedbackRows
        .filter((f) => f.comment)
        .slice(0, 10)
        .map((f) => ({
          referenceNumber: String(f.reference_number),
          easeRating: String(f.ease_rating),
          comment: String(f.comment),
          createdAt: String(f.created_at),
        })),
    },
  };
}
