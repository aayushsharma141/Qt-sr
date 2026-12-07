"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MessageSquareHeart,
  Printer,
  RotateCcw,
} from "lucide-react";
import { StoredQuotation, StudioSettings } from "@/lib/types";
import { cn, formatBillingLabel, formatDurationRange, formatINR } from "@/lib/format";

interface QuotationConfirmationViewProps {
  quotation: StoredQuotation;
  settings: StudioSettings;
  onStartNewConfiguration: () => void;
}

export function QuotationConfirmationView({
  quotation,
  settings,
  onStartNewConfiguration,
}: QuotationConfirmationViewProps) {
  const [copied, setCopied] = useState(false);
  const [easeRating, setEaseRating] = useState<
    "very_easy" | "mostly_clear" | "needed_help" | null
  >(quotation.feedback?.easeRating ?? null);
  const [feedbackComment, setFeedbackComment] = useState(
    quotation.feedback?.comment ?? ""
  );
  const [feedbackSaved, setFeedbackSaved] = useState(
    Boolean(quotation.feedback)
  );
  const [savingFeedback, setSavingFeedback] = useState(false);

  const copyRef = () => {
    navigator.clipboard?.writeText(quotation.referenceNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadTextSummary = () => {
    const p = quotation.pricingSnapshot;
    const lines: string[] = [
      `${settings.studioName.toUpperCase()} — ESTIMATED QUOTATION REQUEST SUMMARY`,
      `Reference ID: ${quotation.referenceNumber}`,
      `Date: ${new Date(quotation.createdAt).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })}`,
      `Status: ${quotation.status.toUpperCase()} (Subject to scope review)`,
      "",
      `Prepared For: ${quotation.customer.customerName}${
        quotation.customer.businessName
          ? ` (${quotation.customer.businessName})`
          : ""
      }`,
      `Phone: ${quotation.customer.phone}`,
      `Location: ${quotation.customer.location}`,
      `Project Type: ${quotation.customer.projectType}`,
      "",
      "SELECTED SERVICE PHASES:",
      "------------------------------------------------------------",
    ];

    for (const item of p.items) {
      lines.push(
        `• Phase ${item.phaseNumber}: ${item.serviceName} [${item.tierName}] — ${formatINR(
          item.baseTotal
        )} (${formatBillingLabel(item.billingCycle)})`
      );
      for (const del of item.deliverablesSnapshot) {
        lines.push(`    - ${del}`);
      }
      for (const ao of item.addOnsSnapshot) {
        lines.push(
          `    + Add-on: ${ao.name}${
            ao.quantity > 1 ? ` x${ao.quantity}` : ""
          } — ${formatINR(ao.lineTotal)}`
        );
      }
      lines.push("");
    }

    lines.push("------------------------------------------------------------");
    lines.push(`Development Subtotal (One-Time): ${formatINR(p.developmentSubtotal)}`);
    if (p.contingencyPercent > 0) {
      lines.push(
        `Risk & Contingency Buffer (${p.contingencyPercent}%): ${formatINR(
          p.contingencyAmount
        )}`
      );
    }
    if (p.taxPercent > 0) {
      lines.push(`${p.taxLabel}: ${formatINR(p.taxAmount)}`);
    }
    lines.push(`ESTIMATED PROJECT TOTAL: ${formatINR(p.oneTimeTotalWithTax)}`);
    if (p.recurringMonthlySubtotal > 0) {
      lines.push(
        `Optional Recurring Retainer: ${formatINR(p.recurringMonthlySubtotal)} / month`
      );
    }
    if (p.externalExpensesEstimate > 0) {
      lines.push(
        `Est. 3rd-Party Pass-Through Costs: ${formatINR(p.externalExpensesEstimate)}`
      );
    }
    lines.push("");
    lines.push(`Commercial Note: ${settings.commercialTermsSummary}`);

    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${quotation.referenceNumber}-estimate-summary.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!easeRating) return;
    setSavingFeedback(true);
    try {
      const res = await fetch(
        `/api/quotations/${encodeURIComponent(quotation.referenceNumber)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            easeRating,
            comment: feedbackComment,
          }),
        }
      );
      if (res.ok) {
        setFeedbackSaved(true);
      }
    } finally {
      setSavingFeedback(false);
    }
  };

  const p = quotation.pricingSnapshot;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Top Confirmation Banner */}
      <div className="rounded-3xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                Quotation Request Received
              </span>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-stone-950 sm:text-3xl">
                Thank you, {quotation.customer.customerName}.
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-600 max-w-xl">
                Your configured scope and price snapshot have been saved. We will
                review your requirements and follow up with a formal commercial
                proposal, timeline milestones, and confirmed deliverables.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-left sm:text-right shrink-0">
            <div className="text-[11px] font-medium uppercase tracking-wider text-stone-500">
              Reference Number
            </div>
            <div className="mt-1 flex items-center gap-2 sm:justify-end">
              <span className="font-mono text-base font-bold text-indigo-950">
                {quotation.referenceNumber}
              </span>
              <button
                type="button"
                onClick={copyRef}
                title="Copy reference number"
                className="rounded-lg border border-stone-200 bg-white p-1.5 text-stone-600 hover:text-stone-950 no-print"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Action bar */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-stone-100 pt-5 no-print">
          <button
            type="button"
            onClick={downloadTextSummary}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-900"
          >
            <Download className="h-4 w-4" />
            Download Estimate Summary
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <Printer className="h-4 w-4" />
            Print / Save as PDF
          </button>
          <a
            href={`/quote/${encodeURIComponent(quotation.referenceNumber)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Permanent Reference Link
          </a>
          <button
            type="button"
            onClick={onStartNewConfiguration}
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Build another estimate
          </button>
        </div>
      </div>

      {/* Stored Snapshot Breakdown */}
      <div className="rounded-3xl border border-stone-200 bg-white overflow-hidden">
        <div className="border-b border-stone-200 bg-stone-50/70 px-6 py-4 sm:px-8 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              Submitted Configuration Snapshot
            </h2>
            <p className="text-xs text-stone-500">
              Locked at submission rates · {quotation.customer.projectType} ·{" "}
              {quotation.customer.location}
            </p>
          </div>
          {p.estimatedDurationMaxDays > 0 && (
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-900">
              Indicative Timeline:{" "}
              {formatDurationRange(
                p.estimatedDurationMinDays,
                p.estimatedDurationMaxDays
              )}
            </span>
          )}
        </div>

        <div className="divide-y divide-stone-100 px-6 sm:px-8">
          {p.items.map((item) => (
            <div key={item.serviceId} className="py-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-stone-400">
                      Phase {item.phaseNumber}
                    </span>
                    <h3 className="text-base font-semibold text-stone-900">
                      {item.serviceName}
                    </h3>
                    <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700">
                      {item.tierName}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    {item.tierTagline}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <div className="text-base font-bold text-stone-950">
                    {formatINR(item.baseTotal)}
                  </div>
                  <div className="text-[11px] text-stone-500">
                    {formatBillingLabel(item.billingCycle)}
                  </div>
                </div>
              </div>

              <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {item.deliverablesSnapshot.map((d, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-stone-600"
                  >
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>

              {item.addOnsSnapshot.length > 0 && (
                <div className="mt-3 rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs space-y-1">
                  {item.addOnsSnapshot.map((ao) => (
                    <div
                      key={ao.addOnId}
                      className="flex items-center justify-between text-stone-700"
                    >
                      <span>
                        + {ao.name}
                        {ao.quantity > 1 ? ` (×${ao.quantity})` : ""}
                        {ao.isExternalExpense
                          ? " [External pass-through]"
                          : ""}
                      </span>
                      <span className="font-medium">
                        {formatINR(ao.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Summary Footer */}
        <div className="border-t border-stone-200 bg-stone-950 px-6 py-6 text-stone-100 sm:px-8">
          <div className="ml-auto max-w-sm space-y-2 text-xs">
            <div className="flex justify-between text-stone-300">
              <span>Development subtotal</span>
              <span>{formatINR(p.developmentSubtotal)}</span>
            </div>
            {p.contingencyPercent > 0 && (
              <div className="flex justify-between text-stone-400">
                <span>Risk & contingency buffer ({p.contingencyPercent}%)</span>
                <span>{formatINR(p.contingencyAmount)}</span>
              </div>
            )}
            {p.taxPercent > 0 && (
              <div className="flex justify-between text-stone-400">
                <span>{p.taxLabel}</span>
                <span>{formatINR(p.taxAmount)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-stone-800 pt-3">
              <span className="text-sm font-semibold text-white">
                Estimated One-Time Total
              </span>
              <span className="text-2xl font-bold text-white">
                {formatINR(p.oneTimeTotalWithTax)}
              </span>
            </div>
            {p.recurringMonthlySubtotal > 0 && (
              <div className="flex justify-between text-indigo-300 pt-1">
                <span>Optional monthly support retainer</span>
                <span className="font-semibold">
                  {formatINR(p.recurringMonthlySubtotal)} / month
                </span>
              </div>
            )}
            {p.externalExpensesEstimate > 0 && (
              <div className="flex justify-between text-stone-400 pt-1">
                <span>Estimated 3rd-party direct expenses</span>
                <span>{formatINR(p.externalExpensesEstimate)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Spec Section 10: Single-question optional post-submission customer feedback */}
      <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 no-print">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-900">
          <MessageSquareHeart className="h-4 w-4" />
          <span>Quick 10-Second Feedback (Optional)</span>
        </div>

        {feedbackSaved ? (
          <p className="mt-2 text-sm text-emerald-800 font-medium">
            Thank you for sharing your feedback! We use this to keep our service
            descriptions and pricing clearer.
          </p>
        ) : (
          <form onSubmit={submitFeedback} className="mt-3 space-y-4">
            <p className="text-base font-semibold text-stone-900">
              Was it easy to understand and customize your project estimate?
            </p>

            <div className="flex flex-wrap gap-2.5">
              {[
                { id: "very_easy", label: "Yes, very clear & easy" },
                { id: "mostly_clear", label: "Mostly clear" },
                { id: "needed_help", label: "Some options needed more clarity" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setEaseRating(
                      opt.id as "very_easy" | "mostly_clear" | "needed_help"
                    )
                  }
                  className={cn(
                    "rounded-xl border px-4 py-2 text-xs font-semibold transition",
                    easeRating === opt.id
                      ? "border-indigo-950 bg-indigo-950 text-white"
                      : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {easeRating && (
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={feedbackComment}
                  onChange={(e) => setFeedbackComment(e.target.value)}
                  placeholder="Optional short comment — anything we could explain better?"
                  className="flex-1 rounded-xl border border-stone-200 px-3.5 py-2 text-sm focus:border-indigo-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingFeedback}
                  className="rounded-xl bg-stone-900 px-5 py-2 text-xs font-semibold text-white hover:bg-stone-800"
                >
                  {savingFeedback ? "Saving..." : "Send Feedback"}
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
