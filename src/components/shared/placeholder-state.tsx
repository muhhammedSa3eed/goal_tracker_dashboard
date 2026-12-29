import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

type PlaceholderStateProps = {
  icon: LucideIcon;
  badge: string;
  title: string;
  description: string;
};

/**
 * Honest "not built yet" state for routes whose feature phase has not
 * started. Never shows sample data.
 */
export function PlaceholderState({
  icon: Icon,
  badge,
  title,
  description,
}: PlaceholderStateProps) {
  return (
    <Empty className="flex-1 gap-6 rounded-2xl border border-dashed border-border bg-card/60 py-14 backdrop-blur-sm">
      <EmptyHeader className="max-w-md gap-3">
        <EmptyMedia
          variant="icon"
          className="size-11 rounded-xl bg-primary/10 text-primary"
        >
          <Icon />
        </EmptyMedia>
        <EmptyTitle className="text-base font-semibold">{title}</EmptyTitle>
        <EmptyDescription className="leading-6">{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Badge variant="outline" className="bg-background/70 text-muted-foreground">
          {badge}
        </Badge>
      </EmptyContent>
    </Empty>
  );
}
