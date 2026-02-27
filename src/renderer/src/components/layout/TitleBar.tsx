import { Minus, X, Pin, PinOff } from 'lucide-react'
import { useSettingsStore } from '../../stores/settings-store'
import { OpacitySlider } from './OpacitySlider'

export function TitleBar() {
  const { alwaysOnTop, setAlwaysOnTop } = useSettingsStore()

  return (
    <div
      className="flex items-center justify-between bg-blue-600 px-3 py-2"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <span className="text-base font-normal text-white">업무스케줄러</span>

      <div
        className="flex items-center gap-1"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <OpacitySlider />

        <button
          onClick={() => setAlwaysOnTop(!alwaysOnTop)}
          className="rounded p-1 text-white/70 hover:bg-white/20 hover:text-white"
          title={alwaysOnTop ? '항상 위 해제' : '항상 위'}
        >
          {alwaysOnTop ? <Pin size={14} /> : <PinOff size={14} />}
        </button>

        <button
          onClick={() => window.api.windowMinimize()}
          className="rounded p-1 text-white/70 hover:bg-white/20 hover:text-white"
          title="최소화"
        >
          <Minus size={14} />
        </button>

        <button
          onClick={() => window.api.windowClose()}
          className="rounded p-1 text-white/70 hover:bg-red-500 hover:text-white"
          title="닫기"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
