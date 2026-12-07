export type TierKey = "basic" | "standard" | "advanced";

export type BillingCycle = "one_time" | "monthly" | "annual";

export type DependencyType = "requires" | "excludes" | "recommends";

export type QuotationStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected"
  | "expired";

export interface StudioSettings {
  studioName: string;
  studioTagline: string;
  studioLocation: string;
  contactEmail: string;
  contactPhone: string;
  currencyCode: "INR";
  currencySymbol: "₹";
  contingencyPercent: number; // e.g. 10 for 10% risk buffer
  contingencyEnabled: boolean;
  taxLabel: string; // e.g. "GST (18%)"
  taxPercent: number; // e.g. 18
  taxEnabled: boolean;
  isIllustrativeRateCard: boolean;
  illustrativeBannerText: string;
  commercialTermsSummary: string;
  quoteValidityDays: number;
}

export interface ServiceCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  iconName: string;
  isActive: boolean;
}

export interface Deliverable {
  id: string;
  serviceId: string;
  tierKey: TierKey | "all";
  title: string;
  description?: string;
  sortOrder: number;
}

export interface ServiceTier {
  id: string;
  serviceId: string;
  tierKey: TierKey;
  name: string; // "Basic" | "Standard" | "Advanced"
  tagline: string;
  price: number; // in INR
  billingCycle: BillingCycle;
  deliveryDaysMin: number;
  deliveryDaysMax: number;
  revisionsIncluded: number;
  requiresAssessment: boolean;
  assessmentNote?: string;
  isRecommended?: boolean;
}

export interface AddOn {
  id: string;
  serviceId: string;
  name: string;
  description: string;
  price: number;
  billingCycle: BillingCycle;
  supportsQuantity: boolean;
  unitLabel?: string; // e.g. "per page", "per workflow", "per mailbox"
  maxQuantity: number;
  requiresAssessment: boolean;
  isExternalExpense: boolean; // Third-party pass-through expense vs studio fee
  isActive: boolean;
}

export interface DependencyRule {
  id: string;
  sourceServiceId: string;
  targetServiceId: string;
  type: DependencyType; // "requires" | "excludes" | "recommends"
  reason: string;
  minTargetTier?: TierKey;
}

export interface CuratedPackageItem {
  serviceId: string;
  tierKey: TierKey;
  addOnIds?: string[];
}

export interface CuratedPackage {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  bestFor: string;
  estimatedTimeline: string;
  items: CuratedPackageItem[];
  sortOrder: number;
  isActive: boolean;
}

export interface ServiceWithDetails {
  id: string;
  categoryId: string;
  phaseNumber: number;
  slug: string;
  name: string;
  shortDescription: string;
  detailedDescription: string;
  whoNeedsThis: string;
  billingCycle: BillingCycle;
  supportsMultipleQuantity: boolean;
  quantityUnitLabel?: string;
  maxQuantity: number;
  isActive: boolean;
  isIllustrativePricing: boolean;
  sortOrder: number;
  tiers: ServiceTier[];
  deliverables: Deliverable[];
  addOns: AddOn[];
}

export interface CataloguePayload {
  settings: StudioSettings;
  categories: ServiceCategory[];
  services: ServiceWithDetails[];
  dependencies: DependencyRule[];
  packages: CuratedPackage[];
}

// Customer selection state in the quotation builder
export interface SelectedAddOnConfig {
  addOnId: string;
  quantity: number;
}

export interface SelectedServiceConfig {
  serviceId: string;
  tierKey: TierKey;
  quantity: number;
  selectedAddOns: SelectedAddOnConfig[];
  clientNote?: string;
}

export interface DependencyIssue {
  ruleId: string;
  type: DependencyType;
  sourceServiceId: string;
  sourceServiceName: string;
  targetServiceId: string;
  targetServiceName: string;
  minTargetTier?: TierKey;
  reason: string;
  blocking: boolean;
}

// Computed pricing line item & summary
export interface PricedAddOnSnapshot {
  addOnId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  billingCycle: BillingCycle;
  requiresAssessment: boolean;
  isExternalExpense: boolean;
}

export interface PricedItemSnapshot {
  serviceId: string;
  phaseNumber: number;
  serviceName: string;
  categoryName: string;
  tierKey: TierKey;
  tierName: string;
  tierTagline: string;
  unitTierPrice: number;
  quantity: number;
  baseTotal: number;
  billingCycle: BillingCycle;
  deliveryDaysMin: number;
  deliveryDaysMax: number;
  revisionsIncluded: number;
  requiresAssessment: boolean;
  assessmentNote?: string;
  deliverablesSnapshot: string[];
  addOnsSnapshot: PricedAddOnSnapshot[];
  itemOneTimeTotal: number;
  itemRecurringMonthlyTotal: number;
  itemRecurringAnnualTotal: number;
  itemExternalExpensesTotal: number;
  clientNote?: string;
}

export interface PricingBreakdown {
  items: PricedItemSnapshot[];
  selectedCount: number;
  developmentSubtotal: number; // One-time studio services + studio one-time add-ons
  oneTimeAddOnsTotal: number;
  contingencyPercent: number;
  contingencyAmount: number;
  discountLabel?: string;
  discountAmount: number;
  taxableOneTimeAmount: number;
  taxLabel: string;
  taxPercent: number;
  taxAmount: number;
  oneTimeTotalWithTax: number; // Final estimated one-time project amount
  recurringMonthlySubtotal: number;
  recurringAnnualSubtotal: number;
  externalExpensesEstimate: number;
  hasAssessmentItems: boolean;
  assessmentItemNames: string[];
  estimatedDurationMinDays: number;
  estimatedDurationMaxDays: number;
  isIllustrativeRateCard: boolean;
}

export interface CustomerDetailsInput {
  customerName: string;
  businessName?: string;
  phone: string;
  email?: string;
  projectType: string;
  location: string;
  additionalRequirements?: string;
}

export interface QuotationRevisionRecord {
  id: string;
  quotationId: string;
  versionNumber: number;
  changedBy: "customer" | "admin";
  changeSummary: string;
  statusAtSnapshot: QuotationStatus;
  pricingSnapshot: PricingBreakdown;
  adminNotes?: string;
  createdAt: string;
}

export interface QuotationFeedback {
  id: string;
  quotationId: string;
  easeRating: "very_easy" | "mostly_clear" | "needed_help";
  comment?: string;
  createdAt: string;
}

export interface StoredQuotation {
  id: string;
  referenceNumber: string;
  status: QuotationStatus;
  customer: CustomerDetailsInput & { id: string };
  selections: SelectedServiceConfig[];
  pricingSnapshot: PricingBreakdown;
  adminConfirmedTotal?: number | null;
  adminTimelineNote?: string;
  adminPaymentMilestones?: string;
  adminScopeExclusions?: string;
  adminInternalNotes?: string;
  feedback?: QuotationFeedback | null;
  revisions: QuotationRevisionRecord[];
  createdAt: string;
  updatedAt: string;
}

export type AnalyticsEventType =
  | "catalogue_view"
  | "service_detail_open"
  | "service_select"
  | "service_remove"
  | "tier_change"
  | "package_apply"
  | "quote_review_open"
  | "quote_submit";

export interface AnalyticsSummary {
  totalCatalogueViews: number;
  totalSubmissions: number;
  conversionRatePercent: number;
  averageQuotationValue: number;
  totalUnderReviewCount: number;
  totalApprovedCount: number;
  serviceMetrics: Array<{
    serviceId: string;
    serviceName: string;
    detailViews: number;
    selections: number;
    removals: number;
    submittedCount: number;
  }>;
  tierPopularity: Record<TierKey, number>;
  feedbackSummary: {
    totalResponses: number;
    veryEasyCount: number;
    mostlyClearCount: number;
    neededHelpCount: number;
    recentComments: Array<{
      referenceNumber: string;
      easeRating: string;
      comment: string;
      createdAt: string;
    }>;
  };
}
