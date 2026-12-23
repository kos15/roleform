-- F36: Java and C++ run too, so every value of code_language is allowed. Never restore this CHECK: rows would fail it.
ALTER TABLE "problem_submissions" DROP CONSTRAINT IF EXISTS "problem_submissions_language";
