import type { DbProblemSummary } from "@/lib/domain/db-drill";

/**
 * F26.4 — the curated database bank.
 *
 * Hand-written drills for MySQL, PostgreSQL, MongoDB and Supabase, three per
 * engine (easy · medium · hard). Each one runs in the browser on its own
 * small dataset; the member's answer is checked against the reference answer
 * run on the same data, so there is no stored "expected" table to drift.
 * `tests/drill/db-bank.test.ts` runs every reference (it must pass), every
 * `trap` (it must fail) and every starter (it must not already pass).
 *
 * Zero tokens, no row written: practice here never counts against a plan.
 */

export interface DbProbe {
  /** Who runs the statement, in words: "member A", "a signed-out visitor". */
  label: string;
  /** A member's uuid (becomes `auth.uid()`), or "anon" for a signed-out request. */
  as: string;
  sql: string;
}

export interface DbProblem extends DbProblemSummary {
  statement: string;
  /** SQL engines: the DDL and rows, shown to the member as "Tables". */
  setup: string;
  /** MongoDB: the collections, shown as sample documents. */
  collections?: Record<string, Record<string, unknown>[]>;
  /** Supabase: the checks run as different members after the answer. */
  probes?: DbProbe[];
  /** Whether row order is part of the answer. */
  ordered: boolean;
  starter: string;
  hints: [string, string, string];
  solution: string;
  explanation: string;
  /** The usual wrong answer, and why it is wrong. Shown after the solution. */
  trap: { answer: string; why: string };
}

/* ------------------------------------------------------------------ data */

const SHOP = `
create table customers (
  id int primary key,
  name text not null,
  city text not null
);
insert into customers values
  (1, 'Asha', 'Pune'), (2, 'Ben', 'Leeds'), (3, 'Chen', 'Pune'),
  (4, 'Dara', 'Austin'), (5, 'Eli', 'Leeds');

create table products (
  id int primary key,
  name text not null,
  category text not null,
  price numeric(10,2) not null
);
insert into products values
  (1, 'Desk', 'Furniture', 250.00), (2, 'Chair', 'Furniture', 120.00),
  (3, 'Lamp', 'Lighting', 40.00), (4, 'Bulb', 'Lighting', 5.00),
  (5, 'Shelf', 'Furniture', 90.00), (6, 'Strip light', 'Lighting', 25.00);

create table orders (
  id int primary key,
  customer_id int not null references customers(id),
  ordered_at date not null,
  status text not null
);
insert into orders values
  (101, 1, '2024-01-05', 'shipped'), (102, 1, '2024-02-11', 'shipped'),
  (103, 2, '2024-02-14', 'cancelled'), (104, 3, '2024-03-02', 'shipped'),
  (105, 1, '2024-03-20', 'pending'), (106, 4, '2024-03-28', 'shipped');
`;

const STAFF = `
create table employees (
  id int primary key,
  name text not null,
  department text not null,
  salary int not null,
  manager_id int references employees(id)
);
insert into employees values
  (1, 'Mira', 'Engineering', 180000, null),
  (2, 'Noah', 'Engineering', 150000, 1),
  (3, 'Omar', 'Engineering', 150000, 1),
  (4, 'Pia', 'Sales', 95000, 1),
  (5, 'Quinn', 'Sales', 60000, 4),
  (6, 'Ravi', 'Engineering', 120000, 2),
  (7, 'Sara', 'Support', 70000, 4),
  (8, 'Tomas', 'Engineering', 180000, 1);
`;

const MEMBER_A = "aaaaaaaa-0000-4000-8000-000000000001";
const MEMBER_B = "bbbbbbbb-0000-4000-8000-000000000002";
const MEMBER_C = "cccccccc-0000-4000-8000-000000000003";

const TODOS = `
create table todos (
  id int primary key,
  user_id uuid not null,
  title text not null,
  done boolean not null default false
);
insert into todos values
  (1, '${MEMBER_A}', 'Write cover letter', false),
  (2, '${MEMBER_A}', 'Book a mock interview', true),
  (3, '${MEMBER_B}', 'Revise SQL joins', false);
grant select, insert, update, delete on todos to authenticated, anon;
alter table todos enable row level security;
`;

const TEAMS = `
create table team_members (
  team_id int not null,
  user_id uuid not null,
  primary key (team_id, user_id)
);
insert into team_members values
  (1, '${MEMBER_A}'), (1, '${MEMBER_B}'), (2, '${MEMBER_B}');

create table projects (
  id int primary key,
  team_id int not null,
  name text not null
);
insert into projects values
  (10, 1, 'Launch site'), (11, 1, 'Pricing page'), (12, 2, 'Data warehouse');

grant select on team_members, projects to authenticated, anon;
alter table projects enable row level security;
`;

// Stored out of name order on purpose: an answer that forgets .sort() must not pass by luck.
const USERS = [
  { _id: 5, name: "Eli", age: 31, city: "Leeds", active: true },
  { _id: 2, name: "Ben", age: 28, city: "Leeds", active: true },
  { _id: 4, name: "Dara", age: 37, city: "Austin", active: true },
  { _id: 3, name: "Chen", age: 41, city: "Pune", active: false },
  { _id: 1, name: "Asha", age: 34, city: "Pune", active: true },
];

const ORDERS = [
  {
    _id: 101,
    userId: 1,
    status: "shipped",
    items: [
      { sku: "desk", category: "Furniture", qty: 1, price: 250 },
      { sku: "lamp", category: "Lighting", qty: 2, price: 40 },
    ],
  },
  { _id: 102, userId: 1, status: "shipped", items: [{ sku: "chair", category: "Furniture", qty: 4, price: 120 }] },
  { _id: 103, userId: 2, status: "cancelled", items: [{ sku: "bulb", category: "Lighting", qty: 10, price: 5 }] },
  {
    _id: 104,
    userId: 3,
    status: "shipped",
    items: [
      { sku: "shelf", category: "Furniture", qty: 1, price: 90 },
      { sku: "strip", category: "Lighting", qty: 3, price: 25 },
    ],
  },
  { _id: 105, userId: 4, status: "shipped", items: [{ sku: "desk", category: "Furniture", qty: 2, price: 250 }] },
  { _id: 106, userId: 3, status: "shipped", items: [{ sku: "desk", category: "Furniture", qty: 3, price: 250 }] },
];

/* ------------------------------------------------------------------ bank */

export const DB_BANK: DbProblem[] = [
  /* --------------------------------------------------------------- MySQL */
  {
    slug: "mysql-second-highest-salary",
    title: "Second-highest salary",
    engine: "mysql",
    difficulty: "easy",
    topic: "LIMIT and NULL handling",
    statement:
      "Return the second-highest distinct salary in `employees` as one column, `second_highest_salary`. If there is no second salary the answer is a single row holding NULL — not an empty result.",
    setup: STAFF,
    ordered: true,
    starter: "SELECT salary\nFROM `employees`\n",
    hints: [
      "Two people can earn the same top salary. Which keyword collapses duplicates?",
      "MySQL's `LIMIT offset, count` skips rows: `LIMIT 1, 1` is the second row.",
      "Wrap the lookup in a scalar subquery and IFNULL(…, NULL) so an empty result becomes one NULL row.",
    ],
    solution:
      "SELECT IFNULL(\n  (SELECT DISTINCT salary FROM `employees` ORDER BY salary DESC LIMIT 1, 1),\n  NULL\n) AS second_highest_salary;",
    explanation:
      "DISTINCT removes the tie between equal salaries, ORDER BY … DESC puts the highest first, and LIMIT 1, 1 takes the second. The scalar subquery returns NULL when there is no second row, so the outer SELECT always yields exactly one row.",
    trap: {
      answer: "SELECT salary AS second_highest_salary FROM `employees` ORDER BY salary DESC LIMIT 1, 1;",
      why: "Without DISTINCT the second row is a tie with the first — Mira and Tomas both earn 180,000, so 180,000 comes back as 'second'. It also returns no row at all when there is no second salary.",
    },
  },
  {
    slug: "mysql-department-payroll",
    title: "Department payroll",
    engine: "mysql",
    difficulty: "medium",
    topic: "GROUP BY and HAVING",
    statement:
      "For each department whose average salary is above 75,000, return `department`, `headcount` and `total_salary`, largest total first.",
    setup: STAFF,
    ordered: true,
    starter: "SELECT `department`\nFROM `employees`\n",
    hints: [
      "One row per department means GROUP BY department.",
      "A condition on an aggregate (the average) cannot go in WHERE — WHERE runs before grouping.",
      "HAVING AVG(salary) > 75000, then ORDER BY the total descending.",
    ],
    solution:
      "SELECT `department`, COUNT(*) AS headcount, SUM(`salary`) AS total_salary\nFROM `employees`\nGROUP BY `department`\nHAVING AVG(`salary`) > 75000\nORDER BY total_salary DESC;",
    explanation:
      "GROUP BY collapses each department to one row; COUNT and SUM aggregate inside it. HAVING filters the groups after aggregation, which is where an average exists. Sales averages 77,500 and stays in even though Quinn earns 60,000; Support averages 70,000 and drops out.",
    trap: {
      answer:
        "SELECT `department`, COUNT(*) AS headcount, SUM(`salary`) AS total_salary\nFROM `employees`\nWHERE `salary` > 75000\nGROUP BY `department`\nORDER BY total_salary DESC;",
      why: "WHERE filters people before grouping: it drops Quinn from Sales instead of judging Sales by its average, so the headcount and total come out wrong.",
    },
  },
  {
    slug: "mysql-top-two-per-department",
    title: "Top two salaries per department",
    engine: "mysql",
    difficulty: "hard",
    topic: "Window functions (MySQL 8)",
    statement:
      "Return `department`, `name` and `salary` for everyone whose salary is among the two highest distinct salaries in their department. Ties share a place. Order by department, then salary descending, then name.",
    setup: STAFF,
    ordered: true,
    starter: "SELECT department, name, salary\nFROM `employees`\n",
    hints: [
      "'Among the two highest distinct salaries' with ties sharing a place is a ranking problem.",
      "RANK leaves gaps after a tie; DENSE_RANK does not. Which one keeps 'second place' after two people tie for it?",
      "Rank inside a derived table with DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC), then keep rank ≤ 2.",
    ],
    solution:
      "SELECT department, name, salary\nFROM (\n  SELECT department, name, salary,\n         DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS rnk\n  FROM `employees`\n) AS ranked\nWHERE rnk <= 2\nORDER BY department, salary DESC, name;",
    explanation:
      "PARTITION BY restarts the ranking for each department. DENSE_RANK gives Mira and Tomas rank 1 and Noah and Omar rank 2 — ties share a place and nothing is skipped. A window result cannot be filtered in the same SELECT's WHERE, so the ranking lives in a derived table.",
    trap: {
      answer:
        "SELECT department, name, salary\nFROM (\n  SELECT department, name, salary,\n         ROW_NUMBER() OVER (PARTITION BY department ORDER BY salary DESC) AS rnk\n  FROM `employees`\n) AS ranked\nWHERE rnk <= 2\nORDER BY department, salary DESC, name;",
      why: "ROW_NUMBER breaks ties arbitrarily, so it keeps two engineers and drops the rest, though four of them hold the top two salaries.",
    },
  },

  /* ---------------------------------------------------------- PostgreSQL */
  {
    slug: "postgres-no-shipped-orders",
    title: "Customers with nothing shipped",
    engine: "postgres",
    difficulty: "easy",
    topic: "Anti-joins",
    statement:
      "Return the `name` of every customer who has no shipped order — including customers with no orders at all. Order by name.",
    setup: SHOP,
    ordered: true,
    starter: "SELECT c.name\nFROM customers c\n",
    hints: [
      "You want customers for whom a matching row does NOT exist.",
      "NOT EXISTS with a correlated subquery reads exactly like the sentence.",
      "The status condition belongs inside the subquery: NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id AND o.status = 'shipped').",
    ],
    solution:
      "SELECT c.name\nFROM customers c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders o\n  WHERE o.customer_id = c.id AND o.status = 'shipped'\n)\nORDER BY c.name;",
    explanation:
      "NOT EXISTS keeps a customer when the subquery finds no shipped order for them. Ben has only a cancelled order and Eli has none; both qualify. The anti-join is also safe with NULLs, which NOT IN is not.",
    trap: {
      answer:
        "SELECT c.name\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.status <> 'shipped' OR o.id IS NULL\nORDER BY c.name;",
      why: "This finds customers with at least one non-shipped order, not customers with none shipped — Asha has a pending order, so she appears even though two of hers shipped.",
    },
  },
  {
    slug: "postgres-priciest-per-category",
    title: "Priciest product in each category",
    engine: "postgres",
    difficulty: "medium",
    topic: "DISTINCT ON",
    statement:
      "Return `category`, `name` and `price` of the most expensive product in each category, ordered by category.",
    setup: SHOP,
    ordered: true,
    starter: "SELECT category, name, price\nFROM products\n",
    hints: [
      "MAX(price) per category gives the price, but not which product has it.",
      "PostgreSQL's DISTINCT ON (expr) keeps the first row of each group — 'first' as ORDER BY defines it.",
      "DISTINCT ON (category) … ORDER BY category, price DESC.",
    ],
    solution:
      "SELECT DISTINCT ON (category) category, name, price\nFROM products\nORDER BY category, price DESC;",
    explanation:
      "DISTINCT ON keeps one row per category: the first under the ORDER BY. Its ORDER BY must start with the DISTINCT ON expression; price DESC then decides which row is first. A window function (ROW_NUMBER) is the portable equivalent.",
    trap: {
      answer: "SELECT category, MAX(name) AS name, MAX(price) AS price\nFROM products\nGROUP BY category\nORDER BY category;",
      why: "MAX(name) is the alphabetically last name, not the name of the priciest product — the aggregates are computed independently and don't belong to the same row.",
    },
  },
  {
    slug: "postgres-reporting-line",
    title: "Everyone in a reporting line",
    engine: "postgres",
    difficulty: "hard",
    topic: "Recursive CTEs",
    statement:
      "Return the `name` and `depth` of everyone who reports to Mira directly (depth 1) or indirectly (depth 2, 3, …). Order by depth, then name.",
    setup: STAFF,
    ordered: true,
    starter: "WITH RECURSIVE chain AS (\n  \n)\nSELECT name, depth FROM chain;",
    hints: [
      "A self-join finds direct reports; you don't know how many levels there are, so you need recursion.",
      "The anchor member selects Mira's direct reports at depth 1.",
      "The recursive member joins employees to the chain on e.manager_id = chain.id and adds 1 to depth; UNION ALL the two.",
    ],
    solution:
      "WITH RECURSIVE chain AS (\n  SELECT id, name, 1 AS depth\n  FROM employees\n  WHERE manager_id = (SELECT id FROM employees WHERE name = 'Mira')\n  UNION ALL\n  SELECT e.id, e.name, c.depth + 1\n  FROM employees e\n  JOIN chain c ON e.manager_id = c.id\n)\nSELECT name, depth FROM chain\nORDER BY depth, name;",
    explanation:
      "The anchor seeds the direct reports; each pass of the recursive member finds the reports of the rows found last time, until a pass finds none. Depth is carried along by adding one per level.",
    trap: {
      answer:
        "SELECT e.name, 1 AS depth\nFROM employees e\nJOIN employees m ON e.manager_id = m.id\nWHERE m.name = 'Mira'\nORDER BY depth, name;",
      why: "A single self-join stops at direct reports — Ravi, Quinn and Sara report to Mira through someone else and are missed.",
    },
  },

  /* ------------------------------------------------------------- MongoDB */
  {
    slug: "mongo-active-over-thirty",
    title: "Active members over thirty",
    engine: "mongodb",
    difficulty: "easy",
    topic: "find, projection, sort",
    statement:
      "From `users`, return documents shaped `{ name }` (no `_id`) for active users older than 30, sorted by name.",
    setup: "",
    collections: { users: USERS },
    ordered: true,
    starter: "db.users.find({  })",
    hints: [
      "Two conditions in one filter object are ANDed.",
      "Comparison operators look like { age: { $gt: 30 } }.",
      "The second argument to find is the projection: { _id: 0, name: 1 }. Then chain .sort({ name: 1 }).",
    ],
    solution: "db.users.find({ active: true, age: { $gt: 30 } }, { _id: 0, name: 1 }).sort({ name: 1 })",
    explanation:
      "The filter keeps active users with age > 30; the projection keeps only name and suppresses _id, which find returns unless told not to. Chen is over thirty but inactive.",
    trap: {
      answer: "db.users.find({ age: { $gt: 30 } }, { _id: 0, name: 1 }).sort({ name: 1 })",
      why: "Leaving out active: true lets Chen in — an inactive account still matches on age.",
    },
  },
  {
    slug: "mongo-revenue-by-category",
    title: "Shipped revenue by category",
    engine: "mongodb",
    difficulty: "medium",
    topic: "$unwind and $group",
    statement:
      "From `orders`, total the revenue (qty × price) of shipped orders per item category. Return documents shaped `{ _id: <category>, revenue: <number> }`, highest revenue first.",
    setup: "",
    collections: { orders: ORDERS },
    ordered: true,
    starter: "db.orders.aggregate([\n  \n])",
    hints: [
      "Filter early: $match on status before anything else.",
      "Each order holds an array of items; $unwind turns one order into one document per item.",
      "$group by '$items.category' with { $sum: { $multiply: ['$items.qty', '$items.price'] } }, then $sort by revenue descending.",
    ],
    solution:
      'db.orders.aggregate([\n  { $match: { status: "shipped" } },\n  { $unwind: "$items" },\n  { $group: { _id: "$items.category", revenue: { $sum: { $multiply: ["$items.qty", "$items.price"] } } } },\n  { $sort: { revenue: -1 } }\n])',
    explanation:
      "$match first keeps the pipeline small and drops the cancelled order. $unwind flattens items so $group can sum per category; $multiply computes each line's revenue inside the $sum.",
    trap: {
      answer:
        'db.orders.aggregate([\n  { $unwind: "$items" },\n  { $group: { _id: "$items.category", revenue: { $sum: { $multiply: ["$items.qty", "$items.price"] } } } },\n  { $sort: { revenue: -1 } }\n])',
      why: "Without the $match the cancelled order's bulbs are counted as revenue.",
    },
  },
  {
    slug: "mongo-top-spender-per-city",
    title: "Top spender in each city",
    engine: "mongodb",
    difficulty: "hard",
    topic: "$lookup and $group with $first",
    statement:
      "Using shipped `orders` and `users`, find each city's biggest spender. Return documents shaped `{ _id: <city>, name: <name>, spend: <number> }`, ordered by city. Cities with no shipped spend are left out.",
    setup: "",
    collections: { orders: ORDERS, users: USERS },
    ordered: true,
    starter: "db.orders.aggregate([\n  \n])",
    hints: [
      "First get spend per user: $match shipped, $unwind items, $group by userId.",
      "Bring in the city with $lookup from users on _id, then $unwind the joined array.",
      "$sort by spend descending, then $group by city taking $first of name and spend — the first is the biggest. Finish with $sort on _id.",
    ],
    solution:
      'db.orders.aggregate([\n  { $match: { status: "shipped" } },\n  { $unwind: "$items" },\n  { $group: { _id: "$userId", spend: { $sum: { $multiply: ["$items.qty", "$items.price"] } } } },\n  { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },\n  { $unwind: "$user" },\n  { $sort: { spend: -1 } },\n  { $group: { _id: "$user.city", name: { $first: "$user.name" }, spend: { $first: "$spend" } } },\n  { $sort: { _id: 1 } }\n])',
    explanation:
      "Grouping by user first gives one spend per person; $lookup joins the user document for the city. Sorting by spend before the second $group makes $first pick the top spender per city — $group keeps input order within each group.",
    trap: {
      answer:
        'db.orders.aggregate([\n  { $match: { status: "shipped" } },\n  { $unwind: "$items" },\n  { $group: { _id: "$userId", spend: { $sum: { $multiply: ["$items.qty", "$items.price"] } } } },\n  { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },\n  { $unwind: "$user" },\n  { $group: { _id: "$user.city", name: { $first: "$user.name" }, spend: { $max: "$spend" } } },\n  { $sort: { _id: 1 } }\n])',
      why: "$max finds the biggest spend, but $first without a prior $sort picks whichever user came first — the name and the spend can belong to different people.",
    },
  },

  /* ------------------------------------------------------------ Supabase */
  {
    slug: "supabase-own-rows",
    title: "Members see only their own rows",
    engine: "supabase",
    difficulty: "easy",
    topic: "Row Level Security: SELECT",
    statement:
      "`todos` has RLS enabled and no policies, so nobody can read anything. Write a policy so a signed-in member reads only their own todos (`user_id` is theirs) and a signed-out visitor reads none. The checks run `select id from todos order by id` as member A, member B and a signed-out visitor.",
    setup: TODOS,
    probes: [
      { label: "member A", as: MEMBER_A, sql: "select id from todos order by id" },
      { label: "member B", as: MEMBER_B, sql: "select id from todos order by id" },
      { label: "a signed-out visitor", as: "anon", sql: "select id from todos order by id" },
    ],
    ordered: true,
    starter: "create policy \"own todos\" on todos\n  for select\n  using ( );",
    hints: [
      "In Supabase, auth.uid() is the signed-in member's id, read from their JWT.",
      "Scope the policy to signed-in members with TO authenticated, so anon gets no policy at all.",
      "using (user_id = auth.uid()).",
    ],
    solution: 'create policy "own todos" on todos\n  for select\n  to authenticated\n  using (user_id = auth.uid());',
    explanation:
      "With RLS on, a row is visible only if some policy's USING clause is true for it. auth.uid() is null for a signed-out request and the policy is not granted to anon, so visitors see nothing; each member sees the rows whose user_id equals their own id.",
    trap: {
      answer: 'create policy "own todos" on todos\n  for select\n  using (true);',
      why: "using (true) turns RLS into a formality — every member, and every visitor, reads every row.",
    },
  },
  {
    slug: "supabase-insert-as-yourself",
    title: "Insert only as yourself",
    engine: "supabase",
    difficulty: "medium",
    topic: "Row Level Security: WITH CHECK",
    statement:
      "Members can already read their own todos. Add a policy so a signed-in member can insert a todo only for themselves: inserting a row with someone else's `user_id` must be refused, and signed-out visitors cannot insert at all.",
    setup: `${TODOS}\ncreate policy "own todos" on todos for select to authenticated using (user_id = auth.uid());\n`,
    probes: [
      {
        label: "member A, inserting for themselves",
        as: MEMBER_A,
        sql: `insert into todos (id, user_id, title) values (10, '${MEMBER_A}', 'Prep STAR stories') returning id`,
      },
      {
        label: "member A, inserting for member B",
        as: MEMBER_A,
        sql: `insert into todos (id, user_id, title) values (11, '${MEMBER_B}', 'Not yours')`,
      },
      {
        label: "a signed-out visitor",
        as: "anon",
        sql: `insert into todos (id, user_id, title) values (12, '${MEMBER_A}', 'Drive-by')`,
      },
    ],
    ordered: true,
    starter: "create policy \"insert own\" on todos\n  for insert\n  to authenticated\n",
    hints: [
      "USING decides which existing rows a statement can see; for an INSERT there is no existing row.",
      "WITH CHECK is evaluated against the new row — that's where an INSERT policy's condition goes.",
      "with check (user_id = auth.uid()).",
    ],
    solution: 'create policy "insert own" on todos\n  for insert\n  to authenticated\n  with check (user_id = auth.uid());',
    explanation:
      "An INSERT policy has only WITH CHECK: the new row must satisfy it or the statement fails with 'new row violates row-level security policy'. Without a policy for anon, visitors are refused outright.",
    trap: {
      answer: 'create policy "insert own" on todos\n  for insert\n  to authenticated\n  with check (true);',
      why: "with check (true) lets any signed-in member write rows that claim to belong to someone else.",
    },
  },
  {
    slug: "supabase-team-projects",
    title: "Projects of your teams",
    engine: "supabase",
    difficulty: "hard",
    topic: "Row Level Security through a join",
    statement:
      "`projects` belong to teams, and `team_members` lists who is in which team. Write a policy so a signed-in member reads the projects of every team they belong to and nothing else. Member A is in team 1; member B is in teams 1 and 2; member C is in none.",
    setup: TEAMS,
    probes: [
      { label: "member A", as: MEMBER_A, sql: "select id from projects order by id" },
      { label: "member B", as: MEMBER_B, sql: "select id from projects order by id" },
      { label: "member C", as: MEMBER_C, sql: "select id from projects order by id" },
    ],
    ordered: true,
    starter: "create policy \"team projects\" on projects\n  for select\n  to authenticated\n  using ( );",
    hints: [
      "The row being checked is a project; the fact you need lives in another table.",
      "A policy's USING clause can contain a subquery that refers to the row's own columns.",
      "using (exists (select 1 from team_members m where m.team_id = projects.team_id and m.user_id = auth.uid())).",
    ],
    solution:
      'create policy "team projects" on projects\n  for select\n  to authenticated\n  using (\n    exists (\n      select 1 from team_members m\n      where m.team_id = projects.team_id\n        and m.user_id = auth.uid()\n    )\n  );',
    explanation:
      "EXISTS checks membership per project row: the project is visible when the member has a row in team_members for that project's team. Index team_members (user_id, team_id) in production — the subquery runs for every row the query touches.",
    trap: {
      answer:
        'create policy "team projects" on projects\n  for select\n  to authenticated\n  using (team_id in (select team_id from team_members));',
      why: "The subquery forgot auth.uid(): it lists every team that has any member, so every signed-in member reads every project.",
    },
  },
];

export function dbProblem(slug: string): DbProblem | undefined {
  return DB_BANK.find((p) => p.slug === slug);
}
