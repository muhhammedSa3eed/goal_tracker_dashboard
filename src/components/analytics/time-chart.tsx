"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dayTicks } from "@/lib/analytics";
import type { DateFormat } from "@/lib/dates";
import { createDateFormatters, createFormatters } from "@/lib/format";
import type { Locale } from "@/i18n/config";

const DAY_MS = 86_400_000;
const TICK = { fill: "var(--muted-foreground)", fontSize: 11 };

export type ChartSeries = {
  key: string;
  label: string;
  /** CSS color; fixed per platform, whatever the filter. */
  color: string;
  points: { day: number; value: number; recorded: boolean }[];
};

type Row = { day: number } & Record<string, number | boolean>;

/** One row per day, so uneven gaps between entries keep their real width. */
function toRows(series: ChartSeries[]): Row[] {
  const rows = new Map<number, Row>();
  for (const { key, points } of series) {
    for (const point of points) {
      const row = rows.get(point.day) ?? { day: point.day };
      row[key] = point.value;
      row[`${key}:recorded`] = point.recorded;
      rows.set(point.day, row);
    }
  }
  return [...rows.values()].sort((a, b) => a.day - b.day);
}

/** Line chart on a true time axis. Dots mark the days that have an entry. */
export function TimeChart({
  label,
  series,
  start,
  end,
  locale,
  carriedLabel,
  dateFormat,
  isPercent = false,
  className = "h-64",
}: {
  label: string;
  series: ChartSeries[];
  start: number;
  end: number;
  locale: Locale;
  /** Shown for a value carried from an earlier entry. */
  carriedLabel: string;
  dateFormat: DateFormat;
  /** Fixed 0–100% axis with steps, for values that hold until changed. */
  isPercent?: boolean;
  className?: string;
}) {
  const { number, percent, compact, shortDate } = createFormatters(locale);
  const { calendarDate } = createDateFormatters(locale, {
    timezone: "UTC",
    dateFormat,
  });
  const rows = toRows(series);
  const isRtl = locale === "ar";
  const format = isPercent ? percent : number;
  const largest = Math.max(
    0,
    ...series.flatMap(({ points }) => points.map((point) => point.value))
  );
  const domain = start === end ? [start - DAY_MS, end + DAY_MS] : [start, end];

  return (
    // The plot is laid out left-to-right and mirrored through the axes, because
    // `dir="rtl"` flips SVG text anchors.
    <div role="group" aria-label={label} dir="ltr" className={`w-full ${className}`}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 320, height: 200 }}
      >
        <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 12 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="day"
            type="number"
            scale="time"
            domain={domain}
            ticks={dayTicks(start, end, className === "h-64" ? 5 : 3)}
            interval="preserveStartEnd"
            minTickGap={16}
            tickFormatter={shortDate}
            reversed={isRtl}
            tick={TICK}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            tickMargin={8}
          />
          <YAxis
            orientation={isRtl ? "right" : "left"}
            domain={isPercent ? [0, 100] : ["auto", "auto"]}
            ticks={isPercent ? [0, 25, 50, 75, 100] : undefined}
            tickFormatter={
              isPercent ? percent : largest >= 10_000 ? compact : number
            }
            allowDecimals={false}
            width={56}
            tick={TICK}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as Row | undefined;
              if (!active || !row) return null;
              return (
                <div
                  dir={isRtl ? "rtl" : "ltr"}
                  className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
                >
                  <p className="mb-1 text-muted-foreground">
                    {calendarDate(new Date(row.day))}
                  </p>
                  {series
                    .filter(({ key }) => typeof row[key] === "number")
                    .map(({ key, label: name, color }) => (
                      <p key={key} className="flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="h-0.5 w-3 rounded-full"
                          style={{ background: color }}
                        />
                        <strong className="font-semibold tabular-nums">
                          {format(row[key] as number)}
                        </strong>
                        <span className="max-w-40 truncate text-muted-foreground">
                          {name}
                          {row[`${key}:recorded`] ? null : ` · ${carriedLabel}`}
                        </span>
                      </p>
                    ))}
                </div>
              );
            }}
          />
          {series.map(({ key, label: name, color }) => (
            <Line
              key={key}
              dataKey={key}
              name={name}
              type={isPercent ? "stepAfter" : "linear"}
              stroke={color}
              strokeWidth={2}
              connectNulls
              isAnimationActive={false}
              activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }}
              dot={({ cx, cy, payload }) =>
                typeof cy === "number" && payload[`${key}:recorded`] ? (
                  <circle
                    key={`${key}-${payload.day}`}
                    data-recorded={key}
                    cx={cx}
                    cy={cy}
                    r={4}
                    fill={color}
                    stroke="var(--card)"
                    strokeWidth={2}
                  />
                ) : (
                  <g key={`${key}-${payload.day}`} />
                )
              }
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
