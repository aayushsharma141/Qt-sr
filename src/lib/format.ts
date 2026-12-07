import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  return inrFormatter.format(Math.round(amount));
}

export function formatDurationRange(minDays: number, maxDays: number): string {
  if (minDays <= 0 && maxDays <= 0) return "Ongoing";
  if (minDays === maxDays) {
    return `${minDays} ${minDays === 1 ? "day" : "days"}`;
  }
  if (minDays >= 7 && maxDays >= 7 && minDays % 5 === 0 && maxDays % 5 === 0) {
    const minWeeks = Math.round(minDays / 5);
    const maxWeeks = Math.round(maxDays / 5);
    return `${minWeeks}–${maxWeeks} weeks`;
  }
  return `${minDays}–${maxDays} working days`;
}

export function formatBillingLabel(cycle: "one_time" | "monthly" | "annual"): string {
  if (cycle === "monthly") return "/ month";
  if (cycle === "annual") return "/ year";
  return "one-time";
}

export function generateReferenceNumber(seq?: number): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const randomCode = seq
    ? String(seq).padStart(4, "0")
    : String(Math.floor(1000 + Math.random() * 9000));
  return `QT-${year}${month}-${randomCode}`;
}
