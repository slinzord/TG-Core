// src/App.jsx
import { useState } from 'react'
import { useDashboardData } from './hooks/useDashboardData'
import { AppShell } from './components/AppShell'

function App() {
  const [tela, setTela] = useState('dashboard')
  const data = useDashboardData()
  return <AppShell tela={tela} onNavChange={setTela} data={data} />
}

export default App
