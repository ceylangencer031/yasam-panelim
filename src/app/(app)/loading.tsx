export default function AppLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-lg bg-[var(--bg-subtle)]" />
        <div className="h-4 w-72 rounded-md bg-[var(--bg-subtle)]" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-24 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
        <div className="h-24 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
        <div className="h-24 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
      </div>

      <div className="h-56 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
    </div>
  );
}
