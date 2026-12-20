import { useState, useEffect } from 'react'
import './Dashboard.css'

interface WeatherData {
  temperature: number
  condition: string
  location: string
  humidity: number
  windSpeed: number
}

function Dashboard() {
  const [weather, setWeather] = useState<WeatherData>({
    temperature: -5,
    condition: 'Snowy',
    location: 'Loading...',
    humidity: 75,
    windSpeed: 15
  })

  useEffect(() => {
    // We'll implement real data fetching in Stage 4
    setWeather({
      temperature: -5,
      condition: 'Snowy',
      location: 'Ottawa, Canada',
      humidity: 75,
      windSpeed: 15
    })
  }, [])

  return (
    <div className="dashboard">
      <div className="container">
        <header className="dashboard-header">
          <h1 className="app-title">❄️ WinterWise</h1>
          <p className="app-subtitle">Your Smart Winter Weather Companion</p>
        </header>

        <div className="dashboard-grid">
          {/* Main Weather Card */}
          <div className="card weather-main">
            <div className="weather-location">{weather.location}</div>
            <div className="weather-temp">{weather.temperature}°C</div>
            <div className="weather-condition">{weather.condition}</div>
            <div className="weather-details">
              <div className="detail-item">
                <span className="detail-label">Humidity</span>
                <span className="detail-value">{weather.humidity}%</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Wind Speed</span>
                <span className="detail-value">{weather.windSpeed} km/h</span>
              </div>
            </div>
          </div>

          {/* Recommendations Card */}
          <div className="card recommendations">
            <h2 className="card-title">Winter Recommendations</h2>
            <div className="recommendation-list">
              <div className="recommendation-item">
                <span className="recommendation-icon">🧥</span>
                <div className="recommendation-text">
                  <strong>Dress Warmly</strong>
                  <p>Temperature below 0°C - Layer up with thermal clothing</p>
                </div>
              </div>
              <div className="recommendation-item">
                <span className="recommendation-icon">⚠️</span>
                <div className="recommendation-text">
                  <strong>Ice Warning</strong>
                  <p>High humidity may cause icy conditions on roads</p>
                </div>
              </div>
            </div>
          </div>

          {/* Placeholder for Charts */}
          <div className="card chart-card">
            <h2 className="card-title">7-Day Forecast</h2>
            <p className="placeholder-text">Charts will be added in Stage 3</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
