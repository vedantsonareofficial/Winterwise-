# ❄️ WinterWise - Smart Winter Weather Companion

A modern, responsive weather application designed for AWS Winter Hacks, providing real-time winter weather data and intelligent recommendations.

## 🚀 Features

- **Real-time Weather Data** - Powered by Open-Meteo API (free, no API key needed)
- **7-Day Forecast** - Plan your week with detailed weather predictions
- **Smart Recommendations** - Transparent, rule-based winter safety advice
- **Beautiful UI** - Responsive design matching the original Stitch/Figma design
- **AWS Integration** - Serverless backend with Lambda + API Gateway

## 🛠️ Tech Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Routing**: React Router v6
- **Charts**: Recharts
- **API**: Axios for HTTP requests
- **Backend**: AWS Lambda + API Gateway (Stage 6)

## 📦 Installation

```powershell
# Navigate to the project
cd winterwise-app

# Install dependencies
npm install

# Start development server
npm run dev
```

The application will open at `http://localhost:3000`

## 🏗️ Project Structure

```
winterwise-app/
├── src/
│   ├── components/     # Reusable UI components
│   ├── pages/          # Page components (Dashboard, etc.)
│   ├── services/       # API services (weather, recommendations)
│   ├── types/          # TypeScript type definitions
│   ├── utils/          # Utility functions
│   ├── assets/         # Images, icons, etc.
│   ├── App.tsx         # Main application component
│   ├── App.css         # Global app styles
│   ├── main.tsx        # Application entry point
│   └── index.css       # Global CSS variables and resets
├── public/             # Static assets
├── index.html          # HTML template
└── package.json        # Dependencies and scripts
```

## 📋 Implementation Stages

### ✅ Stage 1: Project Setup (Complete)
- React + TypeScript + Vite configuration
- Folder structure
- Base dependencies

### ✅ Stage 2: Design System (Complete)
- CSS variables for colors, spacing, typography
- Winter-themed gradient background
- Responsive card layout

### 🔄 Stage 3: Mock Data & Components (In Progress)
- Dashboard with weather display
- Recommendation cards
- Charts and visualizations

### ⏳ Stage 4: Open-Meteo Integration
- Real weather data fetching
- Location services
- Error handling

### ⏳ Stage 5: Recommendation Engine
- Rule-based decision system
- Transparent reasoning display
- Priority sorting

### ⏳ Stage 6: AWS Deployment
- Lambda function setup
- API Gateway configuration
- Production deployment

## 🎨 Design System

### Colors
- **Primary**: #4A90E2 (Winter Blue)
- **Secondary**: #7ED6DF (Ice Blue)
- **Background**: Dark gradient (#1A1A2E → #16213E)
- **Text**: White (#FFFFFF) with secondary gray (#B4C5D6)

### Typography
- System font stack for optimal performance
- Responsive font sizing

### Components
- Glass-morphism cards with backdrop blur
- Hover effects for interactivity
- Responsive grid layout

## 🌐 API Usage

### Open-Meteo API (Free)
- **Weather Data**: `https://api.open-meteo.com/v1/forecast`
- **Geocoding**: `https://geocoding-api.open-meteo.com/v1/search`
- **No API Key Required**
- **Rate Limit**: 10,000 requests/day (generous for development)

## 📱 Responsive Design

- **Mobile**: < 768px (single column)
- **Tablet**: 768px - 1199px (2 columns)
- **Desktop**: ≥ 1200px (3 columns)

## 🧪 Testing

```powershell
# Run development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## 📄 License

MIT License - Built for AWS Winter Hacks 2026

## 👨‍💻 Development Notes

- This app prioritizes transparency in recommendations
- All weather logic is visible and explainable
- Data sources are clearly cited
- No hidden algorithms or black-box AI

---

**Current Status**: Stage 1 & 2 Complete ✅
**Next**: Install dependencies and test local development
