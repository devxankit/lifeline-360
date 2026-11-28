import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import LandingRoutes from '@/modules/landing-page'
import PageLoader from '@/components/ui/PageLoader'
import ScrollToTop from './ScrollToTop'

// Lazy so website visitors never download the admin panel.
const AdminRoutes = lazy(() => import('@/modules/admin-panel'))

/**
 * Top-level routing. Each product area is a module under src/modules that owns
 * its own routes; the public website (landing-page) is mounted at the root.
 * The Master Admin panel (admin-panel) is mounted at /admin.
 */
export default function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={<PageLoader />}>
              <AdminRoutes />
            </Suspense>
          }
        />
        <Route path="/*" element={<LandingRoutes />} />
      </Routes>
    </>
  )
}
