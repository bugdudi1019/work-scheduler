import { getQmsClient } from './supabase-client'
import { getQmsUser } from './qms-auth'

/**
 * QMS 작업 상태 업데이트
 * - issue (pm_phase_tasks): status + completed_date 업데이트
 * - checklist (requirement_checklists): is_checked + action_date 업데이트
 * - schedule, cost: 읽기 전용 (QMS 웹에서만 변경)
 */
export async function updateQmsTaskStatus(
  qmsId: string,
  newStatus: 'pending' | 'in_progress' | 'completed'
): Promise<boolean> {
  const [sourceType, ...rest] = qmsId.split('-')
  const sourceTableId = rest.join('-')

  if (sourceType === 'issue') {
    return updateIssueStatus(sourceTableId, newStatus)
  }

  if (sourceType === 'checklist') {
    return updateChecklistStatus(sourceTableId, newStatus)
  }

  console.log(`[QMS Writer] ${sourceType} 타입은 읽기 전용입니다.`)
  return false
}

async function updateIssueStatus(
  taskId: string,
  newStatus: 'pending' | 'in_progress' | 'completed'
): Promise<boolean> {
  const client = getQmsClient()

  const statusMap: Record<string, string> = {
    pending: 'pending',
    in_progress: 'in_progress',
    completed: 'closed'
  }

  const updateData: Record<string, unknown> = {
    status: statusMap[newStatus] || newStatus
  }

  if (newStatus === 'completed') {
    updateData.completed_date = new Date().toISOString().slice(0, 10)
  } else {
    updateData.completed_date = null
  }

  const { error } = await client
    .from('pm_phase_tasks')
    .update(updateData)
    .eq('id', taskId)

  if (error) {
    console.error('[QMS Writer] 이슈 상태 업데이트 오류:', error)
    return false
  }

  console.log(`[QMS Writer] 이슈 ${taskId} 상태 → ${newStatus}`)
  return true
}

async function updateChecklistStatus(
  checklistId: string,
  newStatus: 'pending' | 'in_progress' | 'completed'
): Promise<boolean> {
  const client = getQmsClient()

  const isCompleted = newStatus === 'completed'
  const updateData: Record<string, unknown> = {
    is_checked: isCompleted
  }

  if (isCompleted) {
    updateData.action_date = new Date().toISOString()
  } else {
    updateData.action_date = null
  }

  const { error } = await client
    .from('requirement_checklists')
    .update(updateData)
    .eq('id', checklistId)

  if (error) {
    console.error('[QMS Writer] 체크리스트 상태 업데이트 오류:', error)
    return false
  }

  console.log(`[QMS Writer] 체크리스트 ${checklistId} 상태 → ${newStatus}`)
  return true
}

/**
 * QMS에 새 이슈 생성 (pm_phase_tasks)
 */
export async function createQmsIssue(
  projectId: string,
  data: {
    title: string
    description?: string
    dueDate?: string
    priority?: string
  }
): Promise<string | null> {
  const client = getQmsClient()
  const user = getQmsUser()
  if (!user) {
    console.error('[QMS Writer] 사용자 정보 없음')
    return null
  }

  // 다음 issue_no 조회
  const { data: maxIssue } = await client
    .from('pm_phase_tasks')
    .select('issue_no')
    .eq('project_id', projectId)
    .order('issue_no', { ascending: false })
    .limit(1)

  const nextIssueNo = maxIssue && maxIssue.length > 0 ? (maxIssue[0].issue_no || 0) + 1 : 1

  const registrant = {
    id: user.id,
    name: user.name,
    department: user.department,
    position: user.position
  }

  const insertData = {
    project_id: projectId,
    issue_no: nextIssueNo,
    name: data.title,
    description: data.description || '',
    due_date: data.dueDate || null,
    priority: data.priority || 'medium',
    status: 'pending',
    registrant,
    action_assignees: [registrant]
  }

  const { data: result, error } = await client
    .from('pm_phase_tasks')
    .insert(insertData)
    .select('id')
    .single()

  if (error) {
    console.error('[QMS Writer] 이슈 생성 오류:', error)
    return null
  }

  console.log(`[QMS Writer] 이슈 생성 완료: ${result.id}`)
  return result.id
}
