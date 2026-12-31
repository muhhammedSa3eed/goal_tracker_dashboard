"use client";

import * as React from "react";
import { ChartTable } from "@/components/analytics/chart-table";
import { TimeChart } from "@/components/analytics/time-chart";
import type { DateFormat } from "@/lib/dates";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";

export type GoalHistoryItem = {
  id: string;
  title: string;
  points: { day: number; value: number; recorded: boolean }[];
  start: number;
  rows: string[][];
};

/** Progress over time of one goal, chosen from the filtered goals. */
export function GoalHistoryChart({
  goals,
  end,
  locale,
  dateFormat,
  a,
}: {
  goals: GoalHistoryItem[];
  end: number;
  locale: Locale;
  dateFormat: DateFormat;
  a: Dictionary["analytics"];
}) {
  const selectId = React.useId();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  // Falls back when a filter removes the chosen goal.
  const goal = goals.find(({ id }) => id === selectedId) ?? goals[0];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex max-w-sm flex-col gap-1.5">
        <label htmlFor={selectId} className="text-xs font-medium">
          {a.goal}
        </label>
        <select
          id={selectId}
          value={goal.id}
          onChange={(event) => setSelectedId(event.target.value)}
          className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
        >
          {goals.map(({ id, title }) => (
            <option
              key={id}
              value={id}
              className="bg-popover text-popover-foreground"
            >
              {title}
            </option>
          ))}
        </select>
      </div>
      <TimeChart
        label={`${a.goalsTitle}: ${goal.title}`}
        series={[
          {
            key: "progress",
            label: goal.title,
            color: "var(--chart-1)",
            points: goal.points,
          },
        ]}
        start={goal.start}
        end={end}
        locale={locale}
        carriedLabel={a.carried}
        dateFormat={dateFormat}
        isPercent
      />
      <ChartTable
        summary={a.showTable}
        headers={[a.date, a.progress, a.value, a.target]}
        rows={goal.rows}
      />
    </div>
  );
}
