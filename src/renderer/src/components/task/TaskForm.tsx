import { useState, useEffect } from 'react'
import { X } from 'lucide-react'
import { useTaskStore } from '../../stores/task-store'
import { useQmsStore } from '../../stores/qms-store'
import type { QmsProject } from '../../types'

export function TaskForm() {
  const { editingTask, addTask, updateTask, setShowForm, loadTasks } = useTaskStore()
  const { connected: qmsConnected, projects, fetchProjects, createIssue } = useQmsStore()

  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [assignee, setAssignee] = useState('본인')
  const [targetDate, setTargetDate] = useState('')
  const [importance, setImportance] = useState(0)

  // QMS 이슈 생성 모드
  const [qmsMode, setQmsMode] = useState(false)
  const [selectedProject, setSelectedProject] = useState<string>('')
  const [priority, setPriority] = useState('medium')

  useEffect(() => {
    if (editingTask) {
      setTitle(editingTask.title)
      setContent(editingTask.content)
      setAssignee(editingTask.assignee)
      setTargetDate(editingTask.targetDate.slice(0, 10))
      setImportance(editingTask.importance)
      setQmsMode(false)
    } else {
      setTitle('')
      setContent('')
      setAssignee('본인')
      setTargetDate(new Date().toISOString().slice(0, 10))
      setImportance(0)
    }
  }, [editingTask])

  useEffect(() => {
    if (qmsMode && qmsConnected && projects.length === 0) {
      fetchProjects()
    }
  }, [qmsMode, qmsConnected])

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!title.trim()) return

    if (qmsMode && selectedProject) {
      // QMS 이슈 생성
      const issueId = await createIssue(selectedProject, {
        title: title.trim(),
        description: content,
        dueDate: targetDate || undefined,
        priority
      })
      if (issueId) {
        setShowForm(false)
        // 동기화 후 목록 새로고침
        setTimeout(() => loadTasks(), 2000)
      }
    } else if (editingTask) {
      await updateTask(editingTask.id, { title: title.trim(), content, assignee, targetDate, importance })
    } else {
      await addTask({ title: title.trim(), content, assignee, targetDate, importance })
    }
  }

  return (
    <div className="border-t border-gray-200 bg-gray-50 px-3 py-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-gray-700">
            {editingTask ? '할일 수정' : qmsMode ? 'QMS 이슈 생성' : '새 할일'}
          </span>
          {!editingTask && qmsConnected && (
            <button
              type="button"
              onClick={() => setQmsMode(!qmsMode)}
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                qmsMode
                  ? 'bg-emerald-100 text-emerald-600'
                  : 'bg-gray-100 text-gray-500 hover:bg-emerald-50 hover:text-emerald-600'
              }`}
            >
              QMS
            </button>
          )}
        </div>
        <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600">
          <X size={14} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2">
        {qmsMode && (
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="w-full rounded bg-white px-2 py-1.5 text-sm text-gray-800 outline-none ring-1 ring-emerald-300 focus:ring-emerald-500"
          >
            <option value="">프로젝트 선택 *</option>
            {projects.map((p: QmsProject) => (
              <option key={p.id} value={p.id}>
                [{p.code}] {p.name}
              </option>
            ))}
          </select>
        )}

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={qmsMode ? '이슈 제목 *' : '할일 제목 *'}
          autoFocus
          className={`w-full rounded bg-white px-2 py-1.5 text-sm text-gray-800 placeholder-gray-400 outline-none ring-1 ${
            qmsMode ? 'ring-emerald-300 focus:ring-emerald-500' : 'ring-gray-300 focus:ring-blue-500'
          }`}
        />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="내용 (선택)"
          rows={2}
          className={`w-full resize-none rounded bg-white px-2 py-1.5 text-sm text-gray-800 placeholder-gray-400 outline-none ring-1 ${
            qmsMode ? 'ring-emerald-300 focus:ring-emerald-500' : 'ring-gray-300 focus:ring-blue-500'
          }`}
        />
        <div className="flex gap-2">
          {!qmsMode && (
            <input
              type="text"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              placeholder="담당자"
              className="w-20 rounded bg-white px-2 py-1.5 text-sm text-gray-800 placeholder-gray-400 outline-none ring-1 ring-gray-300 focus:ring-blue-500"
            />
          )}
          {qmsMode && (
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-20 rounded bg-white px-2 py-1.5 text-sm text-gray-800 outline-none ring-1 ring-emerald-300 focus:ring-emerald-500"
            >
              <option value="low">낮음</option>
              <option value="medium">보통</option>
              <option value="high">높음</option>
              <option value="critical">긴급</option>
            </select>
          )}
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className={`flex-1 rounded bg-white px-2 py-1.5 text-sm text-gray-800 outline-none ring-1 ${
              qmsMode ? 'ring-emerald-300 focus:ring-emerald-500' : 'ring-gray-300 focus:ring-blue-500'
            }`}
          />
          {!qmsMode && (
            <input
              type="number"
              value={importance}
              onChange={(e) => setImportance(Number(e.target.value))}
              min={0}
              max={5}
              title="중요도 (0~5)"
              className="w-16 rounded bg-white px-2 py-1.5 text-sm text-gray-800 outline-none ring-1 ring-gray-300 focus:ring-blue-500"
            />
          )}
        </div>
        <button
          type="submit"
          disabled={!title.trim() || (qmsMode && !selectedProject)}
          className={`w-full rounded py-1.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40 ${
            qmsMode ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-blue-600 hover:bg-blue-500'
          }`}
        >
          {editingTask ? '수정' : qmsMode ? 'QMS 이슈 생성' : '추가'}
        </button>
      </form>
    </div>
  )
}
