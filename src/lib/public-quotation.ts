import { PricingBreakdown, StoredQuotation } from "./types";

function stripPrivatePricingNotes(snapshot: PricingBreakdown): PricingBreakdown {
  return {
    ...snapshot,
    items: snapshot.items.map(({ clientNote: _clientNote, ...item }) => item),
  };
}

/**
 * Public quote links are bearer links. Return only information intended for a
 * shareable customer proposal; never expose contact data or internal notes.
 */
export function toPublicQuotation(quotation: StoredQuotation) {
  const {
    customerName,
    businessName,
    projectType,
    location,
  } = quotation.customer;
  const {
    phone: _phone,
    email: _email,
    id: _customerId,
    additionalRequirements: _additionalRequirements,
  } = quotation.customer;
  const {
    adminInternalNotes: _adminInternalNotes,
    revisions,
    selections,
    pricingSnapshot,
    ...publicFields
  } = quotation;

  return {
    ...publicFields,
    customer: { customerName, businessName, projectType, location },
    selections: selections.map(({ clientNote: _clientNote, ...selection }) => selection),
    pricingSnapshot: stripPrivatePricingNotes(pricingSnapshot),
    revisions: revisions.map(({ adminNotes: _adminNotes, pricingSnapshot: revisionPricing, ...revision }) => ({
      ...revision,
      pricingSnapshot: stripPrivatePricingNotes(revisionPricing),
    })),
  };
}
