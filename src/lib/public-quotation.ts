import { StoredQuotation } from "./types";

/**
 * Public quote links are bearer links. Do not return customer contact details,
 * internal admin notes, or private revision notes from public endpoints.
 */
export function toPublicQuotation(quotation: StoredQuotation) {
  const { phone: _phone, email: _email, id: _customerId, ...publicCustomer } =
    quotation.customer;
  const {
    adminInternalNotes: _adminInternalNotes,
    revisions,
    ...publicFields
  } = quotation;

  return {
    ...publicFields,
    customer: publicCustomer,
    revisions: revisions.map(({ adminNotes: _adminNotes, ...revision }) => revision),
  };
}
