import { useState } from 'react'
import { Eye } from 'lucide-react'
import { useSettingsStore } from '../../stores/settings-store'

export function OpacitySlider() {
  const { opacity, setOpacity } = useSettingsStore()
  const [showSlider, setShowSlider] = useState(false)

  return (
    <div className="relative">
      <button
        onClick={() => setShowSlider(!showSlider)}
        className="rounded p-1 text-white/70 hover:bg-white/20 hover:text-white"
        title={`투명도: ${opacity}%`}
      >
        <Eye size={14} />
      </button>

      {showSlider && (
        <div className="absolute right-0 top-8 z-50 rounded-lg bg-white p-3 shadow-lg ring-1 ring-gray-200">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-600">{opacity}%</span>
            <input
              type="range"
              min={40}
              max={95}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="h-1 w-24 cursor-pointer accent-blue-600"
            />
          </div>
        </div>
      )}
    </div>
  )
}
