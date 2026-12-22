"use client";

import type { ReactNode } from "react";
import { parseKronor } from "@/lib/format";

export function KronorField(props: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}) {
  return (
    <div className="field">
      <label htmlFor={props.id}>{props.label}</label>
      {props.hint ? (
        <p className="hint" id={`${props.id}-hint`}>
          {props.hint}
        </p>
      ) : null}
      <div className="input-kr">
        <input
          id={props.id}
          inputMode="numeric"
          autoComplete="off"
          value={props.value}
          aria-invalid={props.invalid ? true : undefined}
          aria-describedby={props.hint ? `${props.id}-hint` : undefined}
          onChange={(event) => {
            props.onChange(event.target.value);
          }}
          onBlur={(event) => {
            // Group the digits the Swedish way once the amount is typed: 1250000 becomes
            // 1 250 000. Anything that is not a whole amount is left for the user to correct.
            const amount = parseKronor(event.target.value);
            if (amount !== undefined && event.target.value.trim() !== "") {
              const grouped = String(amount / 100).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
              if (grouped !== event.target.value) props.onChange(grouped);
            }
          }}
        />
        <span aria-hidden="true">kr</span>
      </div>
      {props.invalid ? (
        <p className="error">Skriv ett belopp i hela kronor, till exempel 250 000.</p>
      ) : null}
    </div>
  );
}

export function SelectField(props: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label htmlFor={props.id}>{props.label}</label>
      {props.hint ? <p className="hint">{props.hint}</p> : null}
      <select
        id={props.id}
        value={props.value}
        onChange={(event) => {
          props.onChange(event.target.value);
        }}
      >
        {props.children}
      </select>
    </div>
  );
}

export function ResultRow(props: {
  label: string;
  value: string;
  strong?: boolean;
  minus?: boolean;
}) {
  return (
    <div className={props.strong ? "row strong" : "row"}>
      <dt>{props.label}</dt>
      <dd>
        {props.minus ? "− " : ""}
        {props.value}
      </dd>
    </div>
  );
}
