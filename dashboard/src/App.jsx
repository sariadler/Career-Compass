import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { buildView } from './model'
import { Shell, ScreenState } from './shell'
import { Overview } from './pages/Overview'
import { Matches } from './pages/Matches'
import { Skills } from './pages/Skills'
import { Plan } from './pages/Plan'

const errors = {
  dashboard_not_configured: 'המצפן המקומי עדיין לא מחובר.',
  dashboard_unreachable: 'לא הגענו לנתונים השמורים. לא המצאנו נתונים כדי למלא את המסך.',
  dashboard_unreadable: 'התשובה חזרה בצורה שלא הצלחנו לקרוא.',
  dashboard_redirected: 'החיבור הופנה לכתובת אחרת, והקריאה נעצרה.',
}

async function loadDashboard() {
  const response = await fetch('/api/dashboard')
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(errors[body.error] || 'לא הצלחנו לטעון את המצפן.')
  if (!Array.isArray(body.jobs)) throw new Error(errors.dashboard_unreadable)
  return body
}

export default function App() {
  const [state, setState] = useState({ status: 'loading' })

  useEffect(() => {
    let live = true
    loadDashboard()
      .then((payload) => {
        if (live) setState({ status: 'ready', payload, view: buildView(payload) })
      })
      .catch((error) => {
        if (live) setState({ status: 'error', message: error.message || 'לא הצלחנו לטעון את המצפן.' })
      })
    return () => {
      live = false
    }
  }, [])

  function patchPayload(patch) {
    setState((current) => {
      if (current.status !== 'ready') return current
      const payload = {
        ...current.payload,
        ...patch,
        weekly_plan: patch.weekly_plan
          ? { ...current.payload.weekly_plan, ...patch.weekly_plan }
          : current.payload.weekly_plan,
        learning_preferences: patch.learning_preferences
          ? { ...current.payload.learning_preferences, ...patch.learning_preferences }
          : current.payload.learning_preferences,
      }
      return { status: 'ready', payload, view: buildView(payload) }
    })
  }

  async function reload() {
    const payload = await loadDashboard()
    setState({ status: 'ready', payload, view: buildView(payload) })
  }

  return (
    <Shell>
      {state.status === 'loading' ? (
        <ScreenState title="מכינים את המצפן">
          <p>רגע, אוספים את מה שכבר נשמר.</p>
        </ScreenState>
      ) : null}
      {state.status === 'error' ? (
        <ScreenState title="המצפן נעצר לרגע">
          <p>{state.message}</p>
        </ScreenState>
      ) : null}
      {state.status === 'ready' ? (
        <Routes>
          <Route path="/" element={<Overview view={state.view} onPractice={patchPayload} onReload={reload} />} />
          <Route path="/matches" element={<Matches view={state.view} />} />
          <Route path="/skills" element={<Skills view={state.view} />} />
          <Route path="/plan" element={<Plan view={state.view} onPractice={patchPayload} onReload={reload} />} />
          <Route path="*" element={<Overview view={state.view} onPractice={patchPayload} onReload={reload} />} />
        </Routes>
      ) : null}
    </Shell>
  )
}
