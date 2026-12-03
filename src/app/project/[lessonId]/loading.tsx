export default function LoadingProjectLesson() {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-foreground">
      <div className="bp-top-rail w-full shrink-0">
        <span className="text-xs font-medium text-muted-foreground" role="status">
          正在打开课时工作区…
        </span>
      </div>
    </div>
  );
}
