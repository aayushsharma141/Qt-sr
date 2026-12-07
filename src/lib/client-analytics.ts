"use client";

import { AnalyticsEventType } from "./types";

const STORAGE_KEY_SELECTIONS = "qt_builder_selections_v1";
const STORAGE_KEY_CUSTOMER_DRAFT = "qt_builder_customer_draft_v1";

export function loadPersistedSelections<T>(fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SELECTIONS);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function savePersistedSelections<T>(selections: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY_SELECTIONS,
      JSON.stringify(selections)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function clearPersistedSelections() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY_SELECTIONS);
  } catch {
    // ignore
  }
}

export function loadCustomerDraft<T>(fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_CUSTOMER_DRAFT);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export function saveCustomerDraft<T>(draft: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY_CUSTOMER_DRAFT,
      JSON.stringify(draft)
    );
  } catch {
    // ignore
  }
}

export function trackEvent(payload: {
  eventType: AnalyticsEventType;
  serviceId?: string;
  tierKey?: string;
  packageId?: string;
  quotationId?: string;
}) {
  if (typeof window === "undefined") return;
  fetch("/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => {});
}
