import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AuthProvider } from './lib/auth'
import { ProtectedRoute } from './lib/auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Events from './pages/Events'
import EventsNewspaperAdmin from './pages/EventsNewspaperAdmin'
import Gallery from './pages/Gallery'
import Panel from './pages/Panel'
import Feedback from './pages/Feedback'
import Settings from './pages/Settings'
import HeroAdmin from './pages/HeroAdmin'
import HeroScroll3DAdmin from './pages/HeroScroll3DAdmin'
import SectionHeadingsAdmin from './pages/SectionHeadingsAdmin'
import AlbumsAdmin from './pages/AlbumsAdmin'
import IntroAdmin from './pages/IntroAdmin'
import TextTypography from './pages/TextTypography'
import PanelCard3DAdmin from './pages/PanelCard3DAdmin'
import FooterAdmin from './pages/FooterAdmin'
import Scene2ChatAdmin from './pages/Scene2ChatAdmin'
import Scene2TVAdmin from './pages/Scene2TVAdmin'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public route */}
          <Route path="/login" element={<Login />} />

          {/* Protected: ProtectedRoute renders <Outlet /> which renders Layout */}
          <Route path="/" element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="events" element={<Events />} />
              <Route path="events/newspaper" element={<EventsNewspaperAdmin />} />
              <Route path="gallery" element={<Gallery />} />
              <Route path="gallery/albums" element={<AlbumsAdmin />} />
              <Route path="panel" element={<Panel />} />
              <Route path="panel/3d-cards" element={<PanelCard3DAdmin />} />
              <Route path="feedback" element={<Feedback />} />
              <Route path="intro" element={<IntroAdmin />} />
              <Route path="text-typography" element={<TextTypography />} />
              <Route path="scene2/chat" element={<Scene2ChatAdmin />} />
              <Route path="scene2/tv" element={<Scene2TVAdmin />} />
              <Route path="footer" element={<FooterAdmin />} />
              <Route path="settings" element={<Settings />} />
              <Route path="settings/hero" element={<HeroAdmin />} />
              <Route path="settings/hero/3d-scroll" element={<HeroScroll3DAdmin />} />
              <Route path="settings/sections" element={<SectionHeadingsAdmin />} />

              {/* Removed routes redirect to Dashboard */}
              <Route path="panel/popup-design" element={<Navigate to="/" replace />} />
              <Route path="global-controls" element={<Navigate to="/" replace />} />
              <Route path="about/layout" element={<Navigate to="/" replace />} />
              <Route path="about/cube" element={<Navigate to="/" replace />} />
              <Route path="messages" element={<Navigate to="/" replace />} />
              <Route path="settings/about" element={<Navigate to="/" replace />} />
              <Route path="registrations" element={<Navigate to="/" replace />} />
            </Route>
          </Route>

          {/* Catch-all: redirect to home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        <Toaster richColors position="bottom-right" theme="dark" />
      </AuthProvider>
    </BrowserRouter>
  )
}
