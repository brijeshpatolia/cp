// How teams are made: within each location, people are shuffled and dealt into as
// many teams as that location's team size calls for, so team sizes there differ by
// at most one and no team is bigger than the size asked for.
type Random = () => number;

export function shuffle<T>(items: T[], random: Random = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Number of teams for `people` people, at most `size` to a team.
export function teamCountFor(people: number, size: number) {
  return people === 0 ? 0 : Math.ceil(people / size);
}

// The sizes those teams come out at, largest first: 23 people at size 5 → [5, 5, 5, 4, 4].
export function teamSizesFor(people: number, size: number): number[] {
  const n = teamCountFor(people, size);
  return Array.from({ length: n }, (_, i) => Math.floor(people / n) + (i < people % n ? 1 : 0));
}

export function makeTeams<T>(people: T[], size: number, random: Random = Math.random): T[][] {
  const teams: T[][] = Array.from({ length: teamCountFor(people.length, size) }, () => []);
  shuffle(people, random).forEach((person, i) => teams[i % teams.length].push(person));
  return teams;
}

// Index of one of the smallest teams (ties at random): where a late arrival sits, as
// tables only have so many seats.
export function pickSmallest(sizes: number[], random: Random = Math.random): number {
  const min = Math.min(...sizes);
  const smallest = sizes.flatMap((n, i) => (n === min ? [i] : []));
  return smallest[Math.floor(random() * smallest.length)];
}

export function pickLeader<T>(members: T[], random: Random = Math.random): T | null {
  return members.length ? members[Math.floor(random() * members.length)] : null;
}
