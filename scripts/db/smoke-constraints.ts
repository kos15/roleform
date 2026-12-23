/**
 * ★ SURVIVING CHECK 1 of 3 — the constraint smoke test (M1.9, CLAUDE.md §11).
 *
 * Attempts one bad write per guard and confirms Postgres refuses it. Five
 * minutes, once, at the M1 gate. This is the moment the safety net either
 * exists or doesn't — and with no test suite there is no second chance to
 * notice.
 *
 *   1. tailored_bullets with a null source_bullet_id            → N1
 *   2. a non-gap interview_question with empty evidence         → N2
 *   3. a staged rewrite with no source bullet                    → OUT-2
 *   4. a skill_gap with half a roadmap fallback                 → RLE §9
 *   5. a severity outside 0–100                                 → RLE §5/§6
 *   6. a cross-user SELECT under RLS                            → N10
 *   7. the F34 practice shapes and cap_grades — 14 CHECKs        → F34
 *   8. the F35 practice library — 7 CHECKs                       → F35
 *
 * Guards 1 and 2 run against the database connection. Guard 3 MUST run through
 * an anon Supabase client, because the Prisma connection uses database
 * credentials and bypasses RLS by design — testing RLS through it would prove
 * nothing.
 *
 *   pnpm check:constraints
 */
import "../env";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";

type Check = { name: string; rule: string; passed: boolean; detail: string };

async function main() {
  // DIRECT_URL: these run explicit sql.begin() transactions per statement,
  // which needs a real session rather than the pgbouncer transaction pooler.
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DIRECT_URL (or DATABASE_URL) is not set");
  const sql = postgres(url, { max: 1 });
  const results: Check[] = [];

  /* ---------------------------------------- 1. N1 — provenance is mandatory */
  results.push(
    await expectRejection(sql, {
      name: "tailored_bullets without provenance",
      rule: "N1",
      statement: `insert into tailored_bullets
        (clerk_user_id, draft_id, source_bullet_id, original_text, rewritten_text, transform)
        values ('smoke-user', gen_random_uuid(), null, 'x', 'y', 'verbatim')`,
    }),
  );

  /* ------------------------------ 2. N2 — evidence, or explicitly a gap */

  // Seeds the parent chain first, so the CHECK is what rejects this and not the
  // foreign key on analysis_id. Without the seed this case passes on a 23503
  // whether or not N2's CHECK exists at all — a guard that proves the FK works
  // and quietly says nothing about the constraint it is named after. Every
  // statement here runs in a transaction that is always rolled back.
  const SEED_ANALYSIS = `
    insert into users (clerk_user_id, email_hash) values ('smoke-user', 'x');
    insert into master_profiles (id, clerk_user_id, resume_json)
      values ('00000000-0000-4000-8000-00000000beef', 'smoke-user', '{}'::jsonb);
    insert into analyses
      (id, clerk_user_id, profile_id, jd_source, raw_text, content_hash)
      values ('00000000-0000-4000-8000-00000000cafe', 'smoke-user',
              '00000000-0000-4000-8000-00000000beef', 'paste', 'x', 'smoke-n2');`;

  // F34: SEED_ANALYSIS plus one gap question, so a practice row fails on its own
  // CHECK and not on the foreign key to the question.
  const SEED_QUESTION = `${SEED_ANALYSIS}
    insert into interview_questions
      (id, clerk_user_id, analysis_id, ordinal, type, text, why_they_ask, frame)
      values ('00000000-0000-4000-8000-0000000000aa', 'smoke-user',
              '00000000-0000-4000-8000-00000000cafe', 0, 'gap',
              'Tell me about Kafka', 'because', array['a','b','c']);`;
  const QID = "'00000000-0000-4000-8000-0000000000aa'";
  const AID = "'00000000-0000-4000-8000-00000000cafe'";
  const attempt = (cols: string, vals: string) =>
    `${SEED_QUESTION}
      insert into practice_attempts (clerk_user_id, analysis_id, question_id, ${cols})
      values ('smoke-user', ${AID}, ${QID}, ${vals})`;
  const question = (cols: string, vals: string) =>
    `${SEED_ANALYSIS}
      insert into interview_questions
        (clerk_user_id, analysis_id, ordinal, type, text, why_they_ask, frame, ${cols})
        values ('smoke-user', ${AID}, 1, 'gap', 'Tell me about Kafka', 'because',
                array['a','b','c'], ${vals})`;

  results.push(
    await expectRejection(
      sql,
      {
        name: "non-gap interview_question with no evidence",
        rule: "N2",
        statement: `${SEED_ANALYSIS}
          insert into interview_questions
          (clerk_user_id, analysis_id, ordinal, type, text, why_they_ask, frame, evidence_bullet_ids)
          values ('smoke-user', '00000000-0000-4000-8000-00000000cafe', 0, 'behavioral',
                  'Tell me about a time…', 'because', array['a','b','c'], '{}'::uuid[])`,
      },
      // 23514 check_violation. Anything else means the row never reached N2.
      "23514",
    ),
  );

  /* --------------------------- 2b. the same row typed 'gap' must be allowed */
  results.push(
    await expectRejection(
      sql,
      {
        name: "gap question with no evidence (must be ALLOWED by the CHECK)",
        rule: "N2",
        // Deliberately NOT seeded: the parent is a random uuid, so the foreign
        // key is what should stop this. If the CHECK fires first the constraint
        // is over-tight and gap questions cannot be stored at all — which is
        // why the expected SQLSTATE below is the FK's and not the CHECK's.
        statement: `insert into interview_questions
          (clerk_user_id, analysis_id, ordinal, type, text, why_they_ask, frame, evidence_bullet_ids)
          values ('smoke-user', gen_random_uuid(), 0, 'gap', 'How would you pick up Kafka?',
                  'because', array['a','b','c'], '{}'::uuid[])`,
      },
      "23503",
    ),
  );

  /* ------------------ 2c. N4 — an 'evidenced' verdict that has no evidence */

  // The sibling of the guard above, and inert for exactly the same reason until
  // the repair migration. It had no case here at all, which is how it survived
  // a milestone gate: an untested constraint and a missing constraint look
  // identical from the outside.
  results.push(
    await expectRejection(
      sql,
      {
        name: "coverage_item 'evidenced' with no evidence",
        rule: "N4",
        statement: `${SEED_ANALYSIS}
          insert into jd_requirements
            (id, clerk_user_id, analysis_id, kind, text, necessity, evidence_quote)
            values ('00000000-0000-4000-8000-00000000feed', 'smoke-user',
                    '00000000-0000-4000-8000-00000000cafe', 'hard_skill', 'React',
                    'required', 'React');
          insert into coverage_items
            (clerk_user_id, analysis_id, requirement_id, status, evidence_bullet_ids, rationale)
            values ('smoke-user', '00000000-0000-4000-8000-00000000cafe',
                    '00000000-0000-4000-8000-00000000feed', 'evidenced', '{}'::uuid[], 'because')`,
      },
      "23514",
    ),
  );

  /* ------------------------------- 3. F19 — the token meter's own guarantees */

  // These four seed their own parent rows first. Every statement here runs in a
  // transaction that is always rolled back, so the seed never survives — and
  // without it a foreign key would fire before the constraint under test,
  // leaving a PASS that proves only that the FK works.
  const SEED_USER = `insert into users (clerk_user_id, email_hash) values ('smoke-user', 'x');`;

  // A grant of zero tokens is a row that says nothing; a negative one is a
  // clawback we have no product for, and it would quietly make a balance
  // smaller than /pricing says it is.
  results.push(
    await expectRejection(
      sql,
      {
        name: "token_grant of zero tokens",
        rule: "F19",
        statement: `${SEED_USER}
          insert into token_grants (clerk_user_id, tokens, source, reference)
          values ('smoke-user', 0, 'admin', 'smoke:zero')`,
      },
      "23514",
    ),
  );

  // THE idempotency guarantee. Razorpay redelivers a webhook on any non-2xx,
  // and this index is the only thing standing between that and a second credit.
  // Pinned to unique_violation on purpose: any other rejection would mean the
  // statement never reached the index, and a PASS would be telling us the
  // duplicate is impossible when it isn't.
  results.push(
    await expectRejection(
      sql,
      {
        name: "two grants sharing one payment reference",
        rule: "F19",
        statement: `${SEED_USER}
          insert into token_grants (clerk_user_id, tokens, source, reference)
          values ('smoke-user', 1, 'purchase', 'smoke:dup'),
                 ('smoke-user', 1, 'purchase', 'smoke:dup')`,
      },
      "23505",
    ),
  );

  // A queued run that has already finished would be re-run by the resume path
  // and charged for twice.
  results.push(
    await expectRejection(
      sql,
      {
        name: "analysis queued while already ready",
        rule: "F19",
        statement: `${SEED_USER}
          insert into master_profiles (id, clerk_user_id, resume_json)
          values ('00000000-0000-4000-8000-00000000dead', 'smoke-user', '{}'::jsonb);
          insert into analyses
            (clerk_user_id, profile_id, jd_source, raw_text, content_hash, status, queued_at)
          values ('smoke-user', '00000000-0000-4000-8000-00000000dead',
                  'paste', 'x', 'smoke', 'ready', now())`,
      },
      "23514",
    ),
  );

  // The cap is bounded by the same range the admin panel clamps to.
  results.push(
    await expectRejection(
      sql,
      {
        name: "cap_tokens above the published ceiling",
        rule: "F19",
        statement: `insert into users (clerk_user_id, email_hash, cap_tokens)
          values ('smoke-user-cap', 'x', 4000001)`,
      },
      "23514",
    ),
  );

  /* ----------------- 3. OUT-2 — a staged rewrite needs a bullet to rewrite */

  // This replaced the NOT NULL bindings on learning_steps (migration
  // 20260813000000_bindings_nullable). Those guarded against a MISSING binding,
  // which is merely unhelpful; this guards against a rewrite of a bullet the
  // user never wrote, which is the product's entire promise (CLAUDE.md §3).
  //
  // guardrails.md OUT-2: "every staged bullet carries a source_span pointing
  // into the stored resume. No span → rejected, no exceptions."
  results.push(
    await expectRejection(
      sql,
      {
        name: "skill_gap staging a rewrite with no source bullet",
        rule: "OUT-2",
        statement: `${SEED_ANALYSIS}
          insert into skills (id, name, category)
            values ('00000000-0000-4000-8000-0000000000ac', 'SmokeSkill3', 'practice');
          insert into skill_gaps
            (clerk_user_id, analysis_id, skill_id, user_level, required_level, note,
             unlocks_bullet_id, unlocks_bullet_draft)
          values ('smoke-user', '00000000-0000-4000-8000-00000000cafe',
                  '00000000-0000-4000-8000-0000000000ac', 'none', 'working', 'x',
                  null, 'Once you have done this, that bullet becomes something better.')`,
      },
      "23514",
    ),
  );

  /* ------------------------- 3b. RLE §10 — every step occupies real time */

  // A step with no duration cannot be scheduled, and a knapsack that packed one
  // would report a total the user's own arithmetic disagrees with.
  results.push(
    await expectRejection(
      sql,
      {
        name: "learning_step of zero minutes",
        rule: "RLE §10",
        statement: `insert into learning_steps
          (clerk_user_id, plan_id, gap_id, course_id, lane, ordinal, starts_at_min,
           duration_min, unlocks_bullet_id, answers_question_id)
          values ('smoke-user', gen_random_uuid(), gen_random_uuid(), gen_random_uuid(),
                  'read', 0, 0, 0, null, null)`,
      },
      "23514",
    ),
  );

  /* ------------------- 3c. Learning lanes — a doc says what kind it is */

  // A doc with no kind cannot be labelled official or tutorial on its card,
  // and the Read lane would be presenting a blog post as documentation.
  results.push(
    await expectRejection(
      sql,
      {
        name: "doc course with no doc_kind",
        rule: "courses_doc_needs_kind",
        statement: `insert into courses
          (provider, title, url, price_label, length_label, level, mark, is_free,
           length_minutes, verified_at, type, doc_kind)
          values ('Smoke', 'Smoke doc', 'https://example.invalid/smoke-doc-kind', 'Free',
                  '5 min', 'beginner', 'S', true, 5, current_date, 'doc', null)`,
      },
      "23514",
    ),
  );

  /* -------------------- 3d. Learning lanes — one primary step per gap */

  // Seeds the full parent chain so the partial unique index is what rejects
  // the second primary, not a foreign key at the end of the first statement.
  results.push(
    await expectRejection(
      sql,
      {
        name: "two primary learning_steps for one gap",
        rule: "learning_steps_one_primary",
        statement: `${SEED_ANALYSIS}
          insert into skills (id, name, category)
            values ('00000000-0000-4000-8000-0000000000ad', 'SmokeSkill4', 'practice');
          insert into skill_gaps
            (id, clerk_user_id, analysis_id, skill_id, user_level, required_level, note)
          values ('00000000-0000-4000-8000-0000000000ae', 'smoke-user',
                  '00000000-0000-4000-8000-00000000cafe',
                  '00000000-0000-4000-8000-0000000000ad', 'none', 'working', 'x');
          insert into learning_plans (id, clerk_user_id, analysis_id, opening, sequence_note)
          values ('00000000-0000-4000-8000-0000000000af', 'smoke-user',
                  '00000000-0000-4000-8000-00000000cafe', 'x', 'x');
          insert into courses
            (id, provider, title, url, price_label, length_label, level, mark, is_free,
             length_minutes, verified_at, type)
          values ('00000000-0000-4000-8000-0000000000b0', 'Smoke', 'Smoke video',
                  'https://example.invalid/smoke-one-primary', 'Free', '5 min', 'beginner',
                  'S', true, 5, current_date, 'video');
          insert into learning_steps
            (clerk_user_id, plan_id, gap_id, course_id, lane, is_primary, ordinal,
             starts_at_min, duration_min)
          values ('smoke-user', '00000000-0000-4000-8000-0000000000af',
                  '00000000-0000-4000-8000-0000000000ae',
                  '00000000-0000-4000-8000-0000000000b0', 'watch', true, 0, 0, 5);
          insert into learning_steps
            (clerk_user_id, plan_id, gap_id, course_id, lane, is_primary, ordinal,
             starts_at_min, duration_min)
          values ('smoke-user', '00000000-0000-4000-8000-0000000000af',
                  '00000000-0000-4000-8000-0000000000ae',
                  '00000000-0000-4000-8000-0000000000b0', 'watch', true, 1, 5, 5)`,
      },
      // 23505 unique_violation. Anything else means the rows never met the index.
      "23505",
    ),
  );

  /* ------------------ 4. RLE §9 — a fallback is a link AND an explanation */

  // Half a fallback renders a bare link with nothing saying why, which is the
  // unexplained-link failure N8 exists to prevent.
  results.push(
    await expectRejection(
      sql,
      {
        name: "skill_gap with a fallback URL and no label",
        rule: "RLE §9",
        statement: `${SEED_ANALYSIS}
          insert into skills (id, name, category)
            values ('00000000-0000-4000-8000-0000000000aa', 'SmokeSkill', 'practice');
          insert into skill_gaps
            (clerk_user_id, analysis_id, skill_id, user_level, required_level, note,
             fallback_url, fallback_label)
          values ('smoke-user', '00000000-0000-4000-8000-00000000cafe',
                  '00000000-0000-4000-8000-0000000000aa', 'none', 'working', 'x',
                  'https://roadmap.sh/react', null)`,
      },
      "23514",
    ),
  );

  /* ---------------- 5. RLE §5/§6 — severity is a percentage, or it is a bug */

  // severity = importance × (1 − evidence) × 100, every input clamped 0–1 in
  // lib/domain/severity.ts. A value outside the range means the pure function
  // was bypassed, and this is the only layer that can notice.
  results.push(
    await expectRejection(
      sql,
      {
        name: "skill_gap with a severity above 100",
        rule: "RLE §5",
        statement: `${SEED_ANALYSIS}
          insert into skills (id, name, category)
            values ('00000000-0000-4000-8000-0000000000ab', 'SmokeSkill2', 'practice');
          insert into skill_gaps
            (clerk_user_id, analysis_id, skill_id, user_level, required_level, note, severity)
          values ('smoke-user', '00000000-0000-4000-8000-00000000cafe',
                  '00000000-0000-4000-8000-0000000000ab', 'none', 'working', 'x', 140.0)`,
      },
      "23514",
    ),
  );

  /* --------------------------------- 5b. F23 — the two new caps and expiry */

  results.push(
    await expectRejection(
      sql,
      {
        name: "cap_roadmaps above the published ceiling",
        rule: "F23",
        statement: `insert into users (clerk_user_id, email_hash, cap_roadmaps)
          values ('smoke-user-roadmaps', 'x', 201)`,
      },
      "23514",
    ),
  );

  results.push(
    await expectRejection(
      sql,
      {
        name: "cap_job_searches above the published ceiling",
        rule: "F23",
        statement: `insert into users (clerk_user_id, email_hash, cap_job_searches)
          values ('smoke-user-jobsearches', 'x', 501)`,
      },
      "23514",
    ),
  );

  // G7: the bug this constraint exists to make unrepresentable — a paid plan
  // granted once and never checked again. A row claiming 'pro' with no
  // expiry is the exact state `effectivePlan` (lib/domain/entitlements.ts)
  // would otherwise have no way to ever call lapsed.
  results.push(
    await expectRejection(
      sql,
      {
        name: "a paid plan with no expiry",
        rule: "F23",
        statement: `insert into users (clerk_user_id, email_hash, plan, plan_expires_at)
          values ('smoke-user-planexp', 'x', 'pro', null)`,
      },
      "23514",
    ),
  );

  /* --------------------------------------------- 5c. N14 — a roadmap item's FK must match its kind */

  // The roadmap's version of N1/N2: a step that names nothing is a claim
  // about work the user never generated. `kind='question'` requires
  // question_id — this row claims the kind and gives it nothing to point at.
  results.push(
    await expectRejection(
      sql,
      {
        name: "roadmap_item of kind 'question' with no question_id",
        rule: "N14",
        statement: `${SEED_ANALYSIS}
          insert into roadmaps (id, clerk_user_id, analysis_id)
          values ('00000000-0000-4000-8000-00000000f00d', 'smoke-user',
                  '00000000-0000-4000-8000-00000000cafe');
          insert into roadmap_items
            (clerk_user_id, roadmap_id, key, section, ordinal, label, kind)
          values ('smoke-user', '00000000-0000-4000-8000-00000000f00d',
                  'rehearse-nothing', 'rehearse', 0, 'Rehearse: nothing', 'question')`,
      },
      "23514",
    ),
  );

  /* -------------------------------------------- 5d. F22 — an "applied" job needs its date */

  results.push(
    await expectRejection(
      sql,
      {
        name: "saved_job marked 'applied' with no applied_at",
        rule: "F22",
        statement: `insert into users (clerk_user_id, email_hash) values ('smoke-user-job', 'x');
          insert into job_listings
            (id, source, external_id, url, title, company, location, snippet, expires_at)
          values ('00000000-0000-4000-8000-0000000000ee', 'freehire', 'smoke-ext-1',
                  'https://example.com/job', 'Smoke Job', 'Acme', 'Remote', 'x',
                  now() + interval '30 days');
          insert into saved_jobs (clerk_user_id, listing_id, status, applied_at)
          values ('smoke-user-job', '00000000-0000-4000-8000-0000000000ee', 'applied', null)`,
      },
      "23514",
    ),
  );

  /* ------------------------------------- 5e. F22.1 — triage facts stay in vocabulary */

  // A fourth work mode would be a word the triage has no rule for — it
  // would read as "unknown" and quietly pass a listing it should flag.
  results.push(
    await expectRejection(
      sql,
      {
        name: "job_listing with a work_mode outside remote/hybrid/onsite",
        rule: "F22.1",
        statement: `insert into job_listings
            (source, external_id, url, title, company, location, snippet, work_mode, expires_at)
          values ('freehire', 'smoke-ext-mode', 'https://example.com/job', 'Smoke Job', 'Acme',
                  'Remote', 'x', 'flexible', now() + interval '30 days')`,
      },
      "23514",
    ),
  );

  results.push(
    await expectRejection(
      sql,
      {
        name: "job_search with a recency window past a year",
        rule: "F22.1",
        statement: `insert into users (clerk_user_id, email_hash) values ('smoke-user-window', 'x');
          insert into job_searches (clerk_user_id, query_hash, posted_within_days)
          values ('smoke-user-window', 'h', 400)`,
      },
      "23514",
    ),
  );

  /* ---------------------------------- 5f. F29.2 — the push outbox stays in bounds */

  // A tap must open an in-app page. "/\evil.com" is the one a prefix check
  // misses: WHATWG URL parsing reads it as "//evil.com".
  results.push(
    await expectRejection(
      sql,
      {
        name: "push_delivery whose url leaves the app (backslash)",
        rule: "F29.2",
        statement: `insert into users (clerk_user_id, email_hash) values ('smoke-user-push', 'x');
          insert into push_deliveries
            (clerk_user_id, category, dedupe_key, title, body, url, tag, expires_at)
          values ('smoke-user-push', 'test', 'test:smoke', 'Hi', '', E'/\\\\evil.com', 'smoke',
                  now() + interval '1 hour')`,
      },
      "23514",
    ),
  );

  results.push(
    await expectRejection(
      sql,
      {
        name: "push_delivery retried past its attempt cap",
        rule: "F29.2",
        statement: `insert into users (clerk_user_id, email_hash) values ('smoke-user-push2', 'x');
          insert into push_deliveries
            (clerk_user_id, category, dedupe_key, title, body, url, tag, expires_at, attempts)
          values ('smoke-user-push2', 'test', 'test:smoke', 'Hi', '', '/profile', 'smoke',
                  now() + interval '1 hour', 6)`,
      },
      "23514",
    ),
  );

  /* ------------------------ 5g. F34 — practice shapes and the grades cap */

  // One bad write per new CHECK. Each seeds its parent chain (SEED_QUESTION), so the
  // CHECK is what refuses it and not a foreign key; each runs in a rolled-back
  // transaction. No case for practice_attempts.ai_run_id: it has no CHECK, on purpose.
  const f34: { name: string; statement: string }[] = [
    {
      name: "interview_questions_checkpoints — two checkpoints",
      statement: question("checkpoints, follow_ups, red_flag", "array['a1111','b2222'], array['why? ok yes'], 'claims experience not shown'"),
    },
    {
      name: "interview_questions_follow_ups — four follow-ups",
      statement: question(
        "checkpoints, follow_ups, red_flag",
        "array['a1111','b2222','c3333'], array['f1 follow up','f2 follow up','f3 follow up','f4 follow up'], 'claims experience not shown'",
      ),
    },
    {
      name: "interview_questions_red_flag_len — a five-character red flag",
      statement: question("checkpoints, follow_ups, red_flag", "array['a1111','b2222','c3333'], array['why? ok yes'], 'short'"),
    },
    {
      name: "interview_questions_practice_shape — checkpoints without a red flag",
      statement: question("checkpoints, follow_ups, red_flag", "array['a1111','b2222','c3333'], array['why? ok yes'], null"),
    },
    {
      name: "question_practice_notes_len — notes of 2001 characters",
      statement: `${SEED_QUESTION}
        insert into question_practice (clerk_user_id, analysis_id, question_id, notes, updated_at)
        values ('smoke-user', ${AID}, ${QID}, repeat('n', 2001), now())`,
    },
    {
      name: "practice_attempts_ticks — two ticks",
      statement: attempt("rating, checkpoints_ticked", "'weak', array[true,false]"),
    },
    {
      name: "practice_attempts_ticks_rated — ticks with no rating",
      statement: attempt(
        "checkpoints_ticked, answer_text, grade, graded_at",
        "array[true,false,true], 'x', '{}'::jsonb, now()",
      ),
    },
    {
      name: "practice_attempts_seconds — 3601 seconds",
      statement: attempt("rating, seconds_used", "'weak', 3601"),
    },
    {
      name: "practice_attempts_answer_len — an empty answer",
      statement: attempt("answer_text, grade, graded_at", "'', '{}'::jsonb, now()"),
    },
    {
      name: "practice_attempts_grade_shape — an answer with no grade",
      statement: attempt("rating, answer_text", "'weak', 'x'"),
    },
    {
      name: "practice_attempts_not_empty — neither a rating nor a grade",
      statement: attempt("seconds_used", "10"),
    },
    {
      name: "users_cap_grades — 201 graded answers",
      statement: `insert into users (clerk_user_id, email_hash, cap_grades) values ('smoke-user-grades', 'x', 201)`,
    },
    {
      name: "workspace_settings_cap_grades — 201 graded answers",
      statement: `insert into workspace_settings (id, cap_grades, updated_at) values ('smoke-f34', 201, now())`,
    },
    {
      name: "plan_configs_cap_grades — 201 graded answers",
      statement: `delete from plan_configs where id = 'pro';
        insert into plan_configs
          (id, name, price_paise, unit, tagline, cta, cap_tokens, cap_analyses, cap_resumes,
           cap_answers, cap_courses, cap_roadmaps, cap_job_searches, cap_grades, updated_at)
        values ('pro', 'Smoke', 100, 'month', 'x', 'x', 1, 1, 1, 1, 1, 1, 1, 201, now())`,
    },
  ];
  for (const c of f34) {
    results.push(await expectRejection(sql, { ...c, rule: "F34" }, "23514"));
  }

  // The array columns are NOT NULL: a NULL would sail past every cardinality() CHECK
  // above. 23502 not_null_violation.
  const f34Nulls: { name: string; statement: string }[] = [
    {
      name: "interview_questions.checkpoints NOT NULL — NULL checkpoints with a red flag",
      statement: question("checkpoints, follow_ups, red_flag", "null, array['why? ok yes'], 'claims experience not shown'"),
    },
    {
      name: "interview_questions.follow_ups NOT NULL — NULL follow-ups",
      statement: question("checkpoints, follow_ups, red_flag", "array['a1111','b2222','c3333'], null, 'claims experience not shown'"),
    },
    {
      name: "practice_attempts.checkpoints_ticked NOT NULL — NULL ticks with a rating",
      statement: attempt("rating, checkpoints_ticked", "'weak', null"),
    },
  ];
  for (const c of f34Nulls) {
    results.push(await expectRejection(sql, { ...c, rule: "F34" }, "23502"));
  }

  /* ------------------------------- 5h. F35 — the practice library's shapes */

  const progress = (cols: string, vals: string) =>
    `insert into problem_progress (clerk_user_id, updated_at, ${cols}) values ('smoke-user', now(), ${vals})`;
  const submission = (o: { slug?: string; language?: string; code?: string; passed?: number; total?: number; seconds?: number }) =>
    `insert into problem_submissions (clerk_user_id, slug, language, code, passed, total, seconds_used)
       values ('smoke-user', ${o.slug ?? "'two-sum'"}, '${o.language ?? "javascript"}', ${o.code ?? "'x'"},
               ${o.passed ?? 1}, ${o.total ?? 6}, ${o.seconds ?? 10})`;
  const f35: { name: string; statement: string }[] = [
    { name: "problem_progress_slug — a slug with spaces", statement: progress("slug", "'Two Sum'") },
    { name: "problem_progress_notes_len — 4,001 characters", statement: progress("slug, notes", "'two-sum', repeat('x', 4001)") },
    { name: "problem_submissions_slug — an empty slug", statement: submission({ slug: "''" }) },
    { name: "problem_submissions_code_len — 12,001 characters", statement: submission({ code: "repeat('x', 12001)" }) },
    { name: "problem_submissions_counts — more passes than tests", statement: submission({ passed: 7, total: 6 }) },
    { name: "problem_submissions_seconds — more than a day", statement: submission({ seconds: 86_401 }) },
  ];
  for (const c of f35) {
    results.push(await expectRejection(sql, { ...c, rule: "F35" }, "23514"));
  }
  // The enum is what says which languages run. 22P02 invalid_text_representation.
  results.push(
    await expectRejection(sql, { name: "code_language — a language nobody runs", rule: "F36", statement: submission({ language: "ruby" }) }, "22P02"),
  );

  /* ------------------------------------------ 6. N10 — RLS denies strangers */
  results.push(...(await rlsCheck()));

  await sql.end();

  console.log("\nConstraint smoke test\n");
  for (const r of results) {
    console.log(`${r.passed ? "PASS" : "FAIL"}  [${r.rule}] ${r.name}\n      ${r.detail}`);
  }

  const failed = results.filter((r) => !r.passed);
  console.log(`\n${results.length - failed.length}/${results.length} guards confirmed.`);
  if (failed.length > 0) {
    console.error("\nThe safety net is not connected. Do not proceed past the M1 gate.");
    process.exit(1);
  }
}

async function expectRejection(
  sql: postgres.Sql,
  check: { name: string; rule: string; statement: string },
  expectedSqlState?: string,
): Promise<Check> {
  try {
    await sql.begin(async (tx) => {
      await tx.unsafe(check.statement);
      throw new Error("__ACCEPTED__");
    });
    return { ...check, passed: false, detail: "the database ACCEPTED the bad row" };
  } catch (e) {
    const error = e as { message?: string; code?: string };
    if (error.message === "__ACCEPTED__") {
      return { ...check, passed: false, detail: "the database ACCEPTED the bad row" };
    }
    const code = error.code ?? "unknown";
    if (expectedSqlState && code !== expectedSqlState) {
      return {
        ...check,
        passed: false,
        detail: `rejected with SQLSTATE ${code}, expected ${expectedSqlState}`,
      };
    }
    return { ...check, passed: true, detail: `rejected with SQLSTATE ${code}` };
  }
}

/**
 * RLS through an ANON client with no session token. The integration supplies
 * the "authenticated" claim; a request without it must read nothing.
 */
/**
 * Own-rows tables (F21/F22 added `saved_jobs`, `job_searches`,
 * `roadmap_items` to the list `analyses` was the sole member of) and the two
 * no-policy cache tables (`job_listings`, `job_search_hits` — JS-9), each
 * checked the same way: an anonymous client must never read a row.
 */
const RLS_TABLES = ["analyses", "saved_jobs", "job_searches", "roadmap_items", "job_listings", "job_search_hits"];

async function rlsCheck(): Promise<Check[]> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !publishableKey) {
    return RLS_TABLES.map((table) => ({
      name: `anonymous select under RLS (${table})`,
      rule: "N10",
      passed: false,
      detail: "NEXT_PUBLIC_SUPABASE_URL / PUBLISHABLE_KEY not set — cannot verify RLS",
    }));
  }

  const anon = createClient(supabaseUrl, publishableKey, { auth: { persistSession: false } });

  return Promise.all(
    RLS_TABLES.map(async (table) => {
      // "*", not "id": job_search_hits has no id column (its primary key is
      // the composite search_id/listing_id), and every other table here does
      // — one shape covers all six without special-casing the one exception.
      const { data, error } = await anon.from(table).select("*").limit(1);

      if (error) {
        return {
          name: `anonymous select under RLS (${table})`,
          rule: "N10",
          passed: true,
          detail: `denied: ${error.code ?? error.message}`,
        };
      }
      if ((data ?? []).length === 0) {
        return {
          name: `anonymous select under RLS (${table})`,
          rule: "N10",
          passed: true,
          detail: "returned zero rows (policy filtered everything, as intended)",
        };
      }
      return {
        name: `anonymous select under RLS (${table})`,
        rule: "N10",
        passed: false,
        detail: `an anonymous client READ ${data!.length} row(s) — RLS is not enforced`,
      };
    }),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
