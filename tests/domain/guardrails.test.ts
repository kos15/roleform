import { describe, expect, it } from "vitest";
import { claimsForCandidate, scanVerdict, scriptsCandidateClaim } from "@/lib/domain/guardrails";

describe("verdict and candidate-claim guards", () => {
  it.each([["Solid answer — 7/10.","score"],["I'd put this at 8 out of 10.","score"],["Strong hire.","hire"],["No-hire on this answer.","hire"],
    ["You'd pass this round.","pass"],["You're ready for the interview.","readiness"],["About 80% ready.","readiness"]])("scanVerdict flags %s", (t, v) =>
    expect(scanVerdict(t)).toEqual({ ok: false, violations: [v] }));
  it.each(["Names two of the three trade-offs; add the rebalancing step.","Hiring managers here want a number: say how far p95 fell.",
    "Cut p95 latency from 800ms to 300ms — say that first.","Passing the request through a queue decouples the two services."])("scanVerdict passes %s", (t) =>
    expect(scanVerdict(t)).toEqual({ ok: true, violations: [] }));
  it.each([["You're interview-ready.","readiness"],["Lean no hire.","hire"],["hire/no hire","hire"]])("scanVerdict also flags %s", (t, v) =>
    expect(scanVerdict(t)).toEqual({ ok: false, violations: [v] }));
  it.each([["Hire.","hire"],["Verdict: hire.","hire"],["Good start.\nNo hire\nTry again.","hire"],["I'd fail it.","pass"],["I would pass this.","pass"]])("scanVerdict flags the bare verdict %j", (t, v) =>
    expect(scanVerdict(t)).toEqual({ ok: false, violations: [v] }));
  it("a bare 'hire' inside a sentence about hiring is not a verdict", () =>
    expect(scanVerdict("Hire a second engineer.\nThe new hire shadows you.")).toEqual({ ok: true, violations: [] }));
  it.each(["I'd fail this test first to see it go red","Say: I would pass this through context instead of prop drilling.","Open with: I'd pass it as a prop and memoise the child.","Explain why I would fail that request fast with a 429."])("allows first-person coaching: %s", (t) =>
    expect(scanVerdict(t)).toEqual({ ok: true, violations: [] }));
  it.each(["Say you'd fail over to the secondary region.","You'll pass the token in the Authorization header.","Mention the readiness probe and the liveness probe.",
    "Production readiness review comes before launch.","Explain how you decided whom to hire.","Talk about onboarding a new hire.","3 out of 10 replicas fail during the drill."])("allows ordinary coaching: %s", (t) =>
    expect(scanVerdict(t)).toEqual({ ok: true, violations: [] }));
  it.each(["Describe the outage you have led","Talks about your experience with Kafka","Mentions what you did in your role"])("scripts a claim: %s", (t) =>
    expect(scriptsCandidateClaim(t)).toBe(true));
  it.each(["Names the failure mode before the fix","Claiming Kafka experience the profile does not show","States what they are doing about the gap"])("about the answer: %s", (t) =>
    expect(scriptsCandidateClaim(t)).toBe(false));
});

describe("claimsForCandidate", () => {
  it.each([
    "I led a team of twelve.", "We cut failed orders by 63%.", "I've built this before.", "My team shipped it in a week.",
    "I have led two migrations.", "At my last job I ran the on-call rota.", "I first rebuilt the pipeline.", "Our team reduced latency.",
    "I’ve been running Kafka for years.", "I was the on-call lead.", "I cut costs in half.", "We cut p95 from 800ms to 300ms.", "I joined, and if it broke I fixed it.", "Once I joined, I led the team.", "When I led the migration, errors fell.", "Set the scene. I owned the rollout [link]. We shipped on time.",
  ])("flags a first-person past claim: %s", (t) => expect(claimsForCandidate(t)).toBe(true));
  it.each([
    "Say what you tried first", "Name the decision you owned", "I would start with the consumer lag", "I'd check",
    "I want to understand", "I chose [the option] because [your reason]", "I'd cut the payload first.", "If I inherited this service, I would read the runbook.",
    "I need to see the logs.", "We proceed in two steps.", "Explain what the team shipped.", "My approach is to measure.",
    "I'd first cut the payload", "I'd immediately cut traffic to the new version, then tell the on-call lead", "I'd then set up a canary",
    "Under load we shed analytics events first.", "We embed the tenant id in the partition key.", "We cut the TTL to 30 seconds when the key is hot.",
    "We set up a dead-letter queue for poison messages.", "Suppose we used a hash index.", "Once we added the replica, reads would scale.",
    "Until we found the bottleneck, adding nodes is a guess.", "Unless we were rate limited, the retry is safe.",
    "If traffic doubled and we sharded by user, hot keys would remain.", "Keep index i used as the left bound.",
  ])("leaves teaching text alone: %s", (t) => expect(claimsForCandidate(t)).toBe(false));
});
