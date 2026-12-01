// Locations people check in from. Teams are made within each location. Shared by
// server and client code (the admin page previews the teams it will make).

// Locations are matched ignoring case and extra spaces, so "pune " and "Pune" are one place.
export const locationKey = (location: string) => location.trim().replace(/\s+/g, " ").toLowerCase();

const tidy = (location: string) => location.trim().replace(/\s+/g, " ");

// Orders locations: the organizers' list first, in its order, then others
// alphabetically, and "no location" last.
export function compareLocations(listed: string[]) {
  const order = listed.map(locationKey);
  const rank = (key: string) => (key === "" ? Infinity : order.includes(key) ? order.indexOf(key) : order.length);
  return (a: string, b: string) => {
    const ka = locationKey(a);
    const kb = locationKey(b);
    return rank(ka) - rank(kb) || ka.localeCompare(kb);
  };
}

export interface LocationGroup<T> {
  location: string; // "" for people who gave none
  people: T[];
}

// Groups people by location, in compareLocations order. Each group is named as the
// organizers spell it, or else as most of its people typed it.
export function groupByLocation<T extends { location: string }>(people: T[], listed: string[] = []): LocationGroup<T>[] {
  const groups = new Map<string, { people: T[]; spellings: Map<string, number> }>();
  for (const person of people) {
    const key = locationKey(person.location);
    const group = groups.get(key) ?? { people: [] as T[], spellings: new Map<string, number>() };
    group.people.push(person);
    const spelling = tidy(person.location);
    group.spellings.set(spelling, (group.spellings.get(spelling) ?? 0) + 1);
    groups.set(key, group);
  }
  const compare = compareLocations(listed);
  return [...groups.entries()]
    .map(([key, group]) => {
      const listedName = listed.find((l) => locationKey(l) === key);
      const common = [...group.spellings.entries()].sort((a, b) => b[1] - a[1])[0][0];
      return { location: listedName ? tidy(listedName) : common, people: group.people };
    })
    .sort((a, b) => compare(a.location, b.location));
}

export const locationLabel = (location: string) => location || "No location";
