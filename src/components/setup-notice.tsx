/** Shown when Supabase environment variables are missing. */
export function SetupNotice() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl place-items-center p-6">
      <div className="grid gap-3 rounded-xl border p-6">
        <h1 className="text-xl font-semibold">Almost there — connect Supabase</h1>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Create a free project at supabase.com.</li>
          <li>
            Copy <code>.env.example</code> to <code>.env.local</code> and fill in the URL and keys from Project Settings → API Keys.
          </li>
          <li>
            Run <code>npm run db:push</code> to create the tables, then restart <code>npm run dev</code>.
          </li>
        </ol>
        <p className="text-sm text-muted-foreground">See README.md for the full guide.</p>
      </div>
    </main>
  );
}
