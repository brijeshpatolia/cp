"use client";

import { useRef, useState, type FormEvent } from "react";
import { groupByLocation, locationKey } from "@/lib/locations";
import { Button, Card, inputClass, TeamDot } from "../ui";
import type { TabProps } from "./AdminApp";

export function PeopleTab({ o, act }: TabProps) {
  const listed = o.settings.locations;
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [location, setLocation] = useState(listed.length === 1 ? listed[0] : "");

  const q = query.trim().toLowerCase();
  const people = o.participants.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || p.location.toLowerCase().includes(q),
  );
  const unassigned = o.participants.filter((p) => !p.teamId).length;

  async function add(e: FormEvent) {
    e.preventDefault();
    const res = await act({ action: "participant.add", name, location });
    if (res) setName("");
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-ink px-3 py-1 font-bold text-bg">{o.participants.length} people</span>
          {groupByLocation(o.participants, listed).map((g) => (
            <span key={g.location} className="rounded-full bg-surface-2 px-3 py-1 font-semibold">
              📍 {g.location || "No location"} {g.people.length}
            </span>
          ))}
          {o.teams.length > 0 && unassigned > 0 && (
            <span className="rounded-full bg-bad px-3 py-1 font-semibold text-white">{unassigned} without a team</span>
          )}
        </div>
      </Card>

      <Card>
        <p className="mb-2 font-bold">Add someone (no phone, or on their behalf)</p>
        <form onSubmit={add} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input className={inputClass} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} />
          <LocationInput listed={listed} value={location} onChange={setLocation} className={inputClass} />
          <Button type="submit">Add</Button>
        </form>
        {o.teams.length > 0 && (
          <p className="mt-1 text-xs text-muted">Teams exist, so they&apos;ll join one of the smallest teams at their location.</p>
        )}
      </Card>

      <Card className="overflow-x-auto">
        <input className={`${inputClass} mb-3`} placeholder="Search name or location" value={query} onChange={(e) => setQuery(e.target.value)} />
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-muted">
            <tr>
              <th className="py-1 font-medium">Name</th>
              <th className="py-1 font-medium">Location</th>
              <th className="py-1 font-medium">Team</th>
              <th className="py-1" />
            </tr>
          </thead>
          <tbody>
            {people.map((p) => {
              const team = o.teams.find((t) => t.id === p.teamId);
              return (
                <tr key={p.id} className="border-t border-line">
                  <td className="py-1.5 pr-2">
                    <EditableText value={p.name} onSave={(v) => act({ action: "participant.update", id: p.id, name: v })} />
                    <span className="ml-1 text-xs text-muted">
                      {team?.leaderId === p.id && "👑"}
                      {!p.hasDevice && " (added by organizer)"}
                    </span>
                  </td>
                  <td className="py-1.5 pr-2">
                    {listed.length > 0 ? (
                      <LocationInput
                        listed={listed}
                        value={p.location}
                        onChange={(v) => act({ action: "participant.update", id: p.id, location: v })}
                        className="rounded-lg border border-line bg-bg px-2 py-1"
                      />
                    ) : (
                      <EditableText
                        value={p.location}
                        allowEmpty
                        onSave={(v) => act({ action: "participant.update", id: p.id, location: v })}
                      />
                    )}
                  </td>
                  <td className="py-1.5 pr-2">
                    <span className="flex items-center gap-1.5">
                      {team && <TeamDot color={team.color} />}
                      <select
                        className="rounded-lg border border-line bg-bg px-2 py-1"
                        value={p.teamId ?? ""}
                        onChange={(e) =>
                          act({ action: "participant.update", id: p.id, teamId: e.target.value ? Number(e.target.value) : null })
                        }
                      >
                        <option value="">— none —</option>
                        {o.teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                            {t.location && ` (${t.location})`}
                          </option>
                        ))}
                      </select>
                    </span>
                  </td>
                  <td className="py-1.5 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => act({ action: "participant.delete", id: p.id }, `Remove ${p.name}? Their phone will need to check in again.`)}
                    >
                      Remove
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {people.length === 0 && <p className="py-6 text-center text-muted">Nobody yet. Show the check-in QR on the big screen.</p>}
      </Card>
    </div>
  );
}

// The organizers' locations as a list to pick from (plus the current value if it isn't
// one of them), or free text when there's no list.
function LocationInput({
  listed,
  value,
  onChange,
  className,
}: {
  listed: string[];
  value: string;
  onChange: (value: string) => void;
  className: string;
}) {
  if (listed.length === 0) {
    return <input className={className} placeholder="Location" value={value} onChange={(e) => onChange(e.target.value)} maxLength={40} />;
  }
  const current = listed.find((l) => locationKey(l) === locationKey(value)) ?? value;
  return (
    <select className={className} value={current} onChange={(e) => onChange(e.target.value)} aria-label="Location">
      {!current && <option value="">Location…</option>}
      {[...listed, ...(current && !listed.includes(current) ? [current] : [])].map((l) => (
        <option key={l}>{l}</option>
      ))}
    </select>
  );
}

// Text that saves when you leave the field (or press Enter), and only if it changed.
// Escape cancels the edit.
export function EditableText({
  value,
  onSave,
  allowEmpty = false,
  className = "",
}: {
  value: string;
  onSave: (v: string) => void;
  allowEmpty?: boolean;
  className?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  const cancelled = useRef(false);
  return (
    <input
      className={`w-full min-w-0 rounded-lg border border-transparent bg-transparent px-1 py-0.5 hover:border-line focus:border-accent focus:outline-none ${className}`}
      value={focused ? draft : value}
      onFocus={() => {
        cancelled.current = false;
        setDraft(value);
        setFocused(true);
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false);
        const next = draft.trim();
        if (!cancelled.current && next !== value && (next || allowEmpty)) onSave(next);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") cancelled.current = true;
        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
      }}
    />
  );
}
