import Link from "next/link";
import { Button } from "@/components/ui/button";

/** A row of filters kept in the URL. */
export function FilterLinks({
  label,
  options,
}: {
  label: string;
  options: { label: string; href: string; isActive: boolean }[];
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <Button
          key={option.href}
          size="sm"
          variant={option.isActive ? "secondary" : "ghost"}
          nativeButton={false}
          render={
            <Link
              href={option.href}
              aria-current={option.isActive ? "true" : undefined}
              scroll={false}
            />
          }
        >
          {option.label}
        </Button>
      ))}
    </nav>
  );
}
