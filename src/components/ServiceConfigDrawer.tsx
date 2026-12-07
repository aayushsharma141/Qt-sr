"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Info,
  Minus,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  SelectedAddOnConfig,
  SelectedServiceConfig,
  ServiceWithDetails,
  TierKey,
} from "@/lib/types";
import { cn, formatBillingLabel, formatDurationRange, formatINR } from "@/lib/format";
import { isTierAtLeast } from "@/lib/pricing-engine";

interface ServiceConfigDrawerProps {
  service: ServiceWithDetails | null;
  categoryName?: string;
  currentSelection?: SelectedServiceConfig;
  onClose: () => void;
  onApplySelection: (config: SelectedServiceConfig) => void;
  onRemoveSelection: (serviceId: string) => void;
}

export function ServiceConfigDrawer({
  service,
  categoryName,
  currentSelection,
  onClose,
  onApplySelection,
  onRemoveSelection,
}: ServiceConfigDrawerProps) {
  const defaultTierKey: TierKey =
    currentSelection?.tierKey ||
    service?.tiers.find((t) => t.isRecommended)?.tierKey ||
    service?.tiers[0]?.tierKey ||
    "standard";

  const [selectedTierKey, setSelectedTierKey] = useState<TierKey>(defaultTierKey);
  const [quantity, setQuantity] = useState<number>(
    currentSelection?.quantity ?? 1
  );
  const [selectedAddOns, setSelectedAddOns] = useState<SelectedAddOnConfig[]>(
    currentSelection?.selectedAddOns ?? []
  );
  const [clientNote, setClientNote] = useState<string>(
    currentSelection?.clientNote ?? ""
  );

  useEffect(() => {
    if (!service) return;
    const initialTier =
      currentSelection?.tierKey ||
      service.tiers.find((t) => t.isRecommended)?.tierKey ||
      service.tiers[0]?.tierKey ||
      "standard";
    setSelectedTierKey(initialTier);
    setQuantity(currentSelection?.quantity ?? 1);
    setSelectedAddOns(currentSelection?.selectedAddOns ?? []);
    setClientNote(currentSelection?.clientNote ?? "");
  }, [service, currentSelection]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (service) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [service, onClose]);

  if (!service) return null;

  const activeTier =
    service.tiers.find((t) => t.tierKey === selectedTierKey) || service.tiers[0];

  const toggleAddOn = (addOnId: string) => {
    setSelectedAddOns((prev) => {
      const exists = prev.find((a) => a.addOnId === addOnId);
      if (exists) {
        return prev.filter((a) => a.addOnId !== addOnId);
      }
      return [...prev, { addOnId, quantity: 1 }];
    });
  };

  const updateAddOnQty = (addOnId: string, delta: number, maxQty: number) => {
    setSelectedAddOns((prev) =>
      prev.map((a) =>
        a.addOnId === addOnId
          ? {
              ...a,
              quantity: Math.min(maxQty, Math.max(1, a.quantity + delta)),
            }
          : a
      )
    );
  };

  const addOnTotal = selectedAddOns.reduce((sum, sel) => {
    const def = service.addOns.find((a) => a.id === sel.addOnId);
    return sum + (def ? def.price * sel.quantity : 0);
  }, 0);

  const previewTotal = (activeTier?.price ?? 0) * quantity + addOnTotal;

  const handleSave = () => {
    onApplySelection({
      serviceId: service.id,
      tierKey: selectedTierKey,
      quantity,
      selectedAddOns,
      clientNote: clientNote.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px] transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-service-title"
      onClick={onClose}
    >
      <div
        className="relative flex h-full w-full max-w-2xl flex-col bg-[#F8F8F6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top sticky header */}
        <div className="flex items-start justify-between border-b border-stone-200 bg-white px-5 py-4 sm:px-7">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-stone-500">
              <span>Phase {service.phaseNumber}</span>
              {categoryName && (
                <>
                  <span>·</span>
                  <span>{categoryName}</span>
                </>
              )}
              {service.billingCycle !== "one_time" && (
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                  Recurring {formatBillingLabel(service.billingCycle)}
                </span>
              )}
            </div>
            <h2
              id="drawer-service-title"
              className="mt-1 text-xl font-semibold tracking-tight text-stone-900 sm:text-2xl"
            >
              {service.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close service configurator"
            className="rounded-xl border border-stone-200 p-2 text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-7 space-y-7">
          {/* Plain-English overview */}
          <div className="rounded-2xl border border-stone-200/90 bg-white p-5">
            <p className="text-sm leading-relaxed text-stone-700">
              {service.detailedDescription}
            </p>
            <div className="mt-3.5 flex items-start gap-2.5 rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" />
              <span>
                <strong className="font-medium text-stone-800">
                  When to include this:{" "}
                </strong>
                {service.whoNeedsThis}
              </span>
            </div>
          </div>

          {/* 3-Tier side-by-side / stacked comparison */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-stone-800">
                1. Choose Configuration Level
              </h3>
              {service.isIllustrativePricing && (
                <span className="text-[11px] text-stone-500">
                  Illustrative rate card
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {service.tiers.map((tier) => {
                const isChosen = tier.tierKey === selectedTierKey;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setSelectedTierKey(tier.tierKey)}
                    className={cn(
                      "group relative flex flex-col justify-between rounded-2xl border p-4 text-left transition-all",
                      isChosen
                        ? "border-indigo-900 bg-white ring-2 ring-indigo-900/15 shadow-sm"
                        : "border-stone-200 bg-white/80 hover:border-stone-300 hover:bg-white"
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-stone-900">
                          {tier.name}
                        </span>
                        {tier.isRecommended && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-900">
                            <Sparkles className="h-2.5 w-2.5" />
                            Popular
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-xl font-bold tracking-tight text-stone-950">
                          {formatINR(tier.price)}
                        </span>
                        {tier.billingCycle !== "one_time" && (
                          <span className="text-xs text-stone-500">
                            {formatBillingLabel(tier.billingCycle)}
                          </span>
                        )}
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-stone-600">
                        {tier.tagline}
                      </p>
                    </div>

                    <div className="mt-4 space-y-1.5 border-t border-stone-100 pt-3 text-[11px] text-stone-500">
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-stone-400" />
                        <span>
                          {formatDurationRange(
                            tier.deliveryDaysMin,
                            tier.deliveryDaysMax
                          )}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <RefreshCw className="h-3.5 w-3.5 text-stone-400" />
                        <span>
                          {tier.revisionsIncluded}{" "}
                          {tier.revisionsIncluded === 1
                            ? "revision round"
                            : "revision rounds"}
                        </span>
                      </div>
                      {tier.requiresAssessment && (
                        <div className="flex items-center gap-1 font-medium text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>Requires assessment</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {activeTier?.requiresAssessment && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <span className="font-semibold">Requires technical assessment: </span>
                  {activeTier.assessmentNote ||
                    "Final effort and pricing for this tier will be validated during scope review."}
                </div>
              </div>
            )}
          </div>

          {/* Included Deliverables for Selected Tier */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-900">
                What&apos;s included in {activeTier?.name}
              </h3>
              <span className="text-xs text-stone-500">
                Deliverables checklist
              </span>
            </div>

            <ul className="mt-3.5 space-y-2.5">
              {service.deliverables.map((del) => {
                const included =
                  del.tierKey === "all" ||
                  (activeTier && isTierAtLeast(activeTier.tierKey, del.tierKey));

                return (
                  <li
                    key={del.id}
                    className={cn(
                      "flex items-start gap-2.5 text-sm transition-opacity",
                      included ? "text-stone-800" : "text-stone-400 line-through"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px]",
                        included
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-stone-100 text-stone-400"
                      )}
                    >
                      {included ? <Check className="h-3 w-3" /> : "–"}
                    </span>
                    <div className="flex-1">
                      <span>{del.title}</span>
                      {!included && del.tierKey !== "all" && (
                        <span className="ml-2 inline-block no-underline rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-stone-500">
                          {del.tierKey}+
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Optional Add-ons */}
          {service.addOns.length > 0 && (
            <div>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-stone-800">
                2. Optional Enhancements & Pass-Throughs
              </h3>
              <div className="space-y-2.5">
                {service.addOns.map((ao) => {
                  const chosen = selectedAddOns.find(
                    (s) => s.addOnId === ao.id
                  );
                  return (
                    <div
                      key={ao.id}
                      className={cn(
                        "rounded-2xl border p-4 transition",
                        chosen
                          ? "border-indigo-900/60 bg-white shadow-xs"
                          : "border-stone-200 bg-white/80 hover:border-stone-300"
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex flex-1 cursor-pointer items-start gap-3">
                          <input
                            type="checkbox"
                            checked={Boolean(chosen)}
                            onChange={() => toggleAddOn(ao.id)}
                            className="mt-1 h-4 w-4 rounded border-stone-300 text-indigo-900 focus:ring-indigo-900"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-stone-900">
                                {ao.name}
                              </span>
                              {ao.isExternalExpense && (
                                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                                  External 3rd-party cost
                                </span>
                              )}
                              {ao.requiresAssessment && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                  Requires assessment
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-stone-600">
                              {ao.description}
                            </p>
                          </div>
                        </label>

                        <div className="text-right">
                          <div className="text-sm font-semibold text-stone-900">
                            +{formatINR(ao.price)}
                          </div>
                          {ao.unitLabel && (
                            <div className="text-[11px] text-stone-500">
                              per {ao.unitLabel}
                            </div>
                          )}
                        </div>
                      </div>

                      {chosen && ao.supportsQuantity && (
                        <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-3 pl-7">
                          <span className="text-xs text-stone-600">
                            Quantity ({ao.unitLabel || "units"})
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateAddOnQty(ao.id, -1, ao.maxQuantity)
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-6 text-center text-sm font-semibold">
                              {chosen.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateAddOnQty(ao.id, 1, ao.maxQuantity)
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional service-specific quantity if enabled */}
          {service.supportsMultipleQuantity && (
            <div className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-4">
              <div>
                <div className="text-sm font-medium text-stone-900">
                  Quantity ({service.quantityUnitLabel || "units"})
                </div>
                <div className="text-xs text-stone-500">
                  Up to {service.maxQuantity} units
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-semibold">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(service.maxQuantity, q + 1))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Optional brief note for this specific phase */}
          <div>
            <label
              htmlFor="service-client-note"
              className="block text-xs font-semibold uppercase tracking-wider text-stone-700"
            >
              Optional Note for {service.name}
            </label>
            <input
              id="service-client-note"
              type="text"
              value={clientNote}
              onChange={(e) => setClientNote(e.target.value)}
              placeholder="e.g., Need bilingual English + Marathi hero copy, or Zoho CRM sync..."
              maxLength={400}
              className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-indigo-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Sticky footer actions */}
        <div className="border-t border-stone-200 bg-white px-5 py-4 sm:px-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs text-stone-500">
                Selected configuration ({activeTier?.name})
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-stone-950">
                  {formatINR(previewTotal)}
                </span>
                {service.billingCycle !== "one_time" && (
                  <span className="text-xs text-stone-500">
                    {formatBillingLabel(service.billingCycle)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {currentSelection && (
                <button
                  type="button"
                  onClick={() => {
                    onRemoveSelection(service.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </button>
              )}

              <button
                type="button"
                onClick={handleSave}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-950 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-900"
              >
                <Check className="h-4 w-4" />
                {currentSelection
                  ? "Update Configuration"
                  : "Add to My Quotation"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
