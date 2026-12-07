import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { getPublicCatalogue, getQuotationByReference } from "@/db/database";
import { formatBillingLabel, formatDurationRange, formatINR, isPublicQuoteReference } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PublicQuoteReferencePage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  if (!isPublicQuoteReference(reference)) {
    notFound();
  }
  const quotation = getQuotationByReference(reference);
  if (!quotation) {
    notFound();
  }

  const catalogue = getPublicCatalogue();
  const p = quotation.pricingSnapshot;

  const statusBadgeColors: Record<string, string> = {
    submitted: "bg-indigo-50 text-indigo-900 border-indigo-200",
    under_review: "bg-amber-50 text-amber-900 border-amber-200",
    approved: "bg-emerald-50 text-emerald-900 border-emerald-200",
    rejected: "bg-red-50 text-red-900 border-red-200",
    expired: "bg-stone-100 text-stone-700 border-stone-200",
    draft: "bg-stone-100 text-stone-700 border-stone-200",
  };

  return (
    <div className="min-h-screen bg-[#F8F8F6]">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-stone-950"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{catalogue.settings.studioName} Storefront</span>
          </Link>
          <span className="font-mono text-xs font-semibold text-stone-500">
            {quotation.referenceNumber}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-semibold uppercase tracking-wide ${
                  statusBadgeColors[quotation.status] || statusBadgeColors.submitted
                }`}
              >
                Status: {quotation.status.replace("_", " ")}
              </span>
              <h1 className="mt-2 text-2xl font-bold text-stone-950">
                Quotation Summary · {quotation.referenceNumber}
              </h1>
              <p className="mt-1 text-sm text-stone-600">
                Prepared for{" "}
                <strong className="text-stone-900">
                  {quotation.customer.customerName}
                </strong>
                {quotation.customer.businessName
                  ? ` (${quotation.customer.businessName})`
                  : ""}{" "}
                · {quotation.customer.location}
              </p>
            </div>

            <div className="text-left sm:text-right text-xs text-stone-500">
              <div>
                Submitted{" "}
                {new Date(quotation.createdAt).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </div>
              {p.estimatedDurationMaxDays > 0 && (
                <div className="mt-1 inline-flex items-center gap-1 text-stone-700 font-medium">
                  <Clock className="h-3.5 w-3.5" />
                  <span>
                    Est.{" "}
                    {formatDurationRange(
                      p.estimatedDurationMinDays,
                      p.estimatedDurationMaxDays
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* If Admin has reviewed & added formal proposal notes */}
          {(quotation.adminConfirmedTotal ||
            quotation.adminTimelineNote ||
            quotation.adminPaymentMilestones ||
            quotation.adminScopeExclusions) && (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 space-y-2.5 text-xs text-stone-800">
              <div className="flex items-center gap-2 font-semibold text-emerald-950 text-sm">
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
                <span>Studio Commercial Review Notes</span>
              </div>
              {quotation.adminConfirmedTotal !== null &&
                quotation.adminConfirmedTotal !== undefined && (
                  <div>
                    <span className="font-semibold">
                      Confirmed Proposal Total:{" "}
                    </span>
                    <span className="text-sm font-bold text-emerald-950">
                      {formatINR(quotation.adminConfirmedTotal)}
                    </span>
                  </div>
                )}
              {quotation.adminTimelineNote && (
                <div>
                  <span className="font-semibold">Confirmed Timeline: </span>
                  {quotation.adminTimelineNote}
                </div>
              )}
              {quotation.adminPaymentMilestones && (
                <div>
                  <span className="font-semibold">Payment Milestones: </span>
                  {quotation.adminPaymentMilestones}
                </div>
              )}
              {quotation.adminScopeExclusions && (
                <div>
                  <span className="font-semibold">Exclusions & Terms: </span>
                  {quotation.adminScopeExclusions}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Locked Price Snapshot */}
        <div className="rounded-3xl border border-stone-200 bg-white overflow-hidden">
          <div className="border-b border-stone-200 bg-stone-50 px-6 py-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-700">
              Configured Service Phases ({p.selectedCount})
            </h2>
          </div>

          <div className="divide-y divide-stone-100 px-6">
            {p.items.map((item) => (
              <div key={item.serviceId} className="py-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="font-semibold text-stone-950">
                      Phase {item.phaseNumber}: {item.serviceName}{" "}
                      <span className="ml-1.5 rounded bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700">
                        {item.tierName}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {item.tierTagline}
                    </p>
                  </div>
                  <div className="text-right font-bold text-stone-950">
                    {formatINR(item.baseTotal)}
                    <span className="block text-[11px] font-normal text-stone-500">
                      {formatBillingLabel(item.billingCycle)}
                    </span>
                  </div>
                </div>

                <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {item.deliverablesSnapshot.map((del, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-1.5 text-xs text-stone-600"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                      <span>{del}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="border-t border-stone-200 bg-[#141416] px-6 py-6 text-stone-100">
            <div className="ml-auto max-w-sm space-y-2 text-xs">
              <div className="flex justify-between text-stone-300">
                <span>Development subtotal</span>
                <span>{formatINR(p.developmentSubtotal)}</span>
              </div>
              {p.contingencyPercent > 0 && (
                <div className="flex justify-between text-stone-400">
                  <span>Risk buffer ({p.contingencyPercent}%)</span>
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
                  <span>Optional monthly retainer</span>
                  <span>{formatINR(p.recurringMonthlySubtotal)} / month</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
