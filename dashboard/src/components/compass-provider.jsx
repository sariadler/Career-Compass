import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { mergeApprovedBody, normalizeDashboard } from '@/lib/normalize'

const CompassContext = createContext(null)

const PROFILE_ERRORS = {
  invalid_file: 'הקובץ לא נקרא. צריך PDF או DOCX.',
  unsupported_file: 'הקובץ אינו PDF או DOCX.',
  file_too_large: 'הקובץ גדול מ-4MB.',
  unreadable_file: 'לא הצלחנו לקרוא את הקובץ. הפרופיל השמור לא הוחלף.',
  empty_file: 'לא נמצא טקסט בקובץ. הפרופיל השמור לא הוחלף.',
  cv_required: 'כדי לבנות פרופיל חדש צריך קורות חיים, או קישור שנקרא בהצלחה.',
  analysis_failed: 'ניתוח הקובץ נכשל. הפרופיל השמור לא הוחלף.',
  profile_not_configured: 'חיבור הפרופיל עדיין לא מוגדר בשרת המקומי.',
  profile_unreachable: 'לא הגענו לניתוח. הפרופיל השמור לא הוחלף.',
}

const LOAD_ERRORS = {
  dashboard_not_configured: 'missing',
  dashboard_unreachable: 'unreachable',
  dashboard_unreadable: 'unreadable',
  dashboard_redirected: 'redirected',
}

function conflictCopy(item) {
  if (item?.field === 'software_developer_employment') {
    return 'המקורות לא מסכימים אם יש ניסיון תעסוקתי בפיתוח. הבחירה למטה היא זו שנשמרת.'
  }
  if (item?.field === 'education.field') {
    return 'המקורות לא מסכימים על תחום הלימוד. אפשר לתקן אותו בשדה למטה.'
  }
  return 'יש סתירה בין המקורות. אפשר להכריע בשדות למטה.'
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '')
    reader.onerror = () => reject(new Error('הקובץ לא נקרא. צריך PDF או DOCX.'))
    reader.readAsDataURL(file)
  })
}

function hoursValue(value) {
  if (value == null || value === '') return null
  const hours = Number(value)
  return Number.isInteger(hours) ? hours : null
}

function toDraft(rawBody, sources, weeklyHours) {
  const normalized = normalizeDashboard({
    profile: { body: rawBody, sources: sources || [], version_number: 0, approved_at: null },
  }).profile
  const conflicts = rawBody?.conflicts || []
  const employmentConflict = conflicts.some((item) => item.field === 'software_developer_employment')
  return {
    body: {
      ...normalized.body,
      software_developer_employment: employmentConflict ? null : normalized.body.software_developer_employment,
      education: {
        ...normalized.body.education,
        field: conflicts.some((item) => item.field === 'education.field') ? '' : normalized.body.education.field,
      },
    },
    sources: sources || [],
    weekly_hours: hoursValue(weeklyHours),
    evidence_count: Array.isArray(rawBody?.skill_evidence) ? rawBody.skill_evidence.length : (rawBody?.projects || []).length,
    conflicts_he: conflicts.map(conflictCopy),
    rawBody,
  }
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = await response.json().catch(() => ({}))
  return { response, payload }
}

export function CompassProvider({ children }) {
  const [status, setStatus] = useState('loading')
  const [errorKind, setErrorKind] = useState('unreachable')
  const [data, setData] = useState(() => normalizeDashboard({}))
  const [profileMode, setProfileMode] = useState('onboarding')
  const [draft, setDraft] = useState(null)
  const [draftOrigin, setDraftOrigin] = useState('analysis')

  const applyPayload = useCallback((payload) => {
    const next = normalizeDashboard(payload)
    setData(next)
    setProfileMode(next.profile ? 'summary' : 'onboarding')
    setDraft(null)
    setStatus('ready')
  }, [])

  const reload = useCallback(async () => {
    const response = await fetch('/api/dashboard')
    const payload = await response.json().catch(() => ({}))
    if (!response.ok || !Array.isArray(payload.jobs)) {
      const error = new Error('dashboard_failed')
      error.kind = LOAD_ERRORS[payload.error] || 'unreadable'
      throw error
    }
    applyPayload(payload)
    return payload
  }, [applyPayload])

  useEffect(() => {
    let live = true
    reload().catch((error) => {
      if (!live) return
      setErrorKind(error.kind || 'unreachable')
      setStatus('error')
    })
    return () => {
      live = false
    }
  }, [reload])

  const analyzeProfile = useCallback(async ({ file, links, hours, preferences, onProgress }) => {
    if (file) onProgress('קוראים את הקובץ')
    let contentBase64 = ''
    if (file) contentBase64 = await readFile(file)
    onProgress(file ? 'מחלצים פרופיל מהקובץ' : 'קוראים את הקישורים')
    const { response, payload } = await postJson('/api/profile', {
      action: 'analyze',
      file: contentBase64 ? { filename: file.name, content_base64: contentBase64 } : null,
      github_url: links?.github?.trim() || '',
      linkedin_url: links?.linkedin?.trim() || '',
      portfolio_url: links?.portfolio?.trim() || '',
    })
    if (!response.ok) {
      const error = new Error(PROFILE_ERRORS[payload.error] || 'הניתוח נעצר. הפרופיל השמור לא הוחלף.')
      throw error
    }
    const next = toDraft(payload.draft, payload.sources || [], hours)
    if (preferences) next.body.preferences = preferences
    setDraft(next)
    setDraftOrigin('analysis')
    setProfileMode('review')
  }, [])

  const startEditing = useCallback(() => {
    if (!data.profile?.rawBody) return
    setDraft(toDraft(data.profile.rawBody, data.profile.sources, data.learning_preferences.weekly_hours))
    setDraftOrigin('edit')
    setProfileMode('review')
  }, [data])

  const approveDraft = useCallback(async (nextDraft) => {
    const { response, payload } = await postJson('/api/profile', {
      action: 'approve',
      body: mergeApprovedBody(nextDraft.body, nextDraft.rawBody),
      sources: nextDraft.sources?.length ? nextDraft.sources : [{ kind: 'manual', analysis_status: 'analyzed', note: 'עריכה ידנית' }],
    })
    if (!response.ok) throw new Error('save_failed')
    const hours = nextDraft.weekly_hours
    const current = data.learning_preferences.weekly_hours ?? null
    if (hours !== current) {
      await postJson('/api/learning', { action: 'set_hours', weekly_hours: hours })
    }
    try {
      await reload()
    } catch {
      setDraft(null)
      setProfileMode('summary')
    }
    return payload.rescore?.error ? 'partial' : 'ok'
  }, [data.learning_preferences.weekly_hours, reload])

  const discardDraft = useCallback(() => {
    setDraft(null)
    setProfileMode(data.profile ? 'summary' : 'onboarding')
  }, [data.profile])

  const completePractice = useCallback(async () => {
    const plan = data.weekly_plan
    if (!plan?.plan_sha256) throw new Error('missing_plan')
    const completed = !plan.practice_completed
    const { response, payload } = await postJson('/api/learning', {
      action: 'set_progress',
      plan_sha256: plan.plan_sha256,
      completed,
    })
    if (!response.ok || payload.saved !== true) throw new Error('save_failed')
    setData((current) => ({
      ...current,
      weekly_plan: current.weekly_plan ? {
        ...current.weekly_plan,
        practice_completed: Boolean(payload.completed),
        practice_completed_at: payload.completed_at || null,
      } : current.weekly_plan,
    }))
  }, [data.weekly_plan])

  const setSkillLearning = useCallback(async (fields) => {
    const plan = data.weekly_plan
    if (!plan?.plan_sha256) throw new Error('missing_plan')
    const { response, payload } = await postJson('/api/learning', {
      action: 'set_skill',
      plan_sha256: plan.plan_sha256,
      ...fields,
    })
    if (!response.ok || payload.saved !== true) throw new Error(payload.error || 'save_failed')
    const entry = payload.entry || { ...fields, started_at: payload.started_at, completed_at: payload.completed_at }
    setData((current) => {
      const history = current.learning_history || { skills: [], practices: [] }
      const key = String(entry.skill || '').trim().toLowerCase()
      return {
        ...current,
        learning_history: {
          ...history,
          skills: [entry, ...(history.skills || []).filter((item) => String(item.skill || '').trim().toLowerCase() !== key)],
        },
      }
    })
    return payload
  }, [data.weekly_plan])

  const draftCvLine = useCallback(async (fields) => {
    const { response, payload } = await postJson('/api/learning', {
      action: 'cv_draft',
      ...fields,
    })
    if (!response.ok || payload.ok !== true) throw new Error(payload.error || 'draft_failed')
    return payload
  }, [])

  const approveLearningProfile = useCallback(async (nextBody, skill) => {
    const { response, payload } = await postJson('/api/profile', {
      action: 'approve',
      body: nextBody,
      sources: data.profile?.sources || [],
    })
    if (!response.ok) throw new Error('save_failed')
    await postJson('/api/learning', { action: 'mark_profile', skill }).catch(() => null)
    try {
      await reload()
    } catch {
      setProfileMode('summary')
    }
    if (payload.rescore?.error) throw new Error('partial')
    return payload
  }, [data.profile?.sources, reload])

  const saveReportEmail = useCallback(async (email) => {
    const { response, payload } = await postJson('/api/report', {
      action: 'set_report_email',
      destination_email: email.trim(),
    })
    if (!response.ok) {
      const error = new Error(payload.error === 'invalid_email' ? 'invalid_email' : 'save_failed')
      throw error
    }
    setData((current) => ({
      ...current,
      learning_preferences: {
        ...current.learning_preferences,
        report_email: payload.destination_set ? email.trim() : '',
      },
    }))
    return payload
  }, [])

  const saveBudget = useCallback(async (hours) => {
    const { response, payload } = await postJson('/api/learning', { action: 'set_hours', weekly_hours: hours })
    if (!response.ok || payload.saved !== true) throw new Error('save_failed')
    const saved = payload.weekly_hours ?? null
    setData((current) => ({
      ...current,
      learning_preferences: { ...current.learning_preferences, weekly_hours: saved },
      weekly_plan: current.weekly_plan ? {
        ...current.weekly_plan,
        learning_time_budget: {
          ...current.weekly_plan.learning_time_budget,
          hours: saved,
        },
      } : current.weekly_plan,
    }))
  }, [])

  const regeneratePlan = useCallback(async () => {
    const { response, payload } = await postJson('/api/learning', { action: 'refresh_plan' })
    if (!response.ok || payload.ok !== true) throw new Error('refresh_failed')
    await reload()
    return payload.plans_inserted
      ? 'נשמר מסלול חדש לפי התקציב. המסלולים הקודמים נשארו.'
      : 'המסלול הנוכחי כבר תואם את מה שנשמר, ולא נוצרה שורה נוספת.'
  }, [reload])

  const value = useMemo(() => ({
    status,
    errorKind,
    data,
    profileMode: data.profile || profileMode === 'review' ? profileMode : 'onboarding',
    setProfileMode,
    draft,
    draftOrigin,
    reload,
    analyzeProfile,
    startEditing,
    approveDraft,
    discardDraft,
    completePractice,
    setSkillLearning,
    draftCvLine,
    approveLearningProfile,
    saveReportEmail,
    saveBudget,
    regeneratePlan,
  }), [status, errorKind, data, profileMode, draft, draftOrigin, reload, analyzeProfile, startEditing, approveDraft, discardDraft, completePractice, setSkillLearning, draftCvLine, approveLearningProfile, saveReportEmail, saveBudget, regeneratePlan])

  return <CompassContext.Provider value={value}>{children}</CompassContext.Provider>
}

export function useCompass() {
  const value = useContext(CompassContext)
  if (!value) throw new Error('useCompass must be used inside CompassProvider')
  return value
}
