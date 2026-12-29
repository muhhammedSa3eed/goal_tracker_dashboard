type PageHeaderProps = {
  title: string;
  description?: string;
};

export function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className="flex max-w-3xl flex-col gap-2">
      <h1 className="text-2xl font-semibold leading-snug text-balance sm:text-3xl">
        {title}
      </h1>
      {description ? (
        <p className="text-sm leading-7 text-pretty text-muted-foreground sm:text-base">
          {description}
        </p>
      ) : null}
    </header>
  );
}
