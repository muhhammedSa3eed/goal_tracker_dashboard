import { CheckCircle2Icon, CircleIcon, TrophyIcon } from "lucide-react";
import type { SerializedGoal } from "@/components/goals/goals-manager";
import type { Dictionary } from "@/i18n/dictionaries/en";

/** Progress bar, day counts, milestones, and achievement of one goal card. */
export function GoalProgress({
  goal,
  g,
}: {
  goal: SerializedGoal;
  g: Dictionary["goals"];
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{g.progress}</span>
          <span className="font-mono font-medium text-foreground">
            {goal.progressLabel}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={`${g.progress}: ${goal.title}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={goal.progress}
          aria-valuetext={goal.progressLabel}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none"
            style={{ width: `${goal.progress}%` }}
          />
        </div>
        {goal.timelineLabels.length > 0 ? (
          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {goal.timelineLabels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        ) : null}
      </div>

      {goal.milestones.length > 0 ? (
        <ul aria-label={g.milestones} className="flex flex-col gap-1.5 text-xs">
          {goal.milestones.map((milestone) => (
            <li key={milestone.id} className="flex items-start gap-1.5">
              {milestone.isReached ? (
                <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-primary" />
              ) : (
                <CircleIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              )}
              <span className="sr-only">
                {milestone.isReached ? g.milestoneReached : g.milestonePending}
              </span>
              <span className="min-w-0 flex-1 break-words text-foreground">
                {milestone.title}
                {milestone.reachedAtLabel ? (
                  <span className="text-muted-foreground">
                    {" "}
                    · {milestone.reachedAtLabel}
                  </span>
                ) : null}
              </span>
              <span className="font-mono text-muted-foreground">
                {milestone.targetDisplay}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {goal.achievementLabel ? (
        <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
          <TrophyIcon className="size-3.5 shrink-0 text-signal" />
          {goal.achievementLabel}
        </p>
      ) : null}
    </div>
  );
}
