// Can this business legally win this notice? Decided in code from SAM.gov's own fields, before Claude scores anything.
// Kept free of database and Claude code so it can be tested.

export type Eligibility = {
  /** ok: nothing in the way. check: the owner has to confirm something. out: this business can't win it. */
  status: "ok" | "check" | "out";
  /** Plain sentence for the owner. Empty when status is ok. */
  reason: string;
};

export type EligibilityNotice = {
  set_aside_code: string | null;
  set_aside: string | null;
  place_state: string | null;
  /** Three-letter country code. Null when SAM.gov left it out. */
  place_country?: string | null;
};

export type EligibilityProfile = { set_asides: string[]; description: string };

type Rule = { label: string; needs: string[]; soleSource?: boolean };

// Codes from https://open.gsa.gov/api/get-opportunities-public-api/. `needs` lists the certifications that qualify.
const RULES: Record<string, Rule> = {
  "8A": { label: "8(a) firms", needs: ["8A"] },
  "8AN": { label: "8(a) firms", needs: ["8A"], soleSource: true },
  HZC: { label: "HUBZone firms", needs: ["HZC"] },
  HZS: { label: "HUBZone firms", needs: ["HZC"], soleSource: true },
  SDVOSBC: { label: "service-disabled veteran-owned small businesses", needs: ["SDVOSBC"] },
  SDVOSBS: { label: "service-disabled veteran-owned small businesses", needs: ["SDVOSBC"], soleSource: true },
  WOSB: { label: "women-owned small businesses", needs: ["WOSB", "EDWOSB"] },
  WOSBSS: { label: "women-owned small businesses", needs: ["WOSB", "EDWOSB"], soleSource: true },
  EDWOSB: { label: "economically disadvantaged women-owned small businesses", needs: ["EDWOSB"] },
  EDWOSBSS: { label: "economically disadvantaged women-owned small businesses", needs: ["EDWOSB"], soleSource: true },
  VSA: { label: "veteran-owned small businesses", needs: ["VSA", "SDVOSBC"] },
  VSS: { label: "veteran-owned small businesses", needs: ["VSA", "SDVOSBC"], soleSource: true },
  IEE: { label: "Indian Economic Enterprises", needs: ["IEE", "ISBEE"] },
  ISBEE: { label: "Indian Small Business Economic Enterprises", needs: ["ISBEE"] },
  BICIV: { label: "Indian-owned businesses", needs: ["IEE", "ISBEE", "BICIV"] },
};

/** Different spellings of the same certification, mapped to the code used in `needs`. */
const SAME_AS: Record<string, string> = {
  "8AN": "8A",
  HUBZONE: "HZC",
  HZS: "HZC",
  SDVOSB: "SDVOSBC",
  SDVOSBS: "SDVOSBC",
  WOSBSS: "WOSB",
  EDWOSBSS: "EDWOSB",
  VOSB: "VSA",
  VSS: "VSA",
};

const clean = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

function certifications(profile: EligibilityProfile): Set<string> {
  return new Set(profile.set_asides.map(clean).map((c) => SAME_AS[c] ?? c));
}

export function checkEligibility(notice: EligibilityNotice, profile: EligibilityProfile): Eligibility {
  const code = clean(notice.set_aside_code ?? "");
  const rule = RULES[code];

  if (rule) {
    const certs = certifications(profile);
    if (!rule.needs.some((n) => certs.has(n))) {
      return {
        status: "out",
        reason: `Only ${rule.label} can win this, and the business profile doesn't list that certification.`,
      };
    }
    if (rule.soleSource) {
      return { status: "check", reason: "Sole source: the agency usually has one company picked already." };
    }
  } else if (code === "LAS") {
    const home = homeState(profile.description);
    const place = notice.place_state?.toUpperCase() ?? null;
    if (home && place && home !== place) {
      return { status: "out", reason: `Local area set-aside for businesses in ${place}. The business profile says ${home}.` };
    }
    return { status: "check", reason: "Local area set-aside: confirm the business is inside the area it names." };
  } else if (code && code !== "SBA" && code !== "SBP" && code !== "NONE") {
    return { status: "check", reason: `Confirm the business qualifies for this set-aside: ${notice.set_aside ?? notice.set_aside_code}.` };
  }

  const country = notice.place_country?.toUpperCase();
  if (country && country !== "USA" && country !== "US") {
    return { status: "check", reason: `Delivery or work is outside the US (${country}). Confirm the business can ship there.` };
  }
  return { status: "ok", reason: "" };
}

const STATES: Record<string, string> = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT",
  Delaware: "DE", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA",
  Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI",
  Minnesota: "MN", Mississippi: "MS", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV",
  "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY", "North Carolina": "NC",
  "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI",
  "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT",
  Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY", "Puerto Rico": "PR",
};

/** The one state the description names ("in Pennsylvania", "Altoona, PA"), or null when it names none or several. */
export function homeState(description: string): string | null {
  const found = new Set<string>();
  // Longest names first, and each match is removed, so "West Virginia" isn't also read as "Virginia".
  let rest = description.replace(/Washington,?\s+D\.?C\.?/gi, " ");
  for (const name of Object.keys(STATES).sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`\\b${name}\\b`, "gi");
    if (re.test(rest)) {
      found.add(STATES[name]);
      rest = rest.replace(re, " ");
    }
  }
  const codes = new Set(Object.values(STATES));
  for (const m of description.matchAll(/,\s*([A-Z]{2})\b/g)) if (codes.has(m[1])) found.add(m[1]);
  return found.size === 1 ? [...found][0] : null;
}
