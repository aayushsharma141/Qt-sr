import { describe, expect, it } from "vitest";
import {
  calculateQuotationPricing,
  evaluateDependencies,
  normalizeSelections,
} from "./pricing-engine";
import { INITIAL_SEED_CATALOGUE } from "../db/seed-data";
import {
  createIsolatedTestDb,
  createQuotationRecord,
  getPublicCatalogue,
  updateQuotationAdminReview,
  upsertServiceFromAdmin,
} from "../db/database";
import { SelectedServiceConfig } from "./types";
import { generateReferenceNumber, isPublicQuoteReference } from "./format";

describe("Pricing & Selection Engine", () => {
  it("matches the spec's 4-phase Standard example (₹5k + ₹7k + ₹11k + ₹17k = ₹40k + 10% buffer = ₹44k)", () => {
    const selections: SelectedServiceConfig[] = [
      { serviceId: "svc-discovery", tierKey: "standard", quantity: 1, selectedAddOns: [] },
      { serviceId: "svc-content", tierKey: "standard", quantity: 1, selectedAddOns: [] },
      { serviceId: "svc-uiux", tierKey: "standard", quantity: 1, selectedAddOns: [] },
      { serviceId: "svc-frontend", tierKey: "standard", quantity: 1, selectedAddOns: [] },
    ];

    const result = calculateQuotationPricing(selections, INITIAL_SEED_CATALOGUE);

    expect(result.selectedCount).toBe(4);
    expect(result.developmentSubtotal).toBe(40000);
    expect(result.contingencyPercent).toBe(10);
    expect(result.contingencyAmount).toBe(4000);
    expect(result.taxAmount).toBe(0); // GST disabled by default in seed
    expect(result.oneTimeTotalWithTax).toBe(44000);
    expect(result.recurringMonthlySubtotal).toBe(0);
  });

  it("prevents duplicate service entries and replaces existing tier configuration cleanly", () => {
    const selections: SelectedServiceConfig[] = [
      { serviceId: "svc-discovery", tierKey: "basic", quantity: 5, selectedAddOns: [] },
      { serviceId: "svc-discovery", tierKey: "advanced", quantity: 3, selectedAddOns: [] },
    ];

    const normalized = normalizeSelections(selections, INITIAL_SEED_CATALOGUE.services);
    expect(normalized).toHaveLength(1);
    expect(normalized[0].tierKey).toBe("advanced");
    // Discovery does not support multiple quantities, so quantity is clamped to 1
    expect(normalized[0].quantity).toBe(1);
  });

  it("distinguishes one-time charges, recurring monthly retainers, external expenses, and GST", () => {
    const customCatalogue = structuredClone(INITIAL_SEED_CATALOGUE);
    customCatalogue.settings.taxEnabled = true;
    customCatalogue.settings.taxPercent = 18;

    const selections: SelectedServiceConfig[] = [
      {
        serviceId: "svc-frontend",
        tierKey: "basic", // ₹8,000 one-time
        quantity: 1,
        selectedAddOns: [
          { addOnId: "ao-fe-extra-template", quantity: 2 }, // 2 * ₹1,500 = ₹3,000 one-time
        ],
      },
      {
        serviceId: "svc-qa-launch",
        tierKey: "basic", // ₹2,500 one-time
        quantity: 1,
        selectedAddOns: [
          { addOnId: "ao-qa-domain-hosting-est", quantity: 1 }, // ₹3,500 external pass-through
        ],
      },
      {
        serviceId: "svc-maintenance",
        tierKey: "standard", // ₹3,500 / month recurring
        quantity: 1,
        selectedAddOns: [],
      },
    ];

    const result = calculateQuotationPricing(selections, customCatalogue);

    // Development one-time: 8,000 + 3,000 + 2,500 = 13,500
    expect(result.developmentSubtotal).toBe(13500);
    expect(result.oneTimeAddOnsTotal).toBe(3000);
    // 10% contingency on 13,500 = 1,350 -> taxable = 14,850
    expect(result.contingencyAmount).toBe(1350);
    expect(result.taxableOneTimeAmount).toBe(14850);
    // 18% GST on 14,850 = 2,673 -> final one-time = 17,523
    expect(result.taxAmount).toBe(2673);
    expect(result.oneTimeTotalWithTax).toBe(17523);
    // Recurring monthly kept strictly separate
    expect(result.recurringMonthlySubtotal).toBe(3500);
    // External pass-through kept strictly separate
    expect(result.externalExpensesEstimate).toBe(3500);
  });

  it("flags blocking dependencies when Backend is selected without Frontend", () => {
    const selections: SelectedServiceConfig[] = [
      { serviceId: "svc-backend", tierKey: "standard", quantity: 1, selectedAddOns: [] },
    ];

    const issues = evaluateDependencies(selections, INITIAL_SEED_CATALOGUE);
    const blocking = issues.filter((i) => i.blocking);
    expect(blocking.length).toBeGreaterThan(0);
    expect(blocking[0].sourceServiceId).toBe("svc-backend");
    expect(blocking[0].targetServiceId).toBe("svc-frontend");
  });

  it("flags assessment-required services transparently", () => {
    const selections: SelectedServiceConfig[] = [
      { serviceId: "svc-frontend", tierKey: "standard", quantity: 1, selectedAddOns: [] },
      { serviceId: "svc-backend", tierKey: "advanced", quantity: 1, selectedAddOns: [] },
    ];

    const result = calculateQuotationPricing(selections, INITIAL_SEED_CATALOGUE);
    expect(result.hasAssessmentItems).toBe(true);
    expect(result.assessmentItemNames[0]).toContain("Backend Development");
  });
});

describe("Public reference and independent revision options", () => {
  it("generates unguessable public references and rejects legacy sequential references", () => {
    const reference = generateReferenceNumber();
    expect(isPublicQuoteReference(reference)).toBe(true);
    expect(isPublicQuoteReference("QT-202612-0101")).toBe(false);
    expect(isPublicQuoteReference("not-a-reference")).toBe(false);
  });

  it("adds separately selectable extra revision rounds to one-time services", () => {
    const db = createIsolatedTestDb();
    const catalogue = getPublicCatalogue(db);
    const contentService = catalogue.services.find((service) => service.id === "svc-content");
    expect(contentService).toBeDefined();

    const revisionOption = contentService!.addOns.find(
      (addOn) => addOn.id === "ao-extra-revision-svc-content"
    );
    expect(revisionOption).toBeDefined();
    expect(revisionOption!.price).toBe(750);
    expect(revisionOption!.supportsQuantity).toBe(true);
    expect(revisionOption!.unitLabel).toBe("revision round");

    const result = calculateQuotationPricing(
      [{
        serviceId: "svc-content",
        tierKey: "standard",
        quantity: 1,
        selectedAddOns: [{ addOnId: revisionOption!.id, quantity: 2 }],
      }],
      catalogue
    );
    expect(result.oneTimeAddOnsTotal).toBe(1500);
    expect(result.developmentSubtotal).toBe(8500);
  });
});

describe("Database Snapshot Immutability & Revision History", () => {
  it("preserves submitted quotation snapshots even after master rate card prices change", () => {
    const db = createIsolatedTestDb();
    const catalogueBefore = getPublicCatalogue(db);

    const selections: SelectedServiceConfig[] = [
      { serviceId: "svc-discovery", tierKey: "standard", quantity: 1, selectedAddOns: [] },
      { serviceId: "svc-frontend", tierKey: "standard", quantity: 1, selectedAddOns: [] },
    ];
    const snapshotBefore = calculateQuotationPricing(selections, catalogueBefore);
    expect(snapshotBefore.developmentSubtotal).toBe(22000); // 5k + 17k

    const stored = createQuotationRecord(
      {
        customer: {
          customerName: "Rohan Deshmukh",
          businessName: "Deshmukh Engineering Works",
          phone: "+91 98220 11223",
          email: "rohan@deshmukh.example.in",
          projectType: "Corporate B2B Website",
          location: "Solapur, Maharashtra",
          additionalRequirements: "Need bilingual product spec sheets.",
        },
        selections,
        pricingSnapshot: snapshotBefore,
      },
      db
    );

    expect(stored.referenceNumber).toMatch(/^QT-\d{6}-[A-F0-9]{24}$/);
    expect(stored.pricingSnapshot.developmentSubtotal).toBe(22000);
    expect(stored.revisions).toHaveLength(1);

    // Admin doubles Discovery Standard price from ₹5,000 to ₹12,000
    const discoveryService = structuredClone(
      catalogueBefore.services.find((s) => s.id === "svc-discovery")!
    );
    const stdTier = discoveryService.tiers.find((t) => t.tierKey === "standard")!;
    stdTier.price = 12000;
    upsertServiceFromAdmin({ service: discoveryService }, db);

    // New catalogue reflects ₹12,000
    const catalogueAfter = getPublicCatalogue(db);
    const newPricing = calculateQuotationPricing(selections, catalogueAfter);
    expect(newPricing.developmentSubtotal).toBe(29000);

    // Previously submitted quotation MUST still remain ₹22,000!
    const updatedReview = updateQuotationAdminReview(
      stored.id,
      {
        status: "approved",
        adminConfirmedTotal: 24200,
        adminTimelineNote: "3 weeks delivery",
        changeSummary: "Approved scope after discovery call",
      },
      db
    );

    expect(updatedReview).not.toBeNull();
    expect(updatedReview!.pricingSnapshot.developmentSubtotal).toBe(22000);
    expect(updatedReview!.status).toBe("approved");
    expect(updatedReview!.revisions).toHaveLength(2);
    // Ensure public catalogue never leaks internal_estimated_hours
    expect("internalEstimatedHours" in catalogueAfter.services[0]).toBe(false);
  });
});
