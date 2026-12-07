"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  Code2,
  Compass,
  Info,
  Layers,
  Palette,
  Plus,
  Rocket,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import {
  CataloguePayload,
  CuratedPackage,
  SelectedServiceConfig,
  ServiceWithDetails,
  StoredQuotation,
  TierKey,
} from "@/lib/types";
import {
  calculateQuotationPricing,
  evaluateDependencies,
  normalizeSelections,
} from "@/lib/pricing-engine";
import {
  cn,
  formatBillingLabel,
  formatDurationRange,
  formatINR,
} from "@/lib/format";
import {
  clearPersistedSelections,
  loadPersistedSelections,
  savePersistedSelections,
  trackEvent,
} from "@/lib/client-analytics";
import { ServiceConfigDrawer } from "./ServiceConfigDrawer";
import { QuotationSummaryPanel } from "./QuotationSummaryPanel";
import { QuotationSubmissionModal } from "./QuotationSubmissionModal";
import { QuotationConfirmationView } from "./QuotationConfirmationView";

interface StorefrontBuilderProps {
  initialCatalogue: CataloguePayload;
}

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Compass,
  Palette,
  Code2,
  Rocket,
  ShieldCheck,
  Layers,
};

export function StorefrontBuilder({ initialCatalogue }: StorefrontBuilderProps) {
  const [catalogue] = useState<CataloguePayload>(initialCatalogue);
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selections, setSelections] = useState<SelectedServiceConfig[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [drawerServiceId, setDrawerServiceId] = useState<string | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [submissionModalOpen, setSubmissionModalOpen] = useState(false);
  const [submittedQuotation, setSubmittedQuotation] =
    useState<StoredQuotation | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Hydrate selections from localStorage without breaking SSR
  useEffect(() => {
    const saved = loadPersistedSelections<SelectedServiceConfig[]>([]);
    const valid = normalizeSelections(saved, catalogue.services);
    setSelections(valid);
    setHydrated(true);
    trackEvent({ eventType: "catalogue_view" });
  }, [catalogue.services]);

  useEffect(() => {
    if (!hydrated) return;
    savePersistedSelections(selections);
  }, [selections, hydrated]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const categoryMap = useMemo(
    () => new Map(catalogue.categories.map((c) => [c.id, c])),
    [catalogue.categories]
  );

  const selectionMap = useMemo(
    () => new Map(selections.map((s) => [s.serviceId, s])),
    [selections]
  );

  const pricing = useMemo(
    () => calculateQuotationPricing(selections, catalogue),
    [selections, catalogue]
  );

  const dependencyIssues = useMemo(
    () => evaluateDependencies(selections, catalogue),
    [selections, catalogue]
  );

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogue.services.filter((svc) => {
      if (activeCategoryId !== "all" && svc.categoryId !== activeCategoryId) {
        return false;
      }
      if (!q) return true;
      return (
        svc.name.toLowerCase().includes(q) ||
        svc.shortDescription.toLowerCase().includes(q) ||
        svc.detailedDescription.toLowerCase().includes(q) ||
        svc.deliverables.some((d) => d.title.toLowerCase().includes(q))
      );
    });
  }, [catalogue.services, activeCategoryId, searchQuery]);

  const activeDrawerService: ServiceWithDetails | null = useMemo(
    () => catalogue.services.find((s) => s.id === drawerServiceId) ?? null,
    [catalogue.services, drawerServiceId]
  );

  const openServiceDrawer = (serviceId: string) => {
    setDrawerServiceId(serviceId);
    trackEvent({ eventType: "service_detail_open", serviceId });
  };

  const applySelection = (config: SelectedServiceConfig) => {
    const existed = selectionMap.has(config.serviceId);
    const svc = catalogue.services.find((s) => s.id === config.serviceId);
    setSelections((prev) => {
      const others = prev.filter((s) => s.serviceId !== config.serviceId);
      return normalizeSelections([...others, config], catalogue.services);
    });
    trackEvent({
      eventType: existed ? "tier_change" : "service_select",
      serviceId: config.serviceId,
      tierKey: config.tierKey,
    });
    if (svc) {
      showToast(
        existed
          ? `Updated ${svc.name} (${config.tierKey})`
          : `Added ${svc.name} to quotation`
      );
    }
  };

  const quickAddService = (service: ServiceWithDetails, preferredTier?: TierKey) => {
    const chosenTier =
      (preferredTier &&
        service.tiers.find((t) => t.tierKey === preferredTier)?.tierKey) ||
      service.tiers.find((t) => t.isRecommended)?.tierKey ||
      service.tiers[0]?.tierKey ||
      "standard";

    applySelection({
      serviceId: service.id,
      tierKey: chosenTier,
      quantity: 1,
      selectedAddOns: [],
    });
  };

  const removeSelection = (serviceId: string) => {
    const svc = catalogue.services.find((s) => s.id === serviceId);
    setSelections((prev) => prev.filter((s) => s.serviceId !== serviceId));
    trackEvent({ eventType: "service_remove", serviceId });
    if (svc) {
      showToast(`Removed ${svc.name}`);
    }
  };

  const applyCuratedPackage = (pkg: CuratedPackage) => {
    const nextConfigs: SelectedServiceConfig[] = pkg.items.map((item) => ({
      serviceId: item.serviceId,
      tierKey: item.tierKey,
      quantity: 1,
      selectedAddOns: (item.addOnIds || []).map((id) => ({
        addOnId: id,
        quantity: 1,
      })),
    }));
    setSelections(normalizeSelections(nextConfigs, catalogue.services));
    trackEvent({ eventType: "package_apply", packageId: pkg.id });
    showToast(`Loaded "${pkg.name}" — customize any phase below`);
  };

  const handleQuickResolveDependency = (
    targetServiceId: string,
    minTier?: TierKey
  ) => {
    const svc = catalogue.services.find((s) => s.id === targetServiceId);
    if (!svc) return;
    const existing = selectionMap.get(targetServiceId);
    if (existing && minTier) {
      applySelection({ ...existing, tierKey: minTier });
    } else {
      quickAddService(svc, minTier);
    }
  };

  const handleClearAll = () => {
    setSelections([]);
    clearPersistedSelections();
    showToast("Cleared quotation workspace");
  };

  if (submittedQuotation) {
    return (
      <div className="min-h-screen bg-[#F8F8F6]">
        <TopNavbar
          studioName={catalogue.settings.studioName}
          selectedCount={0}
          onOpenMobileQuote={() => {}}
        />
        <QuotationConfirmationView
          quotation={submittedQuotation}
          settings={catalogue.settings}
          onStartNewConfiguration={() => {
            clearPersistedSelections();
            setSelections([]);
            setSubmittedQuotation(null);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F8F6] pb-24 lg:pb-16">
      {/* Illustrative Rate Card Notice Banner */}
      {catalogue.settings.isIllustrativeRateCard && (
        <div className="border-b border-stone-200 bg-stone-900 px-4 py-2 text-center text-[11px] text-stone-300">
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-indigo-300 shrink-0" />
            <span>{catalogue.settings.illustrativeBannerText}</span>
          </span>
        </div>
      )}

      {/* Top Navigation */}
      <TopNavbar
        studioName={catalogue.settings.studioName}
        selectedCount={pricing.selectedCount}
        estimatedTotal={pricing.oneTimeTotalWithTax}
        onOpenMobileQuote={() => {
          setMobileCartOpen(true);
          trackEvent({ eventType: "quote_review_open" });
        }}
      />

      {/* Subtle Feedback Toast */}
      {toastMessage && (
        <div className="fixed top-20 right-4 z-40 flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg border border-stone-700">
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Hero Storefront Header */}
      <section className="border-b border-stone-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-medium text-stone-700">
              <span className="h-2 w-2 rounded-full bg-indigo-800" />
              <span>Quotation Workspace · {catalogue.settings.studioLocation}</span>
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-stone-950 sm:text-5xl sm:leading-[1.12]">
              Build a website that works for your business.
            </h1>

            <p className="mt-4 text-base leading-relaxed text-stone-600 sm:text-lg">
              Explore modular development phases, compare Basic, Standard, and
              Advanced deliverables, and assemble a project estimate that fits
              your goals—with complete INR pricing clarity before you enquire.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#service-catalogue"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-950 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-900"
              >
                <span>Explore Services</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#starter-blueprints"
                className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-stone-800 transition hover:bg-stone-50"
              >
                <span>Compare Curated Blueprints</span>
              </a>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                Transparent phase-wise INR pricing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                Add, remove, or customize any tier
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                No forced packages or account signup
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Curated Starting Blueprints (Optional shortcuts that populate modular selections) */}
      {catalogue.packages.length > 0 && (
        <section
          id="starter-blueprints"
          className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-indigo-900">
                Optional Starting Points
              </div>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-stone-950">
                Start from a curated blueprint—or build phase by phase
              </h2>
            </div>
            <p className="text-xs text-stone-500">
              Loading a blueprint simply pre-selects individual services that you
              can freely edit or remove.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {catalogue.packages.map((pkg) => {
              const pkgPreviewPricing = calculateQuotationPricing(
                pkg.items.map((i) => ({
                  serviceId: i.serviceId,
                  tierKey: i.tierKey,
                  quantity: 1,
                  selectedAddOns: (i.addOnIds || []).map((addOnId) => ({
                    addOnId,
                    quantity: 1,
                  })),
                })),
                catalogue
              );

              return (
                <div
                  key={pkg.id}
                  className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 transition hover:border-stone-300 hover:shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                      <span className="font-medium text-indigo-900">
                        {pkg.items.length} phases included
                      </span>
                      <span>{pkg.estimatedTimeline}</span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-stone-950">
                      {pkg.name}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600">
                      {pkg.subtitle}
                    </p>
                    <p className="mt-2.5 text-[11px] text-stone-500">
                      <strong className="font-medium text-stone-700">
                        Best for:{" "}
                      </strong>
                      {pkg.bestFor}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-stone-100 pt-3.5">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-stone-400">
                        Est. with buffer
                      </div>
                      <div className="text-lg font-bold text-stone-950">
                        {formatINR(pkgPreviewPricing.oneTimeTotalWithTax)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyCuratedPackage(pkg)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-900 transition hover:border-indigo-900 hover:bg-indigo-950 hover:text-white"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Load & Customize
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main 3-Column Desktop Storefront Workspace */}
      <main
        id="service-catalogue"
        className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8"
      >
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Website Development & Automation · {catalogue.services.length} Phases
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-stone-950">
              Explore Service Catalogue
            </h2>
          </div>

          {/* Search input */}
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter phases or deliverables..."
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-indigo-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Mobile Horizontal Category Pills */}
        <div className="mb-6 flex gap-2 overflow-x-auto pb-2 lg:hidden">
          <button
            type="button"
            onClick={() => setActiveCategoryId("all")}
            className={cn(
              "shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition",
              activeCategoryId === "all"
                ? "bg-stone-900 text-white"
                : "border border-stone-200 bg-white text-stone-700"
            )}
          >
            Browse All ({catalogue.services.length})
          </button>
          {catalogue.categories.map((cat) => {
            const count = catalogue.services.filter(
              (s) => s.categoryId === cat.id
            ).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryId(cat.id)}
                className={cn(
                  "shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition",
                  activeCategoryId === cat.id
                    ? "bg-stone-900 text-white"
                    : "border border-stone-200 bg-white text-stone-700"
                )}
              >
                {cat.name} ({count})
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
          {/* LEFT COLUMN: Category Navigation (Desktop) */}
          <aside className="hidden lg:col-span-3 lg:block lg:sticky lg:top-24 space-y-5">
            <nav
              aria-label="Service categories"
              className="rounded-2xl border border-stone-200 bg-white p-2.5 space-y-1"
            >
              <button
                type="button"
                onClick={() => setActiveCategoryId("all")}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition",
                  activeCategoryId === "all"
                    ? "bg-stone-900 text-white"
                    : "text-stone-700 hover:bg-stone-100"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Layers className="h-4 w-4" />
                  <span>Browse All Phases</span>
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs",
                    activeCategoryId === "all"
                      ? "bg-white/20 text-white"
                      : "bg-stone-100 text-stone-600"
                  )}
                >
                  {catalogue.services.length}
                </span>
              </button>

              {catalogue.categories.map((cat) => {
                const IconComp = CATEGORY_ICONS[cat.iconName] || Layers;
                const count = catalogue.services.filter(
                  (s) => s.categoryId === cat.id
                ).length;
                const selectedInCat = catalogue.services.filter(
                  (s) => s.categoryId === cat.id && selectionMap.has(s.id)
                ).length;

                const isActive = activeCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategoryId(cat.id)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition",
                      isActive
                        ? "bg-stone-900 text-white"
                        : "text-stone-700 hover:bg-stone-100"
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <IconComp className="h-4 w-4 shrink-0" />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {selectedInCat > 0 && (
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full",
                            isActive ? "bg-emerald-400" : "bg-indigo-700"
                          )}
                          title={`${selectedInCat} selected`}
                        />
                      )}
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs",
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-stone-100 text-stone-600"
                        )}
                      >
                        {count}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* How It Works Mini Card */}
            <div
              id="how-it-works"
              className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-800">
                How This Works
              </h3>
              <ol className="space-y-2.5 text-xs text-stone-600">
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-stone-100 font-semibold text-stone-800">
                    1
                  </span>
                  <span>
                    Explore phases & compare Basic, Standard, and Advanced
                    deliverables.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-stone-100 font-semibold text-stone-800">
                    2
                  </span>
                  <span>
                    Watch your live INR quotation update with contingency &
                    timelines.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-stone-100 font-semibold text-stone-800">
                    3
                  </span>
                  <span>
                    Submit your selection for a formal, scope-verified proposal.
                  </span>
                </li>
              </ol>
            </div>
          </aside>

          {/* CENTRE COLUMN: Service Cards Grid */}
          <div className="lg:col-span-5 space-y-4">
            {filteredServices.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center">
                <p className="text-sm font-medium text-stone-800">
                  No services match &ldquo;{searchQuery}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setActiveCategoryId("all");
                  }}
                  className="mt-3 text-xs font-semibold text-indigo-900 underline"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              filteredServices.map((svc) => {
                const selectedConfig = selectionMap.get(svc.id);
                const lowestTier = svc.tiers.reduce(
                  (min, t) => (t.price < min.price ? t : min),
                  svc.tiers[0]
                );
                const activeSelectedTier = selectedConfig
                  ? svc.tiers.find((t) => t.tierKey === selectedConfig.tierKey)
                  : null;
                const cat = categoryMap.get(svc.categoryId);
                const hasAssessmentTier = svc.tiers.some(
                  (t) => t.requiresAssessment
                );

                return (
                  <article
                    key={svc.id}
                    className={cn(
                      "group rounded-2xl border bg-white p-5 transition-all",
                      selectedConfig
                        ? "border-indigo-900 ring-1 ring-indigo-900/15 shadow-xs"
                        : "border-stone-200/90 hover:border-stone-300 hover:shadow-xs"
                    )}
                  >
                    {/* Top metadata row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-stone-500">
                        <span className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-stone-700">
                          Phase {svc.phaseNumber}
                        </span>
                        {cat && <span>{cat.name}</span>}
                      </div>

                      {selectedConfig ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                          <Check className="h-3 w-3" />
                          Selected · {activeSelectedTier?.name}
                        </span>
                      ) : svc.billingCycle !== "one_time" ? (
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-900">
                          Optional {formatBillingLabel(svc.billingCycle)}
                        </span>
                      ) : null}
                    </div>

                    {/* Title & explanation */}
                    <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h3 className="text-lg font-bold tracking-tight text-stone-950">
                          <button
                            type="button"
                            onClick={() => openServiceDrawer(svc.id)}
                            className="text-left hover:text-indigo-950"
                          >
                            {svc.name}
                          </button>
                        </h3>
                        <p className="mt-1 text-sm text-stone-600">
                          {svc.shortDescription}
                        </p>
                      </div>

                      <div className="shrink-0 sm:text-right">
                        {selectedConfig && activeSelectedTier ? (
                          <>
                            <div className="text-[11px] text-stone-500">
                              Configured ({activeSelectedTier.name})
                            </div>
                            <div className="text-lg font-bold text-indigo-950">
                              {formatINR(
                                activeSelectedTier.price *
                                  selectedConfig.quantity
                              )}
                              {svc.billingCycle !== "one_time" && (
                                <span className="text-xs font-normal text-stone-500">
                                  {" "}
                                  {formatBillingLabel(svc.billingCycle)}
                                </span>
                              )}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-[11px] text-stone-500">
                              Starting from
                            </div>
                            <div className="text-lg font-bold text-stone-950">
                              {formatINR(lowestTier?.price ?? 0)}
                              {svc.billingCycle !== "one_time" && (
                                <span className="text-xs font-normal text-stone-500">
                                  {" "}
                                  {formatBillingLabel(svc.billingCycle)}
                                </span>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Key included deliverables preview */}
                    <ul className="mt-3.5 space-y-1.5 border-t border-stone-100 pt-3">
                      {svc.deliverables.slice(0, 3).map((del) => (
                        <li
                          key={del.id}
                          className="flex items-start gap-2 text-xs text-stone-600"
                        >
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400" />
                          <span>{del.title}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Tier chips & delivery duration */}
                    <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-500">
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 font-medium text-stone-700">
                        {svc.tiers.map((t) => t.name).join(" · ")}
                      </span>
                      {lowestTier && lowestTier.deliveryDaysMax > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDurationRange(
                            lowestTier.deliveryDaysMin,
                            svc.tiers[svc.tiers.length - 1]?.deliveryDaysMax ??
                              lowestTier.deliveryDaysMax
                          )}
                        </span>
                      )}
                      {svc.addOns.length > 0 && (
                        <span>
                          +{svc.addOns.length}{" "}
                          {svc.addOns.length === 1 ? "add-on" : "add-ons"}
                        </span>
                      )}
                      {hasAssessmentTier && (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <AlertTriangle className="h-3 w-3" />
                          Advanced tier assessed
                        </span>
                      )}
                    </div>

                    {/* Card Action Row */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3.5">
                      <button
                        type="button"
                        onClick={() => openServiceDrawer(svc.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 hover:text-indigo-950"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>
                          {selectedConfig
                            ? "Change tier or add-ons"
                            : "Explore deliverables & tiers"}
                        </span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>

                      {selectedConfig ? (
                        <div className="flex items-center gap-1.5">
                          {(["basic", "standard", "advanced"] as TierKey[]).map(
                            (tk) => {
                              const tierExists = svc.tiers.some(
                                (t) => t.tierKey === tk
                              );
                              if (!tierExists) return null;
                              const active = selectedConfig.tierKey === tk;
                              return (
                                <button
                                  key={tk}
                                  type="button"
                                  onClick={() =>
                                    applySelection({
                                      ...selectedConfig,
                                      tierKey: tk,
                                    })
                                  }
                                  className={cn(
                                    "rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition",
                                    active
                                      ? "bg-indigo-950 text-white"
                                      : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                                  )}
                                >
                                  {tk}
                                </button>
                              );
                            }
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => quickAddService(svc)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-950"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Standard</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* RIGHT COLUMN: Sticky Dark Quotation Summary Panel (Desktop) */}
          <aside className="hidden lg:col-span-4 lg:block lg:sticky lg:top-24">
            <QuotationSummaryPanel
              pricing={pricing}
              dependencyIssues={dependencyIssues}
              onEditService={(serviceId) => openServiceDrawer(serviceId)}
              onRemoveService={removeSelection}
              onQuickResolveDependency={handleQuickResolveDependency}
              onProceedToSubmit={() => setSubmissionModalOpen(true)}
              onClearAll={handleClearAll}
              variant="desktop-sidebar"
            />
          </aside>
        </div>
      </main>

      {/* MOBILE BOTTOM-FIXED QUOTATION BAR (No narrow sidebar on mobile) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-800 bg-[#141416] px-4 py-3 text-white shadow-2xl lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setMobileCartOpen(true);
              trackEvent({ eventType: "quote_review_open" });
            }}
            className="text-left"
          >
            <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
              <span>
                My Quote · {pricing.selectedCount}{" "}
                {pricing.selectedCount === 1 ? "phase" : "phases"}
              </span>
              {dependencyIssues.some((d) => d.blocking) && (
                <span className="h-2 w-2 rounded-full bg-amber-400" />
              )}
            </div>
            <div className="text-lg font-bold tracking-tight text-white">
              {formatINR(pricing.oneTimeTotalWithTax)}
              {pricing.recurringMonthlySubtotal > 0 && (
                <span className="ml-1.5 text-xs font-normal text-indigo-300">
                  +{formatINR(pricing.recurringMonthlySubtotal)}/mo
                </span>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileCartOpen(true);
              trackEvent({ eventType: "quote_review_open" });
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-stone-950"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Review Quote</span>
          </button>
        </div>
      </div>

      {/* MOBILE FULL-SCREEN QUOTATION REVIEW SHEET */}
      {mobileCartOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#141416] lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex items-center justify-between border-b border-stone-800 px-4 py-3 text-white">
            <span className="text-sm font-semibold">
              Review Project Quotation
            </span>
            <button
              type="button"
              onClick={() => setMobileCartOpen(false)}
              className="rounded-lg border border-stone-700 p-1.5 text-stone-300"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 overflow-hidden">
            <QuotationSummaryPanel
              pricing={pricing}
              dependencyIssues={dependencyIssues}
              onEditService={(serviceId) => {
                setMobileCartOpen(false);
                openServiceDrawer(serviceId);
              }}
              onRemoveService={removeSelection}
              onQuickResolveDependency={handleQuickResolveDependency}
              onProceedToSubmit={() => {
                setMobileCartOpen(false);
                setSubmissionModalOpen(true);
              }}
              onClearAll={handleClearAll}
              variant="mobile-sheet"
            />
          </div>
        </div>
      )}

      {/* SERVICE DETAILS & 3-TIER CONFIGURATOR DRAWER */}
      <ServiceConfigDrawer
        service={activeDrawerService}
        categoryName={
          activeDrawerService
            ? categoryMap.get(activeDrawerService.categoryId)?.name
            : undefined
        }
        currentSelection={
          activeDrawerService
            ? selectionMap.get(activeDrawerService.id)
            : undefined
        }
        onClose={() => setDrawerServiceId(null)}
        onApplySelection={applySelection}
        onRemoveSelection={removeSelection}
      />

      {/* QUOTATION SUBMISSION MODAL */}
      <QuotationSubmissionModal
        open={submissionModalOpen}
        settings={catalogue.settings}
        selections={selections}
        pricing={pricing}
        onClose={() => setSubmissionModalOpen(false)}
        onSubmitted={(quotation) => {
          setSubmissionModalOpen(false);
          clearPersistedSelections();
          setSubmittedQuotation(quotation);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </div>
  );
}

function TopNavbar({
  studioName,
  selectedCount,
  estimatedTotal,
  onOpenMobileQuote,
}: {
  studioName: string;
  selectedCount: number;
  estimatedTotal?: number;
  onOpenMobileQuote: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/90 bg-white/95 backdrop-blur-md no-print">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-wider text-stone-950"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-950 text-xs font-bold text-white">
              {studioName.slice(0, 2).toUpperCase()}
            </span>
            <span>{studioName}</span>
          </Link>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-stone-600">
            <a href="#service-catalogue" className="hover:text-stone-950">
              Services
            </a>
            <a href="#starter-blueprints" className="hover:text-stone-950">
              Blueprints
            </a>
            <a href="#how-it-works" className="hover:text-stone-950">
              How it works
            </a>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/admin"
            className="rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:border-stone-300 hover:text-stone-950"
          >
            Studio Admin
          </Link>

          <button
            type="button"
            onClick={onOpenMobileQuote}
            className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white lg:cursor-default"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>My Quote · {selectedCount}</span>
            {estimatedTotal !== undefined && selectedCount > 0 && (
              <span className="hidden sm:inline text-stone-300">
                ({formatINR(estimatedTotal)})
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
