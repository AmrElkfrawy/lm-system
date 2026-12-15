import { BrowserRouter, Route, Routes } from 'react-router'
import PublicLayout from './layouts/PublicLayout/PublicLayout'
import NotFound from './pages/NotFound/NotFound'
import Welcome from './pages/Welcome/Welcome'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Welcome />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
