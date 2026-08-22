import { presidents as rawPresidents } from "../../Dataset";

function cleanName(name) {
  return name.replace(/\.$/, "").trim();
}

// El dataset contiene un registro por mandato. Para el ranking necesitamos
// una sola ficha por persona y conservamos su periodo más reciente.
export const presidentesUnicos = Array.from(
  [...rawPresidents].reverse().reduce((map, president) => {
    const name = cleanName(president.name);
    const key = name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

    if (!map.has(key)) map.set(key, { ...president, name });
    return map;
  }, new Map()).values()
).sort((a, b) => Number.parseInt(b.tiempo, 10) - Number.parseInt(a.tiempo, 10));

export const demoTotals = {
  83: { total: 4850, backers: 18, hoursAgo: 1 },
  68: { total: 4200, backers: 21, hoursAgo: 3 },
  45: { total: 3650, backers: 14, hoursAgo: 5 },
  53: { total: 2900, backers: 11, hoursAgo: 8 },
  51: { total: 2450, backers: 9, hoursAgo: 12 },
  82: { total: 2200, backers: 10, hoursAgo: 17 },
  63: { total: 1750, backers: 7, hoursAgo: 23 },
  79: { total: 1400, backers: 6, hoursAgo: 28 },
  77: { total: 1150, backers: 5, hoursAgo: 31 },
  0: { total: 900, backers: 4, hoursAgo: 36 },
};

export function findPresident(id) {
  return presidentesUnicos.find((president) => String(president.id) === String(id));
}
