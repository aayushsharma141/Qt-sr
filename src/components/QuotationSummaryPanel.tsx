"use client";

import React from "react";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Lightbulb,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  DependencyIssue,
  PricingBreakdown,
  TierKey,
} from "@/lib/types";
import { formatBillingLabel, formatDurationRange, formatINR } from "@/lib/format";

interface QuotationSummaryPanelProps {
  pricing: PricingBreakdown;
  dependencyIssues: DependencyIssue[];
  onEditService: (serviceId: string) => void;
  onRemoveService: (serviceId: string) => void;
  onQuickResolveDependency: (
    targetServiceId: string,
    minTier?: TierKey
  ) => void;
  onProceedToSubmit: () => void;
  onClearAll: () => void;
  variant?: "desktop-sidebar" | "mobile-sheet";
}

export function QuotationSummaryPanel({
  pricing,
  dependencyIssues,
  onEditService,
  onRemoveService,
  onQuickResolveDependency,
  onProceedToSubmit,
  onClearAll,
  variant = "desktop-sidebar",
}: QuotationSummaryPanelProps) {
  const blockingIssues = dependencyIssues.filter((i) => i.blocking);
  const recommendationIssues = dependencyIssues.filter((i) => !i.blocking);

  return (
    <div
      className={
        variant === "desktop-sidebar"
          ? "rounded-2xl bg-[#141416] text-stone-100 shadow-xl border border-stone-800/80 overflow-hidden"
          : "bg-[#141416] text-stone-100 flex flex-col h-full"
      }
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-stone-800 px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-white">
              My Quotation
            </h2>
            <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
              {pricing.selectedCount}{" "}
              {pricing.selectedCount === 1 ? "selection" : "selections"}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-stone-400">
            Live project configuration & breakdown
          </p>
        </div>

        {pricing.selectedCount > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs text-stone-400 underline-offset-4 hover:text-stone-200 hover:underline"
          >
            Reset
          </button>
        )}
      </div>

      {/* Empty State */}
      {pricing.selectedCount === 0 ? (
        <div className="px-6 py-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-stone-800/90 text-stone-300">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="mt-4 text-xs uppercase tracking-wider text-stone-400">
            Your estimate
          </div>
          <div className="mt-1 text-3xl font-bold tracking-tight text-white">
            ₹0
          </div>
          <p className="mt-3 text-xs leading-relaxed text-stone-400">
            Your selections will appear here. Start with a curated starter blueprint
            or add individual phases from the catalogue.
          </p>
        </div>
      ) : (
        <div
          className={
            variant === "mobile-sheet"
              ? "flex-1 overflow-y-auto px-5 py-4 space-y-5"
              : "px-5 py-4 space-y-5"
          }
        >
          {/* Selected Items List */}
          <div className="max-h-[320px] space-y-2.5 overflow-y-auto pr-1">
            {pricing.items.map((item) => (
              <div
                key={item.serviceId}
                className="group rounded-xl border border-stone-800/90 bg-[#1C1C20] p-3.5 transition hover:border-stone-700"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-mono text-stone-500">
                        0{item.phaseNumber}
                      </span>
                      <span className="truncate text-sm font-medium text-white">
                        {item.serviceName}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-stone-400">
                      <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[11px] font-medium text-stone-200">
                        {item.tierName}
                      </span>
                      {item.quantity > 1 && <span>× {item.quantity}</span>}
                      {item.requiresAssessment && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                          Requires assessment
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-sm font-semibold text-white">
                      {formatINR(item.baseTotal)}
                    </div>
                    {item.billingCycle !== "one_time" && (
                      <div className="text-[10px] text-indigo-300">
                        {formatBillingLabel(item.billingCycle)}
                      </div>
                    )}
                  </div>
                </div>

                {/* Selected Add-ons inside item */}
                {item.addOnsSnapshot.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-stone-800/80 pt-2 text-[11px] text-stone-400">
                    {item.addOnsSnapshot.map((ao) => (
                      <div
                        key={ao.addOnId}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          + {ao.name}
                          {ao.quantity > 1 ? ` (×${ao.quantity})` : ""}
                          {ao.isExternalExpense ? " [External]" : ""}
                        </span>
                        <span className="shrink-0 text-stone-300">
                          {formatINR(ao.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quick item actions */}
                <div className="mt-2.5 flex items-center justify-between border-t border-stone-800/60 pt-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onEditService(item.serviceId)}
                    className="inline-flex items-center gap-1 font-medium text-indigo-300 hover:text-indigo-200"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    Customize tier / add-ons
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveService(item.serviceId)}
                    aria-label={`Remove ${item.serviceName}`}
                    className="inline-flex items-center gap-1 text-stone-500 hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Blocking Dependency Warnings */}
          {blockingIssues.length > 0 && (
            <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-950/40 p-3.5 text-xs text-amber-200">
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Action needed to complete scope</span>
              </div>
              {blockingIssues.map((issue) => (
                <div key={issue.ruleId} className="space-y-2 pt-1">
                  <p className="leading-relaxed text-amber-100/90">
                    {issue.reason}
                  </p>
                  {issue.type === "requires" && (
                    <button
                      type="button"
                      onClick={() =>
                        onQuickResolveDependency(
                          issue.targetServiceId,
                          issue.minTargetTier
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/30"
                    >
                      <Plus className="h-3 w-3" />
                      Add {issue.targetServiceName}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Helpful Non-Blocking Recommendations */}
          {blockingIssues.length === 0 && recommendationIssues.length > 0 && (
            <div className="rounded-xl border border-stone-800 bg-stone-900/70 p-3 text-xs text-stone-300">
              <div className="flex items-start gap-2">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
                <div className="flex-1">
                  <span className="font-medium text-stone-200">
                    Suggested companion:{" "}
                  </span>
                  {recommendationIssues[0].reason}
                  <button
                    type="button"
                    onClick={() =>
                      onQuickResolveDependency(
                        recommendationIssues[0].targetServiceId
                      )
                    }
                    className="ml-1.5 font-semibold text-indigo-300 underline-offset-2 hover:underline"
                  >
                    + Add {recommendationIssues[0].targetServiceName}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Structured Cost Breakdown */}
          <div className="space-y-2 border-t border-stone-800 pt-4 text-xs">
            <div className="flex items-center justify-between text-stone-300">
              <span>Development subtotal (one-time)</span>
              <span className="font-medium text-white">
                {formatINR(pricing.developmentSubtotal)}
              </span>
            </div>

            {pricing.contingencyPercent > 0 && (
              <div className="flex items-center justify-between text-stone-400">
                <span>Risk & scope buffer ({pricing.contingencyPercent}%)</span>
                <span>{formatINR(pricing.contingencyAmount)}</span>
              </div>
            )}

            {pricing.discountAmount > 0 && (
              <div className="flex items-center justify-between text-emerald-400">
                <span>{pricing.discountLabel || "Authorized discount"}</span>
                <span>-{formatINR(pricing.discountAmount)}</span>
              </div>
            )}

            {pricing.taxPercent > 0 && (
              <div className="flex items-center justify-between text-stone-400">
                <span>{pricing.taxLabel}</span>
                <span>{formatINR(pricing.taxAmount)}</span>
              </div>
            )}

            {/* Primary Estimated One-Time Total */}
            <div className="mt-3 flex items-baseline justify-between border-t border-stone-800 pt-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                  Estimated project total
                </div>
                {pricing.estimatedDurationMaxDays > 0 && (
                  <div className="mt-0.5 flex items-center gap-1 text-[11px] text-stone-400">
                    <Clock className="h-3 w-3" />
                    <span>
                      Est.{" "}
                      {formatDurationRange(
                        pricing.estimatedDurationMinDays,
                        pricing.estimatedDurationMaxDays
                      )}
                    </span>
                  </div>
                )}
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold tracking-tight text-white">
                  {formatINR(pricing.oneTimeTotalWithTax)}
                </div>
                <div className="text-[10px] text-stone-400">
                  {pricing.taxPercent > 0
                    ? `Incl. ${pricing.taxLabel}`
                    : "Excl. applicable taxes"}
                </div>
              </div>
            </div>

            {/* Strictly Separated Recurring Charges */}
            {pricing.recurringMonthlySubtotal > 0 && (
              <div className="mt-2 flex items-center justify-between rounded-lg bg-indigo-950/50 border border-indigo-800/40 px-3 py-2 text-indigo-200">
                <span>Optional monthly retainer</span>
                <span className="font-semibold">
                  {formatINR(pricing.recurringMonthlySubtotal)} / mo
                </span>
              </div>
            )}

            {/* Strictly Separated External Third-Party Expenses */}
            {pricing.externalExpensesEstimate > 0 && (
              <div className="mt-1.5 flex items-center justify-between rounded-lg bg-stone-900 border border-stone-800 px-3 py-2 text-stone-300">
                <span>Est. 3rd-party pass-through costs</span>
                <span className="font-semibold">
                  {formatINR(pricing.externalExpensesEstimate)}
                </span>
              </div>
            )}

            {pricing.hasAssessmentItems && (
              <p className="pt-1 text-[11px] leading-relaxed text-amber-300/90">
                * Includes phase(s) marked <em>Requires assessment</em>. Final scope
                and pricing will be confirmed after review.
              </p>
            )}
          </div>

          {/* Primary CTA */}
          <div className="pt-1">
            <button
              type="button"
              disabled={blockingIssues.length > 0}
              onClick={onProceedToSubmit}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-stone-950 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Review & Request Formal Quote</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-2 text-center text-[11px] text-stone-500">
              No payment or login required · Subject to scope validation
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
