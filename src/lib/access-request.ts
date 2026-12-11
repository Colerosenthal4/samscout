import { z } from "zod";

// Rules for the public "Request access" form. Kept free of database code so they can be tested.

const DAILY_LIMIT = 50;

const text = (max: number, missing: string) =>
  z.string().trim().min(1, missing).max(max, `Keep this under ${max} characters.`);

const Schema = z.object({
  name: text(100, "Enter your name."),
  email: z.string().trim().toLowerCase().max(200, "Keep this under 200 characters.").pipe(z.email("Enter a valid email, like name@company.com.")),
  company: text(150, "Enter your company."),
  sells: text(1000, "Tell us what you sell."),
});

export type AccessRow = z.infer<typeof Schema>;
export type AccessField = keyof AccessRow;
export type AccessState = {
  status: "idle" | "saved" | "error";
  message?: string;
  errors?: Partial<Record<AccessField, string>>;
  values?: Record<AccessField, string>;
};
export type AccessStore = {
  countSince(iso: string): Promise<number>;
  insert(row: AccessRow): Promise<"saved" | "repeat">;
};

export async function submitAccessRequest(fd: FormData, store: AccessStore): Promise<AccessState> {
  // Only bots fill in the hidden field. Let them think it worked.
  if (String(fd.get("website") ?? "")) return { status: "saved" };

  const get = (k: AccessField) => String(fd.get(k) ?? "");
  const values = { name: get("name"), email: get("email"), company: get("company"), sells: get("sells") };
  const parsed = Schema.safeParse(values);
  if (!parsed.success) {
    const errors: AccessState["errors"] = {};
    for (const i of parsed.error.issues) errors[i.path[0] as AccessField] ??= i.message;
    return { status: "error", errors, values };
  }
  try {
    const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
    if ((await store.countSince(dayAgo)) >= DAILY_LIMIT) {
      return { status: "error", message: "We've had a lot of requests today. Please try again tomorrow.", values };
    }
    if ((await store.insert(parsed.data)) === "repeat") {
      return { status: "error", errors: { email: "This email has already requested access." }, values };
    }
    return { status: "saved" };
  } catch (err) {
    console.error("Access request failed:", err);
    return { status: "error", message: "Your request didn't save. Please try again in a minute.", values };
  }
}
