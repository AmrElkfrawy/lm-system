import { lazy } from 'react'
import { Route, Routes } from 'react-router'
import RequireGuest from './components/RequireGuest/RequireGuest'
import RequireRole from './components/RequireRole/RequireRole'
import AppShell from './layouts/AppShell/AppShell'
import NotFound from './pages/NotFound/NotFound'
import MyCourses from './pages/student/MyCourses/MyCourses'
import Welcome from './pages/Welcome/Welcome'

// Loaded on demand: account pages bring the form code, and only teachers need the teacher pages
const Login = lazy(() => import('./pages/auth/Login/Login'))
const Register = lazy(() => import('./pages/auth/Register/Register'))
const ForgotPassword = lazy(
  () => import('./pages/auth/ForgotPassword/ForgotPassword'),
)
const Courses = lazy(() => import('./pages/Courses/Courses'))
const Course = lazy(() => import('./pages/Course/Course'))
const Lesson = lazy(() => import('./pages/Lesson/Lesson'))
const ProfileLayout = lazy(() => import('./pages/Settings/ProfileLayout'))
const EditProfile = lazy(() => import('./pages/Settings/EditProfile'))
const ChangePassword = lazy(() => import('./pages/Settings/ChangePassword'))
const Preferences = lazy(() => import('./pages/Settings/Preferences'))
const Deactivate = lazy(() => import('./pages/Settings/Deactivate'))
const UserProfile = lazy(() => import('./pages/UserProfile/UserProfile'))
const Messages = lazy(() => import('./pages/Messages/Messages'))
const Notifications = lazy(() => import('./pages/Notifications/Notifications'))
const Dashboard = lazy(() => import('./pages/teacher/Dashboard/Dashboard'))
const NewCourse = lazy(() => import('./pages/teacher/NewCourse/NewCourse'))
const EditCourse = lazy(() => import('./pages/teacher/EditCourse/EditCourse'))

// Students and teachers have the same account pages, each in their own area
const accountRoutes = (
  <>
    <Route path="profile" element={<ProfileLayout />}>
      <Route index element={<EditProfile />} />
      <Route path="password" element={<ChangePassword />} />
      <Route path="deactivate" element={<Deactivate />} />
    </Route>
    <Route path="settings" element={<Preferences />} />
    <Route path="notifications" element={<Notifications />} />
  </>
)

function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Welcome />} />
        <Route path="courses" element={<Courses />} />
        <Route path="courses/:id" element={<Course />} />
        <Route path="courses/:id/lessons/:lessonId" element={<Lesson />} />
        <Route path="users/:id" element={<UserProfile />} />
        <Route element={<RequireGuest />}>
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
        </Route>
        <Route element={<RequireRole role="student" />}>
          <Route path="my-courses" element={<MyCourses />} />
          <Route path="messages/:id?" element={<Messages />} />
          {accountRoutes}
        </Route>
        <Route path="teach" element={<RequireRole role="teacher" />}>
          <Route index element={<Dashboard />} />
          <Route path="messages/:id?" element={<Messages />} />
          {accountRoutes}
          <Route path="courses/new" element={<NewCourse />} />
          <Route path="courses/:id" element={<EditCourse />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default App
