import {
  CataloguePayload,
  DependencyIssue,
  PricedAddOnSnapshot,
  PricedItemSnapshot,
  PricingBreakdown,
  SelectedServiceConfig,
  ServiceWithDetails,
  TierKey,
} from "./types";

const TIER_RANK: Record<TierKey, number> = {
  basic: 1,
  standard: 2,
  advanced: 3,
};

export function isTierAtLeast(actual: TierKey, minimum: TierKey): boolean {
  return TIER_RANK[actual] >= TIER_RANK[minimum];
}

/**
 * Evaluates dependency rules ("requires", "excludes", "recommends") against the current selection.
 * "requires" and "excludes" produce blocking issues unless resolved.
 * "recommends" produces non-blocking guidance.
 */
export function evaluateDependencies(
  selections: SelectedServiceConfig[],
  catalogue: Pick<CataloguePayload, "services" | "dependencies">
): DependencyIssue[] {
  const issues: DependencyIssue[] = [];
  const selectedMap = new Map<string, SelectedServiceConfig>();
  for (const s of selections) {
    selectedMap.set(s.serviceId, s);
  }

  const serviceMap = new Map<string, ServiceWithDetails>();
  for (const svc of catalogue.services) {
    serviceMap.set(svc.id, svc);
  }

  for (const rule of catalogue.dependencies) {
    const sourceSelection = selectedMap.get(rule.sourceServiceId);
    if (!sourceSelection) continue;

    const sourceSvc = serviceMap.get(rule.sourceServiceId);
    const targetSvc = serviceMap.get(rule.targetServiceId);
    if (!sourceSvc || !targetSvc) continue;
    if (!targetSvc.isActive) continue;

    const targetSelection = selectedMap.get(rule.targetServiceId);

    if (rule.type === "requires") {
      if (!targetSelection) {
        issues.push({
          ruleId: rule.id,
          type: "requires",
          sourceServiceId: sourceSvc.id,
          sourceServiceName: sourceSvc.name,
          targetServiceId: targetSvc.id,
          targetServiceName: targetSvc.name,
          minTargetTier: rule.minTargetTier,
          reason: rule.reason,
          blocking: true,
        });
      } else if (
        rule.minTargetTier &&
        !isTierAtLeast(targetSelection.tierKey, rule.minTargetTier)
      ) {
        issues.push({
          ruleId: rule.id,
          type: "requires",
          sourceServiceId: sourceSvc.id,
          sourceServiceName: sourceSvc.name,
          targetServiceId: targetSvc.id,
          targetServiceName: targetSvc.name,
          minTargetTier: rule.minTargetTier,
          reason: `${rule.reason} (Requires at least ${capitalize(rule.minTargetTier)} tier on ${targetSvc.name}).`,
          blocking: true,
        });
      }
    } else if (rule.type === "excludes") {
      if (targetSelection) {
        issues.push({
          ruleId: rule.id,
          type: "excludes",
          sourceServiceId: sourceSvc.id,
          sourceServiceName: sourceSvc.name,
          targetServiceId: targetSvc.id,
          targetServiceName: targetSvc.name,
          reason: rule.reason,
          blocking: true,
        });
      }
    } else if (rule.type === "recommends") {
      if (!targetSelection) {
        issues.push({
          ruleId: rule.id,
          type: "recommends",
          sourceServiceId: sourceSvc.id,
          sourceServiceName: sourceSvc.name,
          targetServiceId: targetSvc.id,
          targetServiceName: targetSvc.name,
          minTargetTier: rule.minTargetTier,
          reason: rule.reason,
          blocking: false,
        });
      }
    }
  }

  return issues;
}

/**
 * Enforces uniqueness of services (no duplicate service entries; quantity bounded by service settings).
 */
export function normalizeSelections(
  selections: SelectedServiceConfig[],
  services: ServiceWithDetails[]
): SelectedServiceConfig[] {
  const serviceMap = new Map(services.map((s) => [s.id, s]));
  const deduped = new Map<string, SelectedServiceConfig>();

  for (const sel of selections) {
    const svc = serviceMap.get(sel.serviceId);
    if (!svc || !svc.isActive) continue;

    const validTier = svc.tiers.find((t) => t.tierKey === sel.tierKey)
      ? sel.tierKey
      : svc.tiers[0]?.tierKey ?? "standard";

    const maxQty = svc.supportsMultipleQuantity ? Math.max(1, svc.maxQuantity) : 1;
    const clampedQty = Math.min(maxQty, Math.max(1, Math.round(sel.quantity || 1)));

    const addOnMap = new Map<string, number>();
    for (const ao of sel.selectedAddOns || []) {
      const addOnDef = svc.addOns.find((a) => a.id === ao.addOnId && a.isActive);
      if (!addOnDef) continue;
      const maxAoQty = addOnDef.supportsQuantity ? Math.max(1, addOnDef.maxQuantity) : 1;
      const aoQty = Math.min(maxAoQty, Math.max(1, Math.round(ao.quantity || 1)));
      addOnMap.set(addOnDef.id, aoQty);
    }

    // Replace existing configuration if the service was already present
    deduped.set(svc.id, {
      serviceId: svc.id,
      tierKey: validTier,
      quantity: clampedQty,
      selectedAddOns: Array.from(addOnMap.entries()).map(([addOnId, quantity]) => ({
        addOnId,
        quantity,
      })),
      clientNote: sel.clientNote?.trim() || undefined,
    });
  }

  // Sort consistently by phaseNumber / sortOrder
  return Array.from(deduped.values()).sort((a, b) => {
    const svcA = serviceMap.get(a.serviceId)!;
    const svcB = serviceMap.get(b.serviceId)!;
    return svcA.phaseNumber - svcB.phaseNumber || svcA.sortOrder - svcB.sortOrder;
  });
}

export interface DiscountAdjustment {
  label?: string;
  amount: number;
}

/**
 * Pure, deterministic pricing engine used identically on both client and server.
 * Separates:
 * - Development one-time subtotal
 * - One-time add-ons
 * - Contingency / Risk buffer (%)
 * - Optional authorized discount
 * - Applicable tax (e.g. GST)
 * - Recurring monthly & annual retainers
 * - External third-party pass-through expenses
 * - Assessment-required flags
 */
export function calculateQuotationPricing(
  rawSelections: SelectedServiceConfig[],
  catalogue: CataloguePayload,
  discount?: DiscountAdjustment
): PricingBreakdown {
  const normalized = normalizeSelections(rawSelections, catalogue.services);
  const categoryMap = new Map(catalogue.categories.map((c) => [c.id, c.name]));
  const serviceMap = new Map(catalogue.services.map((s) => [s.id, s]));

  const items: PricedItemSnapshot[] = [];
  let developmentSubtotal = 0;
  let oneTimeAddOnsTotal = 0;
  let recurringMonthlySubtotal = 0;
  let recurringAnnualSubtotal = 0;
  let externalExpensesEstimate = 0;
  const assessmentItemNames: string[] = [];
  let estimatedDurationMinDays = 0;
  let estimatedDurationMaxDays = 0;

  for (const sel of normalized) {
    const svc = serviceMap.get(sel.serviceId);
    if (!svc) continue;

    const tier =
      svc.tiers.find((t) => t.tierKey === sel.tierKey) || svc.tiers[0];
    if (!tier) continue;

    const categoryName = categoryMap.get(svc.categoryId) || "Service";
    const baseTotal = tier.price * sel.quantity;

    // Collect deliverables applicable to this tier (cumulative up to tier rank + "all")
    const deliverablesSnapshot = svc.deliverables
      .filter((d) => {
        if (d.tierKey === "all") return true;
        return isTierAtLeast(tier.tierKey, d.tierKey);
      })
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((d) => d.title);

    let itemOneTimeTotal = 0;
    let itemRecurringMonthlyTotal = 0;
    let itemRecurringAnnualTotal = 0;
    let itemExternalExpensesTotal = 0;

    if (tier.billingCycle === "one_time") {
      itemOneTimeTotal += baseTotal;
      developmentSubtotal += baseTotal;
      // Parallelizable phases overlap partially; use ~75% critical-path factor after first phase
      estimatedDurationMinDays += tier.deliveryDaysMin;
      estimatedDurationMaxDays += tier.deliveryDaysMax;
    } else if (tier.billingCycle === "monthly") {
      itemRecurringMonthlyTotal += baseTotal;
      recurringMonthlySubtotal += baseTotal;
    } else if (tier.billingCycle === "annual") {
      itemRecurringAnnualTotal += baseTotal;
      recurringAnnualSubtotal += baseTotal;
    }

    if (tier.requiresAssessment) {
      assessmentItemNames.push(`${svc.name} (${tier.name})`);
    }

    const addOnsSnapshot: PricedAddOnSnapshot[] = [];
    for (const selAo of sel.selectedAddOns) {
      const ao = svc.addOns.find((a) => a.id === selAo.addOnId && a.isActive);
      if (!ao) continue;
      const lineTotal = ao.price * selAo.quantity;

      addOnsSnapshot.push({
        addOnId: ao.id,
        name: ao.name,
        unitPrice: ao.price,
        quantity: selAo.quantity,
        lineTotal,
        billingCycle: ao.billingCycle,
        requiresAssessment: ao.requiresAssessment,
        isExternalExpense: ao.isExternalExpense,
      });

      if (ao.requiresAssessment) {
        assessmentItemNames.push(`${svc.name}: ${ao.name}`);
      }

      if (ao.isExternalExpense) {
        itemExternalExpensesTotal += lineTotal;
        externalExpensesEstimate += lineTotal;
      } else if (ao.billingCycle === "one_time") {
        itemOneTimeTotal += lineTotal;
        developmentSubtotal += lineTotal;
        oneTimeAddOnsTotal += lineTotal;
      } else if (ao.billingCycle === "monthly") {
        itemRecurringMonthlyTotal += lineTotal;
        recurringMonthlySubtotal += lineTotal;
      } else if (ao.billingCycle === "annual") {
        itemRecurringAnnualTotal += lineTotal;
        recurringAnnualSubtotal += lineTotal;
      }
    }

    items.push({
      serviceId: svc.id,
      phaseNumber: svc.phaseNumber,
      serviceName: svc.name,
      categoryName,
      tierKey: tier.tierKey,
      tierName: tier.name,
      tierTagline: tier.tagline,
      unitTierPrice: tier.price,
      quantity: sel.quantity,
      baseTotal,
      billingCycle: tier.billingCycle,
      deliveryDaysMin: tier.deliveryDaysMin,
      deliveryDaysMax: tier.deliveryDaysMax,
      revisionsIncluded: tier.revisionsIncluded,
      requiresAssessment: tier.requiresAssessment,
      assessmentNote: tier.assessmentNote,
      deliverablesSnapshot,
      addOnsSnapshot,
      itemOneTimeTotal,
      itemRecurringMonthlyTotal,
      itemRecurringAnnualTotal,
      itemExternalExpensesTotal,
      clientNote: sel.clientNote,
    });
  }

  // Realistic timeline overlap adjustment when multiple phases are combined
  if (items.filter((i) => i.billingCycle === "one_time").length > 2) {
    estimatedDurationMinDays = Math.max(
      5,
      Math.round(estimatedDurationMinDays * 0.8)
    );
    estimatedDurationMaxDays = Math.max(
      estimatedDurationMinDays + 2,
      Math.round(estimatedDurationMaxDays * 0.85)
    );
  }

  const contingencyPercent = catalogue.settings.contingencyEnabled
    ? Math.max(0, catalogue.settings.contingencyPercent)
    : 0;

  const contingencyAmount = Math.round(
    (developmentSubtotal * contingencyPercent) / 100
  );

  const grossBeforeDiscount = developmentSubtotal + contingencyAmount;
  const discountAmount = discount
    ? Math.min(grossBeforeDiscount, Math.max(0, Math.round(discount.amount)))
    : 0;

  const taxableOneTimeAmount = Math.max(0, grossBeforeDiscount - discountAmount);

  const taxPercent = catalogue.settings.taxEnabled
    ? Math.max(0, catalogue.settings.taxPercent)
    : 0;
  const taxAmount = Math.round((taxableOneTimeAmount * taxPercent) / 100);
  const oneTimeTotalWithTax = taxableOneTimeAmount + taxAmount;

  return {
    items,
    selectedCount: items.length,
    developmentSubtotal,
    oneTimeAddOnsTotal,
    contingencyPercent,
    contingencyAmount,
    discountLabel: discount?.label,
    discountAmount,
    taxableOneTimeAmount,
    taxLabel: catalogue.settings.taxLabel,
    taxPercent,
    taxAmount,
    oneTimeTotalWithTax,
    recurringMonthlySubtotal,
    recurringAnnualSubtotal,
    externalExpensesEstimate,
    hasAssessmentItems: assessmentItemNames.length > 0,
    assessmentItemNames,
    estimatedDurationMinDays,
    estimatedDurationMaxDays,
    isIllustrativeRateCard: catalogue.settings.isIllustrativeRateCard,
  };
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
