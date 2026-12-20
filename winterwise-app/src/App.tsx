import { useState } from 'react'
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { LocationModal } from './components/LocationModal'
import { WeatherProvider, useWeather } from './context/WeatherContext'
import { ForecastPage } from './pages/ForecastPage'
import { PersonalisationPage } from './pages/PersonalisationPage'
import { PreparePage } from './pages/PreparePage'
import { TodayPage } from './pages/TodayPage'
import './App.css'

function AppLayout() {
  const { location, selectLocation, useBrowserLocation } = useWeather()
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false)

  return (
    <>
      <AppShell
        locationName={location.name}
        onLocationClick={() => setIsLocationModalOpen(true)}
      >
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/forecast" element={<ForecastPage />} />
          <Route path="/prepare" element={<PreparePage />} />
          <Route path="/personalisation" element={<PersonalisationPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>

      <LocationModal
        isOpen={isLocationModalOpen}
        currentLocation={location}
        onClose={() => setIsLocationModalOpen(false)}
        onSelect={selectLocation}
        onUseCurrentLocation={useBrowserLocation}
      />
    </>
  )
}

function App() {
  return (
    <Router>
      <WeatherProvider>
        <AppLayout />
      </WeatherProvider>
    </Router>
  )
}

export default App
