import { Fragment } from "react";
import type { PlacedNode, Slot, Structure } from "@/lib/domain/trace-view";

/** F36 — draws what the running code holds. What just changed has a heavier edge as well as the spark. */
export function Structures({ all }: { all: Structure[] }) {
  if (all.length === 0) return <p className="viz-quiet">Nothing but plain values yet. They are listed under the running call.</p>;
  return (
    <div className="viz-structures">
      {all.map((s) => (
        <figure key={s.key} className="viz-figure">
          <figcaption>
            <code>{[...new Set(s.names)].join(", ") || "nodes"}</code> <span>{kindOf(s)}</span>
            {(s.kind === "tree" || s.kind === "graph") && s.nodes.some((n) => n.open && n.names.length === 0) ? <span>, dashed where a call is still open</span> : null}
          </figcaption>
          <div className="viz-scroll">
            <Drawing s={s} />
          </div>
        </figure>
      ))}
    </div>
  );
}

const count = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : more}`;
function kindOf(s: Structure): string {
  switch (s.kind) {
    case "array":
      return count(s.slots.length + s.more, s.text ? "letter" : "item");
    case "grid":
      return `${count(s.rows.length + s.more, "row")} of ${s.columns.length + s.moreColumns}`;
    case "map":
      return count(s.entries.length + s.more, "entry", "entries");
    case "set":
      return `set of ${s.items.length + s.more}`;
    case "list":
      return count(s.nodes.length, "linked node");
    case "object":
      return s.type;
    default:
      return `${s.kind} of ${count(s.nodes.length, "node")}`;
  }
}

function Drawing({ s }: { s: Structure }) {
  switch (s.kind) {
    case "array":
      return (
        <>
          <ol className="viz-cells">
            {s.slots.map((c, i) => (
              <Cell key={i} slot={c} index={i} />
            ))}
            {s.slots.length === 0 ? <li className="viz-quiet">empty</li> : null}
            <More n={s.more} />
          </ol>
          {s.past.length > 0 ? <p className="viz-past">{s.past.join(", ")}: outside it</p> : null}
        </>
      );
    case "grid":
      return (
        <>
          <table className="viz-grid">
            <thead>
              <tr>
                <td />
                {s.columns.map((marks, c) => (
                  <th key={c} scope="col">
                    {c}
                    {marks.length > 0 ? <b>{marks.join(" ")}</b> : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.rows.map((r, i) => (
                <tr key={i}>
                  <th scope="row">
                    {i}
                    {r.marks.length > 0 ? <b>{r.marks.join(" ")}</b> : null}
                  </th>
                  {r.slots.map((c, j) => (
                    <td key={j} data-changed={c.changed || undefined} data-here={(r.marks.length > 0 && (s.columns[j]?.length ?? 0) > 0) || undefined}>
                      {c.text}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {s.more + s.moreColumns > 0 ? (
            <p className="viz-quiet">and {[...(s.more > 0 ? [count(s.more, "more row")] : []), ...(s.moreColumns > 0 ? [count(s.moreColumns, "more column")] : [])].join(", ")}</p>
          ) : null}
        </>
      );
    case "map":
      return (
        <dl className="viz-pairs">
          {s.entries.map((e, i) => (
            <div key={i} data-changed={e.changed || undefined}>
              <dt>{e.key}</dt>
              <dd>{e.value}</dd>
            </div>
          ))}
          {s.entries.length === 0 ? <p className="viz-quiet">empty</p> : null}
          {s.more > 0 ? <p className="viz-quiet">and {s.more} more</p> : null}
        </dl>
      );
    case "object":
      return (
        <dl className="viz-pairs">
          {s.fields.map((f) => (
            <div key={f.name} data-changed={f.changed || undefined}>
              <dt>{f.name}</dt>
              <dd>{f.text}</dd>
            </div>
          ))}
        </dl>
      );
    case "set":
      return (
        <ul className="viz-cells">
          {s.items.map((x, i) => (
            <li key={i} className="viz-cell" data-changed={x.changed || undefined}>
              <span>{x.text}</span>
            </li>
          ))}
          {s.items.length === 0 ? <li className="viz-quiet">empty</li> : null}
          <More n={s.more} />
        </ul>
      );
    case "list":
      return (
        <ol className="viz-chain">
          {s.nodes.map((n) => (
            <Fragment key={n.id}>
              <li data-changed={n.changed || undefined} data-named={n.names.length > 0 || undefined}>
                <small>{n.names.join(" ") || "\u00a0"}</small>
                <span>{n.text}</span>
              </li>
              <li aria-hidden="true" className="viz-arrow">
                →
              </li>
            </Fragment>
          ))}
          <li className="viz-end">{s.end}</li>
        </ol>
      );
    default:
      return <Nodes s={s} />;
  }
}

function Cell({ slot, index }: { slot: Slot; index: number }) {
  return (
    <li className="viz-cell" data-changed={slot.changed || undefined} data-here={slot.marks.length > 0 || undefined}>
      <small>{index}</small>
      <span>{slot.text}</span>
      {slot.marks.length > 0 ? <b>{slot.marks.join(" ")}</b> : null}
    </li>
  );
}

const More = ({ n }: { n: number }) => (n > 0 ? <li className="viz-quiet">and {n} more</li> : null);

const UNIT = 56;
const R = 17;
const LEVEL = 62;

function Nodes({ s }: { s: Extract<Structure, { kind: "tree" | "graph" }> }) {
  const high = s.kind === "tree" ? LEVEL : UNIT;
  const at = new Map(s.nodes.map((n) => [n.id, { x: (n.x + 0.5) * UNIT, y: n.y * high + R + 4 }]));
  const width = s.width * UNIT;
  const height = (s.height - 1) * high + 2 * R + 24;
  const label = `${s.kind === "tree" ? "Tree" : "Graph"}: ${s.nodes.map((n) => n.text).join(", ")}`;
  return (
    <svg className="viz-nodes" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      {s.edges.map((e) => {
        const [a, b] = [at.get(e.from)!, at.get(e.to)!];
        return <line key={`${e.from}-${e.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} data-side={e.side || undefined} />;
      })}
      {s.nodes.map((n: PlacedNode) => {
        const p = at.get(n.id)!;
        return (
          <g key={n.id} data-named={n.names.length > 0 || undefined} data-open={n.open || undefined} data-changed={n.changed || undefined}>
            <title>{[n.text, ...n.names, ...(n.open ? ["in a call that is still open"] : [])].join(", ")}</title>
            <circle cx={p.x} cy={p.y} r={R} />
            <text x={p.x} y={p.y + 4} textAnchor="middle">
              {n.text.length > 5 ? `${n.text.slice(0, 4)}…` : n.text}
            </text>
            {n.names.length > 0 ? (
              <text className="viz-name" x={p.x} y={p.y + R + 13} textAnchor="middle">
                {n.names.join(" ")}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
