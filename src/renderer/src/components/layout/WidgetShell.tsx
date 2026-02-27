import { useSettingsStore } from '../../stores/settings-store'

export function WidgetShell({ children }: { children: React.ReactNode }) {
  const opacity = useSettingsStore((s) => s.opacity)

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden rounded-lg"
      style={{
        backgroundColor: `rgba(255, 255, 255, ${opacity / 100})`
      }}
    >
      {children}
    </div>
  )
}
