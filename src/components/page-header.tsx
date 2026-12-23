export function PageHeader({
  title,
  description,
  actions,
  media,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** Picture beside the title, e.g. the student's photo. */
  media?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-center gap-4 sm:flex-1 sm:basis-72">
        {media}
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          {description ? <div className="mt-1 text-base text-muted-foreground">{description}</div> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
