"use client";

import { useActionState, useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";
import { sendContactMessage, type ContactState } from "@/app/actions/contact";
import { Button, ErrorRegion, Field, Input, Textarea } from "@/components/ui";

const INITIAL: ContactState = { status: "idle" };

export function ContactForm() {
  const [state, action, pending] = useActionState(sendContactMessage, INITIAL);
  const form = useRef<HTMLFormElement>(null);

  // A member's name and address come from Clerk rather than from us — we hold a
  // hash of the address and nothing else (N7). They arrive after the page, so
  // only a field still empty is filled: never over something being typed.
  const { user } = useUser();
  useEffect(() => {
    const fill = (name: string, value?: string | null) => {
      const field = form.current?.elements.namedItem(name);
      if (field instanceof HTMLInputElement && !field.value && value) field.value = value;
    };
    fill("name", user?.fullName);
    fill("email", user?.primaryEmailAddress?.emailAddress);
    // `state`: React clears the form after a send that failed, so fill it again.
  }, [user, state]);

  if (state.status === "sent") {
    return (
      <div className="rise-in">
        <div
          aria-hidden
          className="mb-[18px] grid h-14 w-14 place-items-center rounded-[var(--radius-pill)] bg-[var(--color-accent-500)] text-2xl font-extrabold"
        >
          ✓
        </div>
        <h3 className="display mb-2.5 text-[34px]">Filed — we&rsquo;ll reply to {state.email}</h3>
        {/* Two sentences, because they are two different facts. The receipt
            either reached that address or it did not, and telling someone to
            check an inbox we never sent to is the small lie this product
            doesn't tell. Either way the message itself is filed — that part
            is written before any mail is attempted. */}
        <p className="text-base leading-[1.65] text-[var(--color-text-muted)]">
          {state.receipted
            ? "A copy is already in your inbox. A reply usually follows within a working day, always from a person's address rather than no-reply."
            : "We couldn't put a copy in your inbox, but the message is filed and a person reads it — usually within a working day."}
        </p>
      </div>
    );
  }

  return (
    <form
      ref={form}
      action={action}
      className="flex flex-col gap-1"
      // Declarative WebMCP: an agent may fill this in, and the person submits.
      {...({
        toolname: "send_roleform_message",
        tooldescription:
          "Send a message to the people who run Roleform (support, billing, privacy, catalog corrections). Needs name, email, subject and a message of at least 20 characters.",
      } as Record<string, string>)}
    >
      <div className="grid gap-x-4 [grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr))]">
        <Field label="Your name">
          <Input name="name" required maxLength={120} />
        </Field>
        <Field label="Email">
          <Input
            name="email"
            type="email"
            required
            maxLength={200}
          />
        </Field>
      </div>

      <Field label="Subject">
        <Input
          name="subject"
          required
          maxLength={200}
          placeholder="Billing, a bad rewrite, a course that shouldn't be in the catalog…"
        />
      </Field>

      <Field label="Message">
        <Textarea
          name="body"
          required
          minLength={20}
          maxLength={5000}
          className="min-h-[150px] leading-[1.6]"
          placeholder="If it's about a specific analysis, paste its link — it saves us a round trip."
        />
      </Field>

      {state.status === "error" && state.message ? (
        <ErrorRegion title="That didn't send">{state.message}</ErrorRegion>
      ) : null}

      <div className="flex flex-wrap items-center gap-2.5">
        <Button type="submit" busy={pending} disabled={pending} className="min-h-[50px] px-[26px]">
          {pending ? "Sending…" : "Send message"}
        </Button>
        <span className="text-[13px] text-[var(--color-text-muted)]">
          We never attach your profile or résumés to a support thread.
        </span>
      </div>
    </form>
  );
}
