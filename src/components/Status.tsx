export function Loading() {
  return (
    <p class="loading" aria-live="polite">
      <span lang="ja">読み込み中…</span> <span class="en">Loading…</span>
    </p>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div class="error-box" role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" class="btn" onClick={onRetry}>
          もう一度 / Try again
        </button>
      )}
    </div>
  );
}
