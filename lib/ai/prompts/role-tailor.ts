import type { RoleTailorInput } from "../agents/role-tailor";

export function staticContext(i: RoleTailorInput): string {
  return `Role being applied for: ${i.jobTitle}`;
}

export function dynamicContext(i: RoleTailorInput): string {
  return i.items
    .map((item) =>
      [
        `<item id="${item.bullet.id}" necessity="${item.requirement.necessity}">`,
        `<requirement>${item.requirement.text}</requirement>`,
        `<bullet>${item.bullet.text}</bullet>`,
        ...(item.correction ? [`<correction>${item.correction}</correction>`] : []),
        `</item>`,
      ].join("\n"),
    )
    .join("\n\n");
}
