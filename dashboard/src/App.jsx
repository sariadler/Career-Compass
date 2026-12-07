import { Route, Routes } from 'react-router-dom'
import { CompassProvider } from './components/compass-provider'
import { MatchesScreen } from './components/matches/matches-screen'
import { OverviewScreen } from './components/overview/overview-screen'
import { PlanScreen } from './components/plan/plan-screen'
import { SkillsScreen } from './components/skills/skills-screen'
import { AppShell } from './components/shell/app-shell'

export default function App() {
  return (
    <CompassProvider>
      <AppShell>
        <Routes>
          <Route path="/" element={<OverviewScreen />} />
          <Route path="/matches" element={<MatchesScreen />} />
          <Route path="/skills" element={<SkillsScreen />} />
          <Route path="/plan" element={<PlanScreen />} />
          <Route path="*" element={<OverviewScreen />} />
        </Routes>
      </AppShell>
    </CompassProvider>
  )
}
