import { getQmsClient } from './supabase-client'

export interface QmsTask {
  qmsId: string
  sourceType: 'issue' | 'schedule' | 'checklist' | 'cost'
  sourceSubType?: string
  sourceTableId: string
  projectId: string
  projectName: string
  projectCode: string
  title: string
  description: string
  dueDate: string | null
  status: 'pending' | 'in_progress' | 'completed' | 'overdue'
  priority: string
  completedAt: string | null
  readonly: boolean
}

/**
 * 담당자 ID 추출 (다양한 형태 지원)
 */
function extractAssigneeIds(managers: unknown): (string | number)[] {
  if (!managers) return []
  if (Array.isArray(managers)) {
    return managers
      .map((m) => {
        if (typeof m === 'string') return m
        if (typeof m === 'number') return m
        return m?.id || m?.user_id || null
      })
      .filter(Boolean)
  }
  if (typeof managers === 'object' && managers !== null) {
    const obj = managers as Record<string, unknown>
    return obj.id ? [obj.id as string | number] : []
  }
  return []
}

/**
 * 이슈/작업 조회 (pm_phase_tasks)
 */
export async function fetchQmsIssueTasks(userId: number): Promise<QmsTask[]> {
  const client = getQmsClient()

  const { data: issues, error } = await client
    .from('pm_phase_tasks')
    .select(
      `
      id, issue_no, name, description, due_date, status, priority,
      completed_date, action_assignees, project_id,
      projects!inner(id, name, code, status)
    `
    )

  if (error) {
    console.error('[QMS Fetcher] 이슈 조회 오류:', error)
    return []
  }

  const tasks: QmsTask[] = []

  for (const issue of issues || []) {
    const project = issue.projects as unknown as { id: string; name: string; code: string; status: string }
    if (!project) continue

    const assignees = (issue.action_assignees || []) as { id?: number; name?: string }[]
    const assigneeIds = assignees.map((a) => a?.id).filter(Boolean) as number[]
    if (!assigneeIds.includes(userId)) continue

    const isCompleted = issue.status === 'closed' || !!issue.completed_date
    const isOverdue = !isCompleted && issue.due_date && new Date(issue.due_date) < new Date(new Date().toDateString())

    let status: QmsTask['status'] = 'pending'
    if (isCompleted) status = 'completed'
    else if (issue.status === 'in_progress') status = 'in_progress'
    else if (isOverdue) status = 'overdue'

    tasks.push({
      qmsId: `issue-${issue.id}`,
      sourceType: 'issue',
      sourceTableId: issue.id,
      projectId: project.id,
      projectName: project.name,
      projectCode: project.code,
      title: issue.name || `이슈 #${issue.issue_no}`,
      description: issue.description || '',
      dueDate: issue.due_date,
      status,
      priority: issue.priority || 'medium',
      completedAt: issue.completed_date,
      readonly: false
    })
  }

  console.log(`[QMS Fetcher] 이슈 작업: ${tasks.length}건`)
  return tasks
}

/**
 * 마스터 스케줄 조회 (kickoff_meetings.schedule_items)
 */
export async function fetchQmsScheduleTasks(userId: number): Promise<QmsTask[]> {
  const client = getQmsClient()

  const { data: kickoffs, error } = await client
    .from('kickoff_meetings')
    .select(
      `
      id, project_id, schedule_items,
      projects!inner(id, name, code, status)
    `
    )
    .not('schedule_items', 'is', null)

  if (error) {
    console.error('[QMS Fetcher] 스케줄 조회 오류:', error)
    return []
  }

  const tasks: QmsTask[] = []

  for (const kickoff of kickoffs || []) {
    const project = kickoff.projects as unknown as { id: string; name: string; code: string; status: string }
    if (!project) continue

    const scheduleItems = (kickoff.schedule_items || []) as {
      id: string
      name?: string
      description?: string
      plannedEnd?: string
      actualEnd?: string
      internal_managers?: unknown
      external_managers?: unknown
    }[]

    for (const item of scheduleItems) {
      const internalIds = extractAssigneeIds(item.internal_managers)
      const externalIds = extractAssigneeIds(item.external_managers)
      const allIds = [...internalIds, ...externalIds]

      if (!allIds.includes(userId)) continue

      const isCompleted = !!item.actualEnd
      const isOverdue =
        !isCompleted && item.plannedEnd && new Date(item.plannedEnd) < new Date(new Date().toDateString())

      let status: QmsTask['status'] = 'pending'
      if (isCompleted) status = 'completed'
      else if (isOverdue) status = 'overdue'

      tasks.push({
        qmsId: `schedule-${kickoff.id}-${item.id}`,
        sourceType: 'schedule',
        sourceTableId: item.id,
        projectId: project.id,
        projectName: project.name,
        projectCode: project.code,
        title: item.name || '스케줄 항목',
        description: item.description || '',
        dueDate: item.plannedEnd || null,
        status,
        priority: 'medium',
        completedAt: item.actualEnd || null,
        readonly: true
      })
    }
  }

  console.log(`[QMS Fetcher] 스케줄 작업: ${tasks.length}건`)
  return tasks
}

/**
 * 체크리스트 조회 (requirement_checklists)
 */
export async function fetchQmsChecklistTasks(userId: number): Promise<QmsTask[]> {
  const client = getQmsClient()

  const { data: checklists, error } = await client
    .from('requirement_checklists')
    .select(
      `
      id, project_id, item_no, check_item, action_assignee,
      action_date, is_checked, source_type,
      projects!inner(id, name, code, status)
    `
    )
    .not('action_assignee', 'is', null)

  if (error) {
    console.error('[QMS Fetcher] 체크리스트 조회 오류:', error)
    return []
  }

  const tasks: QmsTask[] = []

  for (const item of checklists || []) {
    const project = item.projects as unknown as { id: string; name: string; code: string; status: string }
    if (!project) continue

    if (item.action_assignee !== userId) continue

    const isCompleted = !!item.action_date

    tasks.push({
      qmsId: `checklist-${item.id}`,
      sourceType: 'checklist',
      sourceTableId: item.id,
      projectId: project.id,
      projectName: project.name,
      projectCode: project.code,
      title: item.check_item || `체크리스트 #${item.item_no}`,
      description: `${item.source_type || '요구사항'} - ${item.check_item}`,
      dueDate: null,
      status: isCompleted ? 'completed' : 'pending',
      priority: 'medium',
      completedAt: item.action_date,
      readonly: false
    })
  }

  console.log(`[QMS Fetcher] 체크리스트 작업: ${tasks.length}건`)
  return tasks
}

/**
 * 원가 확인 작업 조회 (project_costs)
 */
export async function fetchQmsCostTasks(userId: number): Promise<QmsTask[]> {
  const client = getQmsClient()

  const { data: kickoffs, error } = await client
    .from('kickoff_meetings')
    .select(
      `
      id, project_id, team_user_ids, approval_status,
      projects!inner(
        id, name, code, status,
        project_costs(
          id, is_confirmed_sales_cost, is_confirmed_base_budget,
          is_confirmed_settlement
        )
      )
    `
    )

  if (error) {
    console.error('[QMS Fetcher] 원가 조회 오류:', error)
    return []
  }

  const tasks: QmsTask[] = []

  for (const kickoff of kickoffs || []) {
    const project = kickoff.projects as unknown as {
      id: string
      name: string
      code: string
      status: string
      project_costs: { id: string; is_confirmed_sales_cost: boolean; is_confirmed_base_budget: boolean; is_confirmed_settlement: boolean }[] | { id: string; is_confirmed_sales_cost: boolean; is_confirmed_base_budget: boolean; is_confirmed_settlement: boolean }
    }
    if (!project) continue

    const teamUserIds = (kickoff.team_user_ids || {}) as Record<string, number[]>
    const salesUserIds = Array.isArray(teamUserIds.sales) ? teamUserIds.sales : []
    const pmUserIds = Array.isArray(teamUserIds.pm) ? teamUserIds.pm : []

    const isSalesUser = salesUserIds.includes(userId)
    const isPmUser = pmUserIds.includes(userId)
    const hasKickoff = kickoff.approval_status === 'approved'

    const costs = Array.isArray(project.project_costs)
      ? project.project_costs[0]
      : project.project_costs

    const isConfirmedSalesCost = costs?.is_confirmed_sales_cost || false
    const isConfirmedBaseBudget = costs?.is_confirmed_base_budget || false
    const isConfirmedSettlement = costs?.is_confirmed_settlement || false
    const projectCompleted = project.status === '완료' || project.status === '취소'

    if (hasKickoff && !isConfirmedSalesCost && isSalesUser) {
      tasks.push({
        qmsId: `cost-sales-${project.id}`,
        sourceType: 'cost',
        sourceSubType: 'sales_cost',
        sourceTableId: costs?.id || project.id,
        projectId: project.id,
        projectName: project.name,
        projectCode: project.code,
        title: '영업원가 확정',
        description: '영업원가를 확정해 주세요',
        dueDate: null,
        status: 'pending',
        priority: 'high',
        completedAt: null,
        readonly: true
      })
    }

    if (isConfirmedSalesCost && !isConfirmedBaseBudget && isPmUser) {
      tasks.push({
        qmsId: `cost-budget-${project.id}`,
        sourceType: 'cost',
        sourceSubType: 'base_budget',
        sourceTableId: costs?.id || project.id,
        projectId: project.id,
        projectName: project.name,
        projectCode: project.code,
        title: '기본 예산 확정',
        description: '기본 예산을 확정해 주세요',
        dueDate: null,
        status: 'pending',
        priority: 'high',
        completedAt: null,
        readonly: true
      })
    }

    if (projectCompleted && !isConfirmedSettlement && isPmUser) {
      tasks.push({
        qmsId: `cost-settlement-${project.id}`,
        sourceType: 'cost',
        sourceSubType: 'settlement',
        sourceTableId: costs?.id || project.id,
        projectId: project.id,
        projectName: project.name,
        projectCode: project.code,
        title: '실행 결산 확정',
        description: '프로젝트 실행 결산을 확정해 주세요',
        dueDate: null,
        status: 'pending',
        priority: 'high',
        completedAt: null,
        readonly: true
      })
    }
  }

  console.log(`[QMS Fetcher] 원가 작업: ${tasks.length}건`)
  return tasks
}

/**
 * 모든 QMS 작업 조회
 */
export async function fetchAllQmsTasks(userId: number): Promise<QmsTask[]> {
  const [issues, schedules, checklists, costs] = await Promise.all([
    fetchQmsIssueTasks(userId),
    fetchQmsScheduleTasks(userId),
    fetchQmsChecklistTasks(userId),
    fetchQmsCostTasks(userId)
  ])

  const all = [...issues, ...schedules, ...checklists, ...costs]

  // 정렬: 미완료 > 완료, 기한 가까운 순
  all.sort((a, b) => {
    if (a.status === 'completed' && b.status !== 'completed') return 1
    if (a.status !== 'completed' && b.status === 'completed') return -1
    if (!a.dueDate && !b.dueDate) return 0
    if (!a.dueDate) return 1
    if (!b.dueDate) return -1
    return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
  })

  console.log(`[QMS Fetcher] 전체 작업: ${all.length}건`)
  return all
}

/**
 * 프로젝트 목록 조회 (새 이슈 생성 시 선택용)
 */
export async function fetchQmsProjects(): Promise<
  { id: string; name: string; code: string }[]
> {
  const client = getQmsClient()

  const { data, error } = await client
    .from('projects')
    .select('id, name, code')
    .in('status', ['진행중', '시작전'])
    .order('name')

  if (error) {
    console.error('[QMS Fetcher] 프로젝트 목록 조회 오류:', error)
    return []
  }

  return (data || []) as { id: string; name: string; code: string }[]
}
