export function ImportanceBadge({ importance }: { importance: number }) {
  const colors =
    importance >= 3
      ? 'bg-red-500/20 text-red-400'
      : importance >= 2
        ? 'bg-orange-500/20 text-orange-400'
        : importance >= 1
          ? 'bg-blue-500/20 text-blue-400'
          : 'text-gray-500'

  return (
    <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold ${colors}`}>
      {importance}
    </span>
  )
}
