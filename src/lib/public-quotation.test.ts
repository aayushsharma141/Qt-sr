import { describe, expect, it } from "vitest";
import { toPublicQuotation } from "./public-quotation";
import { StoredQuotation } from "./types";

describe("Public quotation serialization", () => {
  it("omits contact details and internal admin notes from public links", () => {
    const stored = {
      id: "quote-internal-id",
      referenceNumber: "QT-202612-ABCDEF0123456789ABCDEF01",
      status: "submitted",
      customer: {
        id: "customer-internal-id",
        customerName: "Test Customer",
        businessName: "Example Works",
        phone: "+91 90000 00000",
        email: "private@example.test",
        projectType: "Corporate website",
        location: "Jamshedpur, Jharkhand",
        additionalRequirements: "Confidential internal requirement details",
      },
      selections: [{ serviceId: "svc-test", tierKey: "standard", quantity: 1, selectedAddOns: [], clientNote: "Private client note" }],
      pricingSnapshot: { items: [{ clientNote: "Private price note" }] , selectedCount: 0 },
      adminInternalNotes: "Private commercial margin note",
      revisions: [{
        id: "revision-1",
        quotationId: "quote-internal-id",
        versionNumber: 1,
        changedBy: "admin",
        changeSummary: "Internal review",
        statusAtSnapshot: "submitted",
        pricingSnapshot: { items: [{ clientNote: "Private historical note" }], selectedCount: 0 },
        adminNotes: "Do not disclose",
        createdAt: "2026-12-07T00:00:00.000Z",
      }],
      createdAt: "2026-12-07T00:00:00.000Z",
      updatedAt: "2026-12-07T00:00:00.000Z",
    } as unknown as StoredQuotation;

    const result = toPublicQuotation(stored);
    expect(result.customer).toEqual({
      customerName: "Test Customer",
      businessName: "Example Works",
      projectType: "Corporate website",
      location: "Jamshedpur, Jharkhand",
    });
    expect("adminInternalNotes" in result).toBe(false);
    expect("phone" in result.customer).toBe(false);
    expect("email" in result.customer).toBe(false);
    expect("additionalRequirements" in result.customer).toBe(false);
    expect("clientNote" in result.selections[0]).toBe(false);
    expect("clientNote" in result.pricingSnapshot.items[0]).toBe(false);
    expect("clientNote" in result.revisions[0].pricingSnapshot.items[0]).toBe(false);
    expect("adminNotes" in result.revisions[0]).toBe(false);
  });
});
