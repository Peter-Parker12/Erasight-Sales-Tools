"use client";

import { useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import { askAssistant, type AskState } from "@/app/assistant/actions";

const initialState: AskState = {};

// Floating chat button, bottom-right on every page. Opens the reply assistant panel.
export function AssistantButton() {
  const [open, setOpen] = useState(false);
  if (open) return <AssistantPanel onClose={() => setOpen(false)} />;
  return (
    <button className="assistant-fab" onClick={() => setOpen(true)} aria-label="Open reply assistant">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    </button>
  );
}

function AssistantPanel({ onClose }: { onClose: () => void }) {
  const params = useSearchParams();
  const [state, formAction, pending] = useActionState(askAssistant, initialState);

  return (
    <aside className="assistant-panel">
      <div className="phead">
        <h2 style={{ flex: 1 }}>Reply assistant</h2>
        <button className="btn ghost" onClick={onClose}>Close</button>
      </div>

      <div className="body">
        <form action={formAction} className="form">
          <input type="hidden" name="courseId" value={params.get("course") ?? ""} />
          <input type="hidden" name="leadId" value={params.get("lead") ?? ""} />
          <textarea
            className="input"
            name="question"
            rows={4}
            required
            placeholder="Paste the customer's message, or describe the situation…"
          />
          <div className="row-flex">
            <button className="btn primary" disabled={pending}>
              {pending ? "Drafting…" : "Draft reply"}
            </button>
            <span className="muted">Uses the open product and lead.</span>
          </div>
        </form>

        {state.error && <div className="err">{state.error}</div>}

        {state.answer && (
          <>
            <div className="section-h">Draft reply</div>
            <div className="draft">{state.answer}</div>
            <div className="row-flex">
              <CopyButton text={state.answer} />
              <span className="muted">Check the draft before you send it.</span>
            </div>
          </>
        )}

        {state.sources && state.sources.length > 0 && (
          <>
            <div className="section-h">Sources</div>
            {state.sources.map((s) => (
              <div key={`${s.kind}-${s.id}`} className="muted">
                {s.kind}: {s.title}
              </div>
            ))}
          </>
        )}
      </div>
    </aside>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="btn"
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
