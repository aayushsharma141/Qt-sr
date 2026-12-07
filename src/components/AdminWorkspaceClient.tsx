"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Check,
  ExternalLink,
  FileSpreadsheet,
  GitBranch,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Plus,
  Save,
  Settings,
  Trash2,
} from "lucide-react";
import {
  AddOn,
  AnalyticsSummary,
  CataloguePayload,
  Deliverable,
  DependencyRule,
  QuotationStatus,
  ServiceWithDetails,
  StoredQuotation,
  StudioSettings,
  TierKey,
} from "@/lib/types";
import { cn, formatINR } from "@/lib/format";

interface AdminInternalServiceMeta {
  serviceId: string;
  internalEstimatedHours: number | null;
  internalCostNotes: string | null;
}

type AdminTab = "quotations" | "catalogue" | "dependencies" | "settings" | "analytics";

export function AdminWorkspaceClient({
  initialAuthenticated,
}: {
  initialAuthenticated: boolean;
}) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("quotations");
  const [loadingData, setLoadingData] = useState(false);
  const [catalogue, setCatalogue] = useState<CataloguePayload | null>(null);
  const [internalMeta, setInternalMeta] = useState<
    Record<string, AdminInternalServiceMeta>
  >({});
  const [quotations, setQuotations] = useState<StoredQuotation[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setBannerNotice(msg);
    setTimeout(() => {
      setBannerNotice((c) => (c === msg ? null : c));
    }, 3000);
  };

  const fetchWorkspace = async () => {
    setLoadingData(true);
    try {
      const res = await fetch("/api/admin/workspace");
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      setCatalogue(data.catalogue);
      setInternalMeta(data.internalMeta || {});
      setQuotations(data.quotations || []);
      setAnalytics(data.analytics || null);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (authenticated) {
      fetchWorkspace();
    }
  }, [authenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoadingAuth(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || "Invalid passcode");
        return;
      }
      setPasscode("");
      setAuthenticated(true);
    } finally {
      setLoadingAuth(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
  };

  if (!authenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F8F6] px-4">
        <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-950 text-white">
              <KeyRound className="h-5 w-5" />
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to storefront
            </Link>
          </div>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-stone-950">
            Studio Admin Workspace
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            Enter your studio passcode to manage quotation enquiries, service
            tiers, commercial rules, and private estimation notes.
          </p>

          <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-950">
            <strong>Dev Environment Passcode:</strong>{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono font-semibold">
              studio2026
            </code>{" "}
            (configurable via <code>ADMIN_PASSCODE</code>)
          </div>

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            {authError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {authError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-700">
                Admin Passcode
              </label>
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter passcode..."
                className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-indigo-900 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loadingAuth}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-950 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-900"
            >
              {loadingAuth ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              <span>Unlock Admin Workspace</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F8F6]">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <span className="rounded-lg bg-stone-950 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white">
              Admin
            </span>
            <span className="text-sm font-semibold text-stone-900">
              {catalogue?.settings.studioName || "Service Commerce Engine"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>View Storefront</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {[
            {
              id: "quotations",
              label: `Quotations (${quotations.length})`,
              icon: FileSpreadsheet,
            },
            {
              id: "catalogue",
              label: `Services & Rates (${catalogue?.services.length ?? 0})`,
              icon: Layers,
            },
            {
              id: "dependencies",
              label: "Dependencies",
              icon: GitBranch,
            },
            {
              id: "settings",
              label: "Brand & Policies",
              icon: Settings,
            },
            {
              id: "analytics",
              label: "Analytics & Feedback",
              icon: BarChart3,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as AdminTab)}
                className={cn(
                  "flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition",
                  active
                    ? "border-indigo-950 text-indigo-950"
                    : "border-transparent text-stone-500 hover:text-stone-900"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {bannerNotice && (
        <div className="fixed top-20 right-4 z-50 flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          <Check className="h-4 w-4 text-emerald-400" />
          <span>{bannerNotice}</span>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {loadingData || !catalogue ? (
          <div className="flex items-center justify-center py-20 text-sm text-stone-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Loading studio workspace...
          </div>
        ) : (
          <>
            {activeTab === "quotations" && (
              <QuotationsAdminTab
                quotations={quotations}
                onQuotationUpdated={(updated) => {
                  setQuotations((prev) =>
                    prev.map((q) => (q.id === updated.id ? updated : q))
                  );
                  showNotice(
                    `Saved review for ${updated.referenceNumber} (${updated.status})`
                  );
                }}
              />
            )}

            {activeTab === "catalogue" && (
              <CatalogueAdminTab
                catalogue={catalogue}
                internalMeta={internalMeta}
                onServiceSaved={(updatedService, nextMeta) => {
                  setCatalogue((prev) => {
                    if (!prev) return prev;
                    const exists = prev.services.some(
                      (s) => s.id === updatedService.id
                    );
                    const nextServices = exists
                      ? prev.services.map((s) =>
                          s.id === updatedService.id ? updatedService : s
                        )
                      : [...prev.services, updatedService];
                    return { ...prev, services: nextServices };
                  });
                  setInternalMeta(nextMeta);
                  showNotice(
                    `Updated "${updatedService.name}" (existing quotation snapshots remain untouched)`
                  );
                }}
              />
            )}

            {activeTab === "dependencies" && (
              <DependenciesAdminTab
                catalogue={catalogue}
                onDependenciesChanged={(dependencies) => {
                  setCatalogue((prev) =>
                    prev ? { ...prev, dependencies } : prev
                  );
                  showNotice("Updated service dependency rules");
                }}
              />
            )}

            {activeTab === "settings" && (
              <SettingsAdminTab
                settings={catalogue.settings}
                onSettingsSaved={(settings) => {
                  setCatalogue((prev) => (prev ? { ...prev, settings } : prev));
                  showNotice("Saved studio brand & commercial policies");
                }}
              />
            )}

            {activeTab === "analytics" && analytics && (
              <AnalyticsAdminTab analytics={analytics} />
            )}
          </>
        )}
      </main>
    </div>
  );
}

/* ============================================================================
 * 1. QUOTATIONS REVIEW & LIFECYCLE MANAGEMENT TAB
 * ========================================================================== */
function QuotationsAdminTab({
  quotations,
  onQuotationUpdated,
}: {
  quotations: StoredQuotation[];
  onQuotationUpdated: (q: StoredQuotation) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    quotations[0]?.id ?? null
  );
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [saving, setSaving] = useState(false);

  const filtered = quotations.filter((q) =>
    statusFilter === "all" ? true : q.status === statusFilter
  );

  const activeQuote =
    quotations.find((q) => q.id === selectedId) || filtered[0] || null;

  const [status, setStatus] = useState<QuotationStatus>(
    activeQuote?.status || "submitted"
  );
  const [confirmedTotal, setConfirmedTotal] = useState<string>(
    activeQuote?.adminConfirmedTotal?.toString() ?? ""
  );
  const [timelineNote, setTimelineNote] = useState<string>(
    activeQuote?.adminTimelineNote ?? ""
  );
  const [milestones, setMilestones] = useState<string>(
    activeQuote?.adminPaymentMilestones ?? ""
  );
  const [exclusions, setExclusions] = useState<string>(
    activeQuote?.adminScopeExclusions ?? ""
  );
  const [internalNotes, setInternalNotes] = useState<string>(
    activeQuote?.adminInternalNotes ?? ""
  );

  useEffect(() => {
    if (!activeQuote) return;
    setStatus(activeQuote.status);
    setConfirmedTotal(
      activeQuote.adminConfirmedTotal !== null &&
        activeQuote.adminConfirmedTotal !== undefined
        ? String(activeQuote.adminConfirmedTotal)
        : ""
    );
    setTimelineNote(activeQuote.adminTimelineNote ?? "");
    setMilestones(activeQuote.adminPaymentMilestones ?? "");
    setExclusions(activeQuote.adminScopeExclusions ?? "");
    setInternalNotes(activeQuote.adminInternalNotes ?? "");
  }, [activeQuote]);

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuote) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/quotations/${activeQuote.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          adminConfirmedTotal:
            confirmedTotal.trim() === "" ? null : Number(confirmedTotal),
          adminTimelineNote: timelineNote,
          adminPaymentMilestones: milestones,
          adminScopeExclusions: exclusions,
          adminInternalNotes: internalNotes,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        onQuotationUpdated(data.quotation);
      }
    } finally {
      setSaving(false);
    }
  };

  if (quotations.length === 0) {
    return (
      <div className="rounded-3xl border border-stone-200 bg-white p-12 text-center">
        <h2 className="text-lg font-semibold text-stone-900">
          No customer quotations submitted yet
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          Submitted configurations from the storefront will appear here with
          locked price snapshots and customer requirements.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left List */}
      <div className="lg:col-span-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Enquiries ({filtered.length})
          </span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs"
          >
            <option value="all">All statuses</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="expired">Expired</option>
          </select>
        </div>

        <div className="space-y-2">
          {filtered.map((q) => {
            const isSelected = activeQuote?.id === q.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setSelectedId(q.id)}
                className={cn(
                  "w-full rounded-2xl border p-4 text-left transition",
                  isSelected
                    ? "border-indigo-950 bg-white ring-1 ring-indigo-950/15"
                    : "border-stone-200 bg-white/80 hover:bg-white"
                )}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-indigo-950">
                    {q.referenceNumber}
                  </span>
                  <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-stone-700">
                    {q.status.replace("_", " ")}
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-semibold text-stone-900">
                  {q.customer.customerName}
                </div>
                <div className="text-xs text-stone-500">
                  {q.customer.location} · {q.pricingSnapshot.selectedCount}{" "}
                  phases
                </div>
                <div className="mt-2 text-sm font-bold text-stone-950">
                  {formatINR(q.pricingSnapshot.oneTimeTotalWithTax)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Detail & Formal Review Editor */}
      {activeQuote && (
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-3xl border border-stone-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-stone-950">
                    {activeQuote.customer.customerName}
                  </h2>
                  {activeQuote.customer.businessName && (
                    <span className="text-sm text-stone-500">
                      · {activeQuote.customer.businessName}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
                  <span>Phone: {activeQuote.customer.phone}</span>
                  {activeQuote.customer.email && (
                    <span>Email: {activeQuote.customer.email}</span>
                  )}
                  <span>Location: {activeQuote.customer.location}</span>
                  <span>Type: {activeQuote.customer.projectType}</span>
                </div>
              </div>

              <a
                href={`/quote/${encodeURIComponent(activeQuote.referenceNumber)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-indigo-950 hover:bg-stone-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Client Reference View
              </a>
            </div>

            {activeQuote.customer.additionalRequirements && (
              <div className="rounded-xl bg-stone-50 p-3.5 text-xs text-stone-700">
                <strong className="font-semibold text-stone-900">
                  Customer Requirements Note:{" "}
                </strong>
                {activeQuote.customer.additionalRequirements}
              </div>
            )}

            {/* Locked Price Snapshot Table */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Submitted Snapshot (Immutable against future rate card edits)
              </h3>
              <div className="mt-2 divide-y divide-stone-100 rounded-2xl border border-stone-200">
                {activeQuote.pricingSnapshot.items.map((item) => (
                  <div
                    key={item.serviceId}
                    className="flex items-start justify-between p-3.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-stone-900">
                        {item.serviceName}
                      </span>{" "}
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px]">
                        {item.tierName}
                      </span>
                      {item.requiresAssessment && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                          Requires assessment
                        </span>
                      )}
                      {item.clientNote && (
                        <p className="mt-1 text-stone-500">
                          Note: {item.clientNote}
                        </p>
                      )}
                      {item.addOnsSnapshot.length > 0 && (
                        <p className="mt-1 text-stone-500">
                          Add-ons:{" "}
                          {item.addOnsSnapshot
                            .map((a) => `${a.name} (${formatINR(a.lineTotal)})`)
                            .join(", ")}
                        </p>
                      )}
                    </div>
                    <div className="font-semibold text-stone-900">
                      {formatINR(item.baseTotal)}
                    </div>
                  </div>
                ))}
                <div className="bg-stone-50 p-3.5 text-xs flex justify-between font-bold text-stone-950">
                  <span>
                    Estimated One-Time Total (incl.{" "}
                    {activeQuote.pricingSnapshot.contingencyPercent}% buffer)
                  </span>
                  <span>
                    {formatINR(
                      activeQuote.pricingSnapshot.oneTimeTotalWithTax
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Commercial Approval & Scope Validation Form */}
            <form
              onSubmit={handleSaveReview}
              className="space-y-4 border-t border-stone-200 pt-5"
            >
              <h3 className="text-sm font-bold text-stone-950">
                Commercial Review & Proposal Approval
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Quotation Lifecycle Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as QuotationStatus)
                    }
                    className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="submitted">Submitted</option>
                    <option value="under_review">Under Review</option>
                    <option value="approved">Approved Proposal</option>
                    <option value="rejected">Declined / Rejected</option>
                    <option value="expired">Expired</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Confirmed Proposal Total (INR, optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={confirmedTotal}
                    onChange={(e) => setConfirmedTotal(e.target.value)}
                    placeholder={String(
                      activeQuote.pricingSnapshot.oneTimeTotalWithTax
                    )}
                    className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Confirmed Timeline (visible on client link)
                  </label>
                  <input
                    type="text"
                    value={timelineNote}
                    onChange={(e) => setTimelineNote(e.target.value)}
                    placeholder="e.g., 5 weeks from kickoff milestone"
                    className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Payment Milestones (visible on client link)
                  </label>
                  <input
                    type="text"
                    value={milestones}
                    onChange={(e) => setMilestones(e.target.value)}
                    placeholder="e.g., 40% Kickoff · 30% Design Sign-off · 30% Launch"
                    className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Scope Exclusions & Terms (visible on client link)
                </label>
                <input
                  type="text"
                  value={exclusions}
                  onChange={(e) => setExclusions(e.target.value)}
                  placeholder="e.g., Paid stock photography and cloud hosting billed at actuals."
                  className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-indigo-950">
                  Private Studio Internal Notes (NEVER shown to customer)
                </label>
                <textarea
                  rows={2}
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Internal margin notes, vendor risk, or discovery call observations..."
                  className="mt-1 w-full rounded-xl border border-indigo-200 bg-indigo-50/30 px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-950 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-900"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? "Saving..." : "Save Review & Log Revision"}</span>
              </button>
            </form>

            {/* Audit / Revision History */}
            <div className="border-t border-stone-100 pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Audit & Revision Trail ({activeQuote.revisions.length})
              </h4>
              <ul className="mt-2 space-y-1.5 text-xs text-stone-600">
                {activeQuote.revisions.map((rev) => (
                  <li key={rev.id} className="flex justify-between gap-2">
                    <span>
                      <strong>v{rev.versionNumber}</strong> ({rev.changedBy}):{" "}
                      {rev.changeSummary}
                    </span>
                    <span className="shrink-0 text-stone-400">
                      {new Date(rev.createdAt).toLocaleString("en-IN")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. CATALOGUE, TIERS, DELIVERABLES, ADD-ONS & PRIVATE COSTING TAB
 * ========================================================================== */
function CatalogueAdminTab({
  catalogue,
  internalMeta,
  onServiceSaved,
}: {
  catalogue: CataloguePayload;
  internalMeta: Record<string, AdminInternalServiceMeta>;
  onServiceSaved: (
    service: ServiceWithDetails,
    meta: Record<string, AdminInternalServiceMeta>
  ) => void;
}) {
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    catalogue.services[0]?.id ?? ""
  );
  const [draft, setDraft] = useState<ServiceWithDetails | null>(null);
  const [internalHours, setInternalHours] = useState<string>("");
  const [internalNotes, setInternalNotes] = useState<string>("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const found = catalogue.services.find((s) => s.id === selectedServiceId);
    if (found) {
      setDraft(structuredClone(found));
      const meta = internalMeta[found.id];
      setInternalHours(
        meta?.internalEstimatedHours !== null &&
          meta?.internalEstimatedHours !== undefined
          ? String(meta.internalEstimatedHours)
          : ""
      );
      setInternalNotes(meta?.internalCostNotes ?? "");
    }
  }, [selectedServiceId, catalogue.services, internalMeta]);

  const handleCreateNewPhase = () => {
    const nextPhase = catalogue.services.length + 1;
    const newId = `svc-custom-${Date.now()}`;
    const blank: ServiceWithDetails = {
      id: newId,
      categoryId: catalogue.categories[0]?.id ?? "cat-strategy",
      phaseNumber: nextPhase,
      slug: `custom-phase-${nextPhase}`,
      name: `New Service Phase ${nextPhase}`,
      shortDescription: "Customer-friendly summary of this service phase",
      detailedDescription:
        "Explain what business outcome this service achieves and how it works.",
      whoNeedsThis: "Businesses looking for this capability.",
      billingCycle: "one_time",
      supportsMultipleQuantity: false,
      maxQuantity: 1,
      isActive: true,
      isIllustrativePricing: true,
      sortOrder: nextPhase,
      tiers: [
        {
          id: `tier-${newId}-basic`,
          serviceId: newId,
          tierKey: "basic",
          name: "Basic",
          tagline: "Essential implementation",
          price: 3000,
          billingCycle: "one_time",
          deliveryDaysMin: 2,
          deliveryDaysMax: 4,
          revisionsIncluded: 1,
          requiresAssessment: false,
        },
        {
          id: `tier-${newId}-standard`,
          serviceId: newId,
          tierKey: "standard",
          name: "Standard",
          tagline: "Complete implementation",
          price: 7500,
          billingCycle: "one_time",
          deliveryDaysMin: 4,
          deliveryDaysMax: 7,
          revisionsIncluded: 2,
          requiresAssessment: false,
          isRecommended: true,
        },
        {
          id: `tier-${newId}-advanced`,
          serviceId: newId,
          tierKey: "advanced",
          name: "Advanced",
          tagline: "Bespoke complex implementation",
          price: 16000,
          billingCycle: "one_time",
          deliveryDaysMin: 7,
          deliveryDaysMax: 12,
          revisionsIncluded: 3,
          requiresAssessment: true,
        },
      ],
      deliverables: [
        {
          id: `del-${newId}-1`,
          serviceId: newId,
          tierKey: "basic",
          title: "Core deliverable item",
          sortOrder: 1,
        },
      ],
      addOns: [],
    };
    setDraft(blank);
    setSelectedServiceId(newId);
    setInternalHours("15");
    setInternalNotes("");
  };

  const saveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/workspace", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert_service",
          service: draft,
          internalEstimatedHours:
            internalHours.trim() === "" ? null : Number(internalHours),
          internalCostNotes: internalNotes,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        onServiceSaved(data.service, data.internalMeta);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Service Selector Sidebar */}
      <div className="lg:col-span-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Master Rate Card
          </span>
          <button
            type="button"
            onClick={handleCreateNewPhase}
            className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-950"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Service
          </button>
        </div>

        <div className="space-y-1.5">
          {catalogue.services.map((svc) => (
            <button
              key={svc.id}
              type="button"
              onClick={() => setSelectedServiceId(svc.id)}
              className={cn(
                "flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left text-xs transition",
                selectedServiceId === svc.id
                  ? "border-indigo-950 bg-white font-semibold text-stone-950 shadow-xs"
                  : "border-stone-200 bg-white/70 text-stone-700 hover:bg-white"
              )}
            >
              <span>
                Phase {svc.phaseNumber}: {svc.name}
                {!svc.isActive && (
                  <span className="ml-1.5 text-[10px] text-red-600">
                    (Hidden)
                  </span>
                )}
              </span>
              <span className="font-mono text-stone-500">
                {formatINR(svc.tiers[0]?.price ?? 0)}+
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Service Editor */}
      {draft && (
        <form
          onSubmit={saveService}
          className="lg:col-span-8 rounded-3xl border border-stone-200 bg-white p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <h2 className="text-lg font-bold text-stone-950">
              Edit Service: {draft.name}
            </h2>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700">
              <input
                type="checkbox"
                checked={draft.isActive}
                onChange={(e) =>
                  setDraft({ ...draft, isActive: e.target.checked })
                }
                className="rounded border-stone-300"
              />
              Published in customer catalogue
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700">
                Service Name
              </label>
              <input
                type="text"
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Category
              </label>
              <select
                value={draft.categoryId}
                onChange={(e) =>
                  setDraft({ ...draft, categoryId: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                {catalogue.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Phase Number
              </label>
              <input
                type="number"
                value={draft.phaseNumber}
                onChange={(e) =>
                  setDraft({ ...draft, phaseNumber: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700">
                Short Card Tagline
              </label>
              <input
                type="text"
                required
                value={draft.shortDescription}
                onChange={(e) =>
                  setDraft({ ...draft, shortDescription: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Detailed Customer Description
            </label>
            <textarea
              rows={2}
              value={draft.detailedDescription}
              onChange={(e) =>
                setDraft({ ...draft, detailedDescription: e.target.value })
              }
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          {/* 3 Tiers Pricing Editor */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-600">
              Configuration Tiers (INR)
            </h3>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {draft.tiers.map((tier, idx) => (
                <div
                  key={tier.tierKey}
                  className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5 space-y-2.5"
                >
                  <div className="font-semibold text-sm text-stone-900">
                    {tier.name}
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-500">
                      Price (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={tier.price}
                      onChange={(e) => {
                        const nextTiers = [...draft.tiers];
                        nextTiers[idx] = {
                          ...tier,
                          price: Number(e.target.value),
                        };
                        setDraft({ ...draft, tiers: nextTiers });
                      }}
                      className="mt-0.5 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-500">
                      Tagline
                    </label>
                    <input
                      type="text"
                      value={tier.tagline}
                      onChange={(e) => {
                        const nextTiers = [...draft.tiers];
                        nextTiers[idx] = { ...tier, tagline: e.target.value };
                        setDraft({ ...draft, tiers: nextTiers });
                      }}
                      className="mt-0.5 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] text-stone-700">
                    <input
                      type="checkbox"
                      checked={tier.requiresAssessment}
                      onChange={(e) => {
                        const nextTiers = [...draft.tiers];
                        nextTiers[idx] = {
                          ...tier,
                          requiresAssessment: e.target.checked,
                        };
                        setDraft({ ...draft, tiers: nextTiers });
                      }}
                    />
                    Requires assessment
                  </label>
                </div>
              ))}
            </div>
          </div>

          {/* Deliverables Editor */}
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                Included Deliverables ({draft.deliverables.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  const newDel: Deliverable = {
                    id: `del-${Date.now()}`,
                    serviceId: draft.id,
                    tierKey: "standard",
                    title: "",
                    sortOrder: draft.deliverables.length + 1,
                  };
                  setDraft({
                    ...draft,
                    deliverables: [...draft.deliverables, newDel],
                  });
                }}
                className="text-xs font-semibold text-indigo-900 hover:underline"
              >
                + Add Deliverable
              </button>
            </div>
            <div className="mt-2 space-y-2">
              {draft.deliverables.map((del, idx) => (
                <div key={del.id} className="flex items-center gap-2">
                  <select
                    value={del.tierKey}
                    onChange={(e) => {
                      const next = [...draft.deliverables];
                      next[idx] = {
                        ...del,
                        tierKey: e.target.value as TierKey | "all",
                      };
                      setDraft({ ...draft, deliverables: next });
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="basic">Basic+</option>
                    <option value="standard">Standard+</option>
                    <option value="advanced">Advanced only</option>
                  </select>
                  <input
                    type="text"
                    value={del.title}
                    onChange={(e) => {
                      const next = [...draft.deliverables];
                      next[idx] = { ...del, title: e.target.value };
                      setDraft({ ...draft, deliverables: next });
                    }}
                    placeholder="Deliverable description..."
                    className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        deliverables: draft.deliverables.filter(
                          (_, i) => i !== idx
                        ),
                      })
                    }
                    className="p-1 text-stone-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Add-ons Editor */}
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                Optional Add-Ons ({draft.addOns.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  const newAo: AddOn = {
                    id: `ao-${Date.now()}`,
                    serviceId: draft.id,
                    name: "",
                    description: "Optional enhancement",
                    price: 1500,
                    billingCycle: "one_time",
                    supportsQuantity: false,
                    maxQuantity: 1,
                    requiresAssessment: false,
                    isExternalExpense: false,
                    isActive: true,
                  };
                  setDraft({ ...draft, addOns: [...draft.addOns, newAo] });
                }}
                className="text-xs font-semibold text-indigo-900 hover:underline"
              >
                + Add Enhancement
              </button>
            </div>
            <div className="mt-2 space-y-2">
              {draft.addOns.map((ao, idx) => (
                <div
                  key={ao.id}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-stone-200 p-3 sm:grid-cols-12"
                >
                  <input
                    type="text"
                    value={ao.name}
                    onChange={(e) => {
                      const next = [...draft.addOns];
                      next[idx] = { ...ao, name: e.target.value };
                      setDraft({ ...draft, addOns: next });
                    }}
                    placeholder="Add-on title"
                    className="sm:col-span-5 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    value={ao.price}
                    onChange={(e) => {
                      const next = [...draft.addOns];
                      next[idx] = { ...ao, price: Number(e.target.value) };
                      setDraft({ ...draft, addOns: next });
                    }}
                    placeholder="Price INR"
                    className="sm:col-span-3 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                  />
                  <label className="sm:col-span-3 flex items-center gap-1.5 text-[11px] text-stone-600">
                    <input
                      type="checkbox"
                      checked={ao.isExternalExpense}
                      onChange={(e) => {
                        const next = [...draft.addOns];
                        next[idx] = {
                          ...ao,
                          isExternalExpense: e.target.checked,
                        };
                        setDraft({ ...draft, addOns: next });
                      }}
                    />
                    External cost
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        addOns: draft.addOns.filter((_, i) => i !== idx),
                      })
                    }
                    className="sm:col-span-1 flex justify-end text-stone-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Private Internal Studio Costing Boundary (Spec Strategic Recommendation) */}
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-950">
              Private Internal Costing (Hidden from Public API & Storefront)
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-stone-700">
                  Internal Baseline Hours
                </label>
                <input
                  type="number"
                  value={internalHours}
                  onChange={(e) => setInternalHours(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-stone-700">
                  Private Margin / Vendor Costing Notes
                </label>
                <input
                  type="text"
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-950 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-900"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? "Saving..." : "Save Service & Rate Card"}</span>
          </button>
        </form>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. DEPENDENCIES & EXCLUSIONS ADMIN TAB
 * ========================================================================== */
function DependenciesAdminTab({
  catalogue,
  onDependenciesChanged,
}: {
  catalogue: CataloguePayload;
  onDependenciesChanged: (deps: DependencyRule[]) => void;
}) {
  const [sourceServiceId, setSourceServiceId] = useState(
    catalogue.services[0]?.id ?? ""
  );
  const [targetServiceId, setTargetServiceId] = useState(
    catalogue.services[1]?.id ?? ""
  );
  const [type, setType] = useState<"requires" | "excludes" | "recommends">(
    "requires"
  );
  const [reason, setReason] = useState("");

  const svcName = (id: string) =>
    catalogue.services.find((s) => s.id === id)?.name || id;

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || sourceServiceId === targetServiceId) return;
    const res = await fetch("/api/admin/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "upsert_dependency",
        rule: {
          id: `dep-${Date.now()}`,
          sourceServiceId,
          targetServiceId,
          type,
          reason,
        },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setReason("");
      onDependenciesChanged(data.dependencies);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch("/api/admin/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_dependency", id }),
    });
    if (res.ok) {
      const data = await res.json();
      onDependenciesChanged(data.dependencies);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7 rounded-3xl border border-stone-200 bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-stone-950">
          Active Selection Rules ({catalogue.dependencies.length})
        </h2>
        <div className="divide-y divide-stone-100">
          {catalogue.dependencies.map((dep) => (
            <div
              key={dep.id}
              className="flex items-start justify-between gap-4 py-3.5 text-xs"
            >
              <div>
                <div className="font-semibold text-stone-900">
                  {svcName(dep.sourceServiceId)}{" "}
                  <span className="mx-1 rounded bg-indigo-50 px-2 py-0.5 uppercase text-indigo-900">
                    {dep.type}
                  </span>{" "}
                  {svcName(dep.targetServiceId)}
                </div>
                <p className="mt-1 text-stone-600">{dep.reason}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(dep.id)}
                className="text-stone-400 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleAddRule}
        className="lg:col-span-5 rounded-3xl border border-stone-200 bg-white p-6 space-y-4"
      >
        <h3 className="text-base font-bold text-stone-950">
          Add Dependency or Exclusion Rule
        </h3>
        <div>
          <label className="block text-xs font-semibold text-stone-700">
            When Customer Selects
          </label>
          <select
            value={sourceServiceId}
            onChange={(e) => setSourceServiceId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
          >
            {catalogue.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700">
            Rule Type
          </label>
          <select
            value={type}
            onChange={(e) =>
              setType(e.target.value as "requires" | "excludes" | "recommends")
            }
            className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
          >
            <option value="requires">Requires (Blocking prerequisite)</option>
            <option value="excludes">Excludes (Incompatible together)</option>
            <option value="recommends">Recommends (Helpful suggestion)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700">
            Target Service
          </label>
          <select
            value={targetServiceId}
            onChange={(e) => setTargetServiceId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
          >
            {catalogue.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700">
            Customer-Facing Explanation
          </label>
          <textarea
            rows={2}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain clearly why this service is required or incompatible..."
            className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
          />
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-indigo-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-900"
        >
          Save Dependency Rule
        </button>
      </form>
    </div>
  );
}

/* ============================================================================
 * 4. STUDIO BRAND, TAX, CONTINGENCY & COMMERCIAL POLICIES TAB
 * ========================================================================== */
function SettingsAdminTab({
  settings,
  onSettingsSaved,
}: {
  settings: StudioSettings;
  onSettingsSaved: (s: StudioSettings) => void;
}) {
  const [draft, setDraft] = useState<StudioSettings>(settings);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/workspace", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_settings",
          settings: draft,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        onSettingsSaved(data.settings);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="mx-auto max-w-3xl rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 space-y-6"
    >
      <div>
        <h2 className="text-lg font-bold text-stone-950">
          Studio Identity & Commercial Engine Policies
        </h2>
        <p className="text-xs text-stone-500">
          Update your storefront brand name, contingency buffer, GST visibility,
          and illustrative rate card notices.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-stone-700">
            Studio / Brand Name
          </label>
          <input
            type="text"
            required
            value={draft.studioName}
            onChange={(e) =>
              setDraft({ ...draft, studioName: e.target.value })
            }
            className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700">
            Location Subtitle
          </label>
          <input
            type="text"
            value={draft.studioLocation}
            onChange={(e) =>
              setDraft({ ...draft, studioLocation: e.target.value })
            }
            className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700">
            Risk & Contingency Buffer (%)
          </label>
          <div className="mt-1 flex items-center gap-3">
            <input
              type="checkbox"
              checked={draft.contingencyEnabled}
              onChange={(e) =>
                setDraft({ ...draft, contingencyEnabled: e.target.checked })
              }
            />
            <input
              type="number"
              min={0}
              max={50}
              value={draft.contingencyPercent}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  contingencyPercent: Number(e.target.value),
                })
              }
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700">
            GST / Tax Calculation (%)
          </label>
          <div className="mt-1 flex items-center gap-3">
            <input
              type="checkbox"
              checked={draft.taxEnabled}
              onChange={(e) =>
                setDraft({ ...draft, taxEnabled: e.target.checked })
              }
            />
            <input
              type="number"
              min={0}
              max={40}
              value={draft.taxPercent}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  taxPercent: Number(e.target.value),
                  taxLabel: `GST (${Number(e.target.value)}%)`,
                })
              }
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-stone-800">
          <input
            type="checkbox"
            checked={draft.isIllustrativeRateCard}
            onChange={(e) =>
              setDraft({ ...draft, isIllustrativeRateCard: e.target.checked })
            }
          />
          Display &ldquo;Illustrative Rate Card&rdquo; notice banner until final rates
          are approved
        </label>
        <input
          type="text"
          value={draft.illustrativeBannerText}
          onChange={(e) =>
            setDraft({ ...draft, illustrativeBannerText: e.target.value })
          }
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-stone-700">
          Commercial Disclaimer & Exclusions Summary
        </label>
        <textarea
          rows={3}
          value={draft.commercialTermsSummary}
          onChange={(e) =>
            setDraft({ ...draft, commercialTermsSummary: e.target.value })
          }
          className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-950 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-900"
      >
        <Save className="h-4 w-4" />
        <span>{saving ? "Saving..." : "Save Studio Settings"}</span>
      </button>
    </form>
  );
}

/* ============================================================================
 * 5. ANALYTICS & CUSTOMER FEEDBACK LOOP TAB
 * ========================================================================== */
function AnalyticsAdminTab({ analytics }: { analytics: AnalyticsSummary }) {
  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="text-xs text-stone-500">Catalogue Sessions</div>
          <div className="mt-1 text-2xl font-bold text-stone-950">
            {analytics.totalCatalogueViews}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="text-xs text-stone-500">Submitted Quotations</div>
          <div className="mt-1 text-2xl font-bold text-stone-950">
            {analytics.totalSubmissions}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="text-xs text-stone-500">Average Quotation Value</div>
          <div className="mt-1 text-2xl font-bold text-indigo-950">
            {formatINR(analytics.averageQuotationValue)}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="text-xs text-stone-500">Submission Conversion</div>
          <div className="mt-1 text-2xl font-bold text-emerald-800">
            {analytics.conversionRatePercent}%
          </div>
        </div>
      </div>

      {/* Service Selection vs Removal Table */}
      <div className="rounded-3xl border border-stone-200 bg-white overflow-hidden">
        <div className="border-b border-stone-100 px-6 py-4">
          <h3 className="text-sm font-bold text-stone-950">
            Service Interest, Selection & Reconsideration Metrics
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 text-stone-500 uppercase">
              <tr>
                <th className="px-6 py-3">Service Phase</th>
                <th className="px-4 py-3">Detail Views</th>
                <th className="px-4 py-3">Added</th>
                <th className="px-4 py-3">Removed</th>
                <th className="px-4 py-3">Submitted Quotes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {analytics.serviceMetrics.map((m) => (
                <tr key={m.serviceId}>
                  <td className="px-6 py-3 font-medium text-stone-900">
                    {m.serviceName}
                  </td>
                  <td className="px-4 py-3 text-stone-600">{m.detailViews}</td>
                  <td className="px-4 py-3 text-stone-600">{m.selections}</td>
                  <td className="px-4 py-3 text-stone-600">{m.removals}</td>
                  <td className="px-4 py-3 font-semibold text-indigo-950">
                    {m.submittedCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tier Preference & Customer Feedback */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-stone-200 bg-white p-6">
          <h3 className="text-sm font-bold text-stone-950">
            Submitted Configuration Tier Popularity
          </h3>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            {(["basic", "standard", "advanced"] as TierKey[]).map((tk) => (
              <div
                key={tk}
                className="rounded-2xl border border-stone-200 bg-stone-50 p-4"
              >
                <div className="text-xs uppercase font-semibold text-stone-500">
                  {tk}
                </div>
                <div className="mt-1 text-2xl font-bold text-stone-950">
                  {analytics.tierPopularity[tk]}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-stone-200 bg-white p-6">
          <h3 className="text-sm font-bold text-stone-950">
            Post-Submission Clarity Feedback (
            {analytics.feedbackSummary.totalResponses})
          </h3>
          <div className="mt-3 flex gap-4 text-xs text-stone-600">
            <span>
              Very Easy:{" "}
              <strong>{analytics.feedbackSummary.veryEasyCount}</strong>
            </span>
            <span>
              Mostly Clear:{" "}
              <strong>{analytics.feedbackSummary.mostlyClearCount}</strong>
            </span>
            <span>
              Needed Clarity:{" "}
              <strong>{analytics.feedbackSummary.neededHelpCount}</strong>
            </span>
          </div>
          {analytics.feedbackSummary.recentComments.length > 0 && (
            <ul className="mt-4 space-y-2 border-t border-stone-100 pt-3 text-xs">
              {analytics.feedbackSummary.recentComments.map((c, idx) => (
                <li key={idx} className="rounded-xl bg-stone-50 p-3">
                  <span className="font-mono font-semibold text-indigo-950">
                    {c.referenceNumber}:
                  </span>{" "}
                  <span className="text-stone-700">{c.comment}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
