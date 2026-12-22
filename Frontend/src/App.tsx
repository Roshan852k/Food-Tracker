import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ErrorState, Spinner } from './components/ui'
import { useReference } from './lib/reference'
import AddFood from './pages/AddFood'
import Analytics from './pages/Analytics'
import Calendar from './pages/Calendar'
import Dashboard from './pages/Dashboard'
import EditEntry from './pages/EditEntry'
import Export from './pages/Export'
import History from './pages/History'
import Settings from './pages/Settings'

export default function App() {
  const { loading, error, categories, reload } = useReference()

  if (loading && categories.length === 0) return <Spinner label="Starting up…" />
  if (error && categories.length === 0) {
    return (
      <div className="mx-auto max-w-md p-6">
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="add" element={<AddFood />} />
        <Route path="edit/:id" element={<EditEntry />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="history" element={<History />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="export" element={<Export />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}