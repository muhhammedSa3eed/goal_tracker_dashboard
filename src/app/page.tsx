export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-24 text-center">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Content Hub
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Project foundation is ready
        </h1>
        <p className="mx-auto max-w-md text-base text-pretty text-muted-foreground">
          The dashboard interface will be built in the next phase. No data is
          connected yet.
        </p>
      </div>
    </main>
  );
}
