import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import BetaApp from './BetaApp'
import SidingApp from './SidingApp'
import './index.css'

const path = window.location.pathname
const isBeta = path.startsWith('/beta')
const isSiding = path.startsWith('/siding')

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isSiding ? <SidingApp /> : isBeta ? <BetaApp /> : <App />}
  </React.StrictMode>,
)
