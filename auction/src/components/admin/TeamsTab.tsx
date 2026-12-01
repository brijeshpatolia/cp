"use client";

import { useState } from "react";
import { teamCountFor, teamSizesFor } from "@/lib/balance";
import { fmt } from "@/lib/client";
import { groupByLocation } from "@/lib/locations";
import { MAX_TEAM_SIZE, MIN_TEAM_SIZE, teamSizeFor } from "@/lib/settings";
import type { AdminTeam } from "@/lib/types";
import { QrCode } from "../QrCode";
import { Button, Card } from "../ui";
import type { TabProps } from "./AdminApp";
import { EditableText } from "./PeopleTab";

// "6", or "5–6" when the teams come out at different sizes.
function sizeRange(sizes: number[]) {
  const min = Math.min(...sizes);
  const max = Math.max(...sizes);
  return min === max ? `${max}` : `${min}–${max}`;
}

export function TeamsTab({ o, act }: TabProps) {
  // Sizes typed in here, by location; others come from Settings (or the last teams made).
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [paddle, setPaddle] = useState<{ team: AdminTeam; url: string } | null>(null);
  const hasTeams = o.teams.length > 0;
  const groups = groupByLocation(o.participants, o.settings.locations);
  const sizeOf = (location: string) => sizes[location] ?? teamSizeFor(o.settings, location);
  const valid = groups.every((g) => {
    const n = sizeOf(g.location);
    return Number.isInteger(n) && n >= MIN_TEAM_SIZE && n <= MAX_TEAM_SIZE;
  });
  const totalTeams = valid ? groups.reduce((sum, g) => sum + teamCountFor(g.people.length, sizeOf(g.location)), 0) : 0;
  const manyLocations = new Set(o.teams.map((t) => t.location)).size > 1;

  async function makePaddle(team: AdminTeam) {
    const res = await act({ action: "team.paddle", teamId: team.id });
    if (res?.paddlePath) setPaddle({ team, url: `${window.location.origin}${res.paddlePath}` });
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <p className="font-bold">{hasTeams ? "Reshuffle teams" : "Make teams"}</p>
        <p className="text-sm text-muted">
          Teams are made within each location, at most the team size you set for it. Everyone is shuffled at random, and each
          team gets a random leader.
        </p>
        {groups.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nobody has checked in yet.</p>
        ) : (
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-1 font-medium">Location</th>
                <th className="py-1 text-right font-medium">People</th>
                <th className="py-1 pl-4 font-medium">Team size</th>
                <th className="py-1 font-medium">Makes</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => {
                const size = sizeOf(g.location);
                const ok = Number.isInteger(size) && size >= MIN_TEAM_SIZE && size <= MAX_TEAM_SIZE;
                const split = ok ? teamSizesFor(g.people.length, size) : [];
                return (
                  <tr key={g.location} className="border-t border-line">
                    <td className="py-1.5 font-semibold">📍 {g.location || "No location"}</td>
                    <td className="tabular py-1.5 text-right">{g.people.length}</td>
                    <td className="py-1.5 pl-4">
                      <input
                        type="number"
                        min={MIN_TEAM_SIZE}
                        max={MAX_TEAM_SIZE}
                        className={`w-20 rounded-lg border bg-bg px-2 py-1 text-ink outline-none focus:border-accent ${ok ? "border-line" : "border-bad"}`}
                        value={Number.isNaN(size) ? "" : size}
                        onChange={(e) => setSizes({ ...sizes, [g.location]: e.target.valueAsNumber })}
                        aria-label={`Team size for ${g.location || "people with no location"}`}
                      />
                    </td>
                    <td className="py-1.5 text-muted">
                      {ok ? (
                        <>
                          <b className="text-ink">
                            {split.length} {split.length === 1 ? "team" : "teams"}
                          </b>{" "}
                          of {sizeRange(split)}
                        </>
                      ) : (
                        <span className="text-bad">
                          Size must be {MIN_TEAM_SIZE}–{MAX_TEAM_SIZE}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            onClick={() =>
              act(
                { action: "teams.generate", sizes: Object.fromEntries(groups.map((g) => [g.location, sizeOf(g.location)])) },
                hasTeams ? "Reshuffle everyone into new teams? Names, colours and leaders are reassigned." : undefined,
              )
            }
            disabled={groups.length === 0 || !valid}
          >
            {hasTeams ? "Reshuffle" : "Make"} {totalTeams > 0 && `${totalTeams} `}teams
          </Button>
          {hasTeams && (
            <Button variant="ghost" onClick={() => act({ action: "teams.clear" }, "Delete all teams? People stay checked in.")}>
              Delete teams
            </Button>
          )}
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {o.teams.map((t) => {
          const members = o.participants.filter((p) => p.teamId === t.id);
          return (
            <Card key={t.id} className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={t.color}
                  onChange={(e) => act({ action: "team.update", id: t.id, color: e.target.value })}
                  className="h-8 w-8 shrink-0 cursor-pointer rounded border border-line"
                  aria-label="Team colour"
                />
                <EditableText value={t.name} className="text-lg font-extrabold" onSave={(v) => act({ action: "team.update", id: t.id, name: v })} />
              </div>
              {manyLocations && <p className="text-sm font-semibold text-muted">📍 {t.location || "No location"}</p>}
              <div className="grid grid-cols-2 gap-2 text-sm">
                <label className="flex items-center gap-2">
                  Table
                  <EditableText value={String(t.tableNo)} onSave={(v) => act({ action: "team.update", id: t.id, tableNo: Number(v) })} />
                </label>
                <label className="flex items-center gap-2">
                  {o.settings.currency}
                  <EditableText value={String(t.coins)} onSave={(v) => act({ action: "team.update", id: t.id, coins: Number(v) })} />
                </label>
              </div>
              {t.coinsLeft !== t.coins && (
                <p className="text-xs text-muted">
                  {fmt(t.coinsLeft)} left after {fmt(t.coins - t.coinsLeft)} spent
                </p>
              )}
              <div className="flex items-center gap-2 text-sm">
                <span>👑</span>
                <select
                  className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-2 py-1"
                  value={t.leaderId ?? ""}
                  onChange={(e) => act({ action: "team.setLeader", teamId: t.id, participantId: Number(e.target.value) })}
                >
                  {t.leaderId === null && <option value="">No leader</option>}
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <Button size="sm" variant="secondary" onClick={() => act({ action: "team.rerollLeader", teamId: t.id })}>
                  🎲 Re-roll
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Button size="sm" variant="secondary" onClick={() => makePaddle(t)}>
                  Paddle QR
                </Button>
                {t.paddles > 0 && (
                  <Button size="sm" variant="ghost" onClick={() => act({ action: "team.revokePaddles", teamId: t.id }, "Stop all extra paddle phones for this team?")}>
                    Revoke {t.paddles} paddle{t.paddles === 1 ? "" : "s"}
                  </Button>
                )}
              </div>
              <ul className="divide-y divide-line text-sm">
                {members.map((m) => (
                  <li key={m.id} className="truncate py-1">
                    {t.leaderId === m.id && "👑 "}
                    {m.name}
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      {paddle && (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/60 p-4" onClick={() => setPaddle(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-surface p-5 text-center" onClick={(e) => e.stopPropagation()}>
            <p className="text-lg font-extrabold">Paddle for {paddle.team.name}</p>
            <p className="mt-1 text-sm text-muted">Scan with the phone that should bid for this team (works for 24 hours).</p>
            <QrCode value={paddle.url} className="mx-auto mt-4 w-64" />
            <p className="mt-3 text-xs break-all text-muted">{paddle.url}</p>
            <Button className="mt-4 w-full" onClick={() => setPaddle(null)}>
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
