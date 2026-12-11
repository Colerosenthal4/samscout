"use client";

import { useState } from "react";

const LEADS = [
  { score: 85, title: "Shipping and Storage Container", agency: "Defense Logistics Agency", due: "Jan 7", qty: "200 units, plus 200 optional", call: "No-go", why: "Small business set-aside, but the PDF has three dealbreakers: export-controlled drawings, First Article Testing and CMMC Level 2." },
  { score: 80, title: "Cell, Battery", agency: "Defense Logistics Agency", due: "Dec 21", qty: "See solicitation", call: "Worth a look", why: "A battery cell under a small business set-aside. A direct match to what this company sells." },
  { score: 75, title: "Shipping and Storage Container", agency: "DLA Troop Support", due: "Dec 21", qty: "See solicitation", call: "Worth a look", why: "A small business set-aside that matches the container line. It may require a specific approved part." },
  { score: 72, title: "Battery NiMH, Hi Cap", agency: "Department of the Navy", due: "Dec 22", qty: "See solicitation", call: "Worth a look", why: "A battery buy that matches the core product line." },
];

export function ProductDemo() {
  const [i, setI] = useState(0);
  const l = LEADS[i];
  return (
    <div className="app">
      <div className="bar">
        <span className="st">SamScout</span>
        <span>Sample leads for 712 Federal Supply</span>
      </div>
      <div className="ag">
        <div className="li">
          {LEADS.map((x, k) => (
            <button key={k} type="button" aria-pressed={k === i} onClick={() => setI(k)}>
              <span className="st">{x.score}</span>
              <span>
                <b>{x.title}</b>
                <small>{x.agency}</small>
              </span>
            </button>
          ))}
        </div>
        <div className="de" aria-live="polite">
          <h3>{l.title}</h3>
          <span>{l.agency}</span>
          <p>{l.why}</p>
          <dl>
            <dt>Score</dt>
            <dd>{l.score} out of 100</dd>
            <dt>Deadline</dt>
            <dd>{l.due}</dd>
            <dt>Quantity</dt>
            <dd>{l.qty}</dd>
          </dl>
          <span className={l.call === "No-go" ? "call n" : "call"}>{l.call}</span>
        </div>
      </div>
    </div>
  );
}
