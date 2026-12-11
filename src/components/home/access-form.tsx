"use client";

import { useActionState } from "react";
import { requestAccess } from "@/app/actions";
import type { AccessField, AccessState } from "@/lib/access-request";

const FIELDS: { name: AccessField; label: string; type?: string; autoComplete?: string; max: number }[] = [
  { name: "name", label: "Your name", autoComplete: "name", max: 100 },
  { name: "email", label: "Work email", type: "email", autoComplete: "email", max: 200 },
  { name: "company", label: "Company", autoComplete: "organization", max: 150 },
  { name: "sells", label: "What do you sell?", max: 1000 },
];

export function AccessForm() {
  const [state, action, pending] = useActionState<AccessState, FormData>(requestAccess, { status: "idle" });

  if (state.status === "saved") {
    return (
      <div className="af" role="status">
        <h3>Request received</h3>
        <p>Thanks. We&apos;ll get back to you by email.</p>
      </div>
    );
  }

  return (
    <form action={action} className="af" noValidate>
      {FIELDS.map((f) => {
        const error = state.errors?.[f.name];
        const props = {
          id: `access-${f.name}`,
          name: f.name,
          defaultValue: state.values?.[f.name] ?? "",
          maxLength: f.max,
          required: true,
          autoComplete: f.autoComplete,
          "aria-invalid": Boolean(error),
          "aria-describedby": error ? `access-${f.name}-error` : undefined,
        };
        return (
          <div key={f.name}>
            <label htmlFor={props.id}>{f.label}</label>
            {f.name === "sells" ? <textarea rows={2} {...props} /> : <input type={f.type ?? "text"} {...props} />}
            {error && (
              <p className="err" id={`access-${f.name}-error`}>
                {error}
              </p>
            )}
          </div>
        );
      })}
      <label className="trap" aria-hidden="true">
        Leave this empty
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <div role="alert">{state.message && <p className="err">{state.message}</p>}</div>
      <button type="submit" className="btn" disabled={pending}>
        {pending ? "Sending…" : "Request access"}
      </button>
    </form>
  );
}
