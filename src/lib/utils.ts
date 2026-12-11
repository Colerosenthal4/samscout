import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function daysUntil(iso: string) {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
}

/** "DEPT OF DEFENSE.DEFENSE LOGISTICS AGENCY.DLA LAND" -> "Defense Logistics Agency · DLA Land" */
export function shortAgency(path: string | null, parts = 2) {
  if (!path) return "Unknown agency";
  return path
    .split(".")
    .slice(1, 1 + parts)
    .map((p) => p.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bDla\b/g, "DLA"))
    .join(" · ") || path;
}
