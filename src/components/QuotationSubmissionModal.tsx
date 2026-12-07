"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import {
  CustomerDetailsInput,
  PricingBreakdown,
  SelectedServiceConfig,
  StoredQuotation,
  StudioSettings,
} from "@/lib/types";
import { formatBillingLabel, formatDurationRange, formatINR } from "@/lib/format";
import { loadCustomerDraft, saveCustomerDraft } from "@/lib/client-analytics";

interface QuotationSubmissionModalProps {
  open: boolean;
  settings: StudioSettings;
  selections: SelectedServiceConfig[];
  pricing: PricingBreakdown;
  onClose: () => void;
  onSubmitted: (quotation: StoredQuotation) => void;
}

const PROJECT_TYPES = [
  "New Business / Corporate Website",
  "Website Redesign & Modernization",
  "Service Marketplace / Booking Platform",
  "Product Catalogue / B2B Inquiry Portal",
  "Web Application + Business Automation",
  "Custom Scope / Not Sure Yet",
];

export function QuotationSubmissionModal({
  open,
  settings,
  selections,
  pricing,
  onClose,
  onSubmitted,
}: QuotationSubmissionModalProps) {
  const [form, setForm] = useState<CustomerDetailsInput>(() =>
    loadCustomerDraft<CustomerDetailsInput>({
      customerName: "",
      businessName: "",
      phone: "",
      email: "",
      projectType: PROJECT_TYPES[0],
      location: "",
      additionalRequirements: "",
    })
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!open) return null;

  const updateField = <K extends keyof CustomerDetailsInput>(
    key: K,
    value: CustomerDetailsInput[K]
  ) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      saveCustomerDraft(next);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: form,
          selections,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(
          data?.error || "Please check your details and try again."
        );
        setSubmitting(false);
        return;
      }

      onSubmitted(data.quotation);
    } catch {
      setErrorMessage("Network error while submitting quotation. Please retry.");
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submission-modal-title"
    >
      <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-10 flex items-center justify-center">
        <div className="w-full max-w-4xl overflow-hidden rounded-3xl bg-[#F8F8F6] shadow-2xl border border-stone-200">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-4 sm:px-8">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-950"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to configurator
            </button>
            <div className="text-xs font-medium text-stone-500">
              Step 2 of 2 · Review & Submit Request
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left: Complete Scope & Price Review */}
            <div className="border-b border-stone-200 bg-white p-6 sm:p-8 lg:col-span-5 lg:border-b-0 lg:border-r">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-900">
                <FileText className="h-4 w-4" />
                <span>Selected Scope Summary</span>
              </div>
              <h3 className="mt-1 text-lg font-semibold text-stone-900">
                {pricing.selectedCount}{" "}
                {pricing.selectedCount === 1 ? "Service Phase" : "Service Phases"}
              </h3>

              <div className="mt-4 space-y-3 max-h-[300px] overflow-y-auto pr-1">
                {pricing.items.map((item) => (
                  <div
                    key={item.serviceId}
                    className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-stone-900">
                          {item.serviceName}
                        </div>
                        <div className="text-stone-500">
                          {item.tierName} configuration
                          {item.quantity > 1 ? ` × ${item.quantity}` : ""}
                        </div>
                      </div>
                      <div className="text-right font-semibold text-stone-900">
                        {formatINR(item.baseTotal)}
                        {item.billingCycle !== "one_time" && (
                          <span className="block text-[10px] font-normal text-stone-500">
                            {formatBillingLabel(item.billingCycle)}
                          </span>
                        )}
                      </div>
                    </div>

                    {item.addOnsSnapshot.length > 0 && (
                      <ul className="mt-2 space-y-1 border-t border-stone-200/70 pt-1.5 text-[11px] text-stone-600">
                        {item.addOnsSnapshot.map((ao) => (
                          <li
                            key={ao.addOnId}
                            className="flex justify-between gap-2"
                          >
                            <span>
                              + {ao.name}
                              {ao.quantity > 1 ? ` (×${ao.quantity})` : ""}
                            </span>
                            <span>{formatINR(ao.lineTotal)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="mt-5 space-y-2 border-t border-stone-200 pt-4 text-xs">
                <div className="flex justify-between text-stone-600">
                  <span>Development subtotal</span>
                  <span className="font-medium text-stone-900">
                    {formatINR(pricing.developmentSubtotal)}
                  </span>
                </div>
                {pricing.contingencyPercent > 0 && (
                  <div className="flex justify-between text-stone-600">
                    <span>Risk buffer ({pricing.contingencyPercent}%)</span>
                    <span>{formatINR(pricing.contingencyAmount)}</span>
                  </div>
                )}
                {pricing.taxPercent > 0 && (
                  <div className="flex justify-between text-stone-600">
                    <span>{pricing.taxLabel}</span>
                    <span>{formatINR(pricing.taxAmount)}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between border-t border-stone-200 pt-3">
                  <span className="text-sm font-semibold text-stone-900">
                    Estimated project total
                  </span>
                  <span className="text-xl font-bold text-indigo-950">
                    {formatINR(pricing.oneTimeTotalWithTax)}
                  </span>
                </div>

                {pricing.recurringMonthlySubtotal > 0 && (
                  <div className="flex justify-between text-indigo-900 font-medium pt-1">
                    <span>Recurring care retainer</span>
                    <span>{formatINR(pricing.recurringMonthlySubtotal)} / month</span>
                  </div>
                )}

                {pricing.externalExpensesEstimate > 0 && (
                  <div className="flex justify-between text-stone-600 pt-1">
                    <span>Est. 3rd-party direct costs</span>
                    <span>{formatINR(pricing.externalExpensesEstimate)}</span>
                  </div>
                )}

                {pricing.estimatedDurationMaxDays > 0 && (
                  <div className="mt-2 flex items-center gap-1.5 text-stone-500">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      Indicative delivery:{" "}
                      {formatDurationRange(
                        pricing.estimatedDurationMinDays,
                        pricing.estimatedDurationMaxDays
                      )}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-5 rounded-xl bg-stone-100/90 p-3.5 text-[11px] leading-relaxed text-stone-600">
                <strong className="font-semibold text-stone-800">
                  Commercial Clarity:{" "}
                </strong>
                {settings.commercialTermsSummary}
              </div>
            </div>

            {/* Right: Deliberately Short Project Enquiry Form */}
            <form
              onSubmit={handleSubmit}
              className="p-6 sm:p-8 lg:col-span-7 space-y-5"
            >
              <div>
                <h2
                  id="submission-modal-title"
                  className="text-xl font-semibold tracking-tight text-stone-950 sm:text-2xl"
                >
                  Request Your Formal Quotation
                </h2>
                <p className="mt-1 text-sm text-stone-600">
                  Share essential contact details so we can validate your selected
                  scope and send a formal proposal with milestones.
                </p>
              </div>

              {errorMessage && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-stone-800">
                    Your Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.customerName}
                    onChange={(e) => updateField("customerName", e.target.value)}
                    placeholder="e.g., Priya Kulkarni"
                    className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-indigo-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-800">
                    Business / Organization{" "}
                    <span className="font-normal text-stone-400">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={form.businessName || ""}
                    onChange={(e) => updateField("businessName", e.target.value)}
                    placeholder="e.g., Kulkarni Healthcare"
                    className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-indigo-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-800">
                    Phone / WhatsApp Number <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-indigo-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-800">
                    Email Address{" "}
                    <span className="font-normal text-stone-400">(optional)</span>
                  </label>
                  <input
                    type="email"
                    value={form.email || ""}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder="priya@company.in"
                    className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-indigo-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-800">
                    Project Type <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={form.projectType}
                    onChange={(e) => updateField("projectType", e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-indigo-900 focus:outline-none"
                  >
                    {PROJECT_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-800">
                    City / Location <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.location}
                    onChange={(e) => updateField("location", e.target.value)}
                    placeholder="e.g., Pune, Maharashtra"
                    className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-indigo-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-800">
                  Additional Project Context{" "}
                  <span className="font-normal text-stone-400">(optional)</span>
                </label>
                <textarea
                  rows={3}
                  value={form.additionalRequirements || ""}
                  onChange={(e) =>
                    updateField("additionalRequirements", e.target.value)
                  }
                  placeholder="Share existing website link, launch deadline, or specific questions..."
                  className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-indigo-900 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-xs text-stone-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>Price snapshot saved with unique reference ID</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-950 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-900 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating Reference...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Submit Quotation Request
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
