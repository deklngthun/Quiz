
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Auth from './components/Auth';
import ProtectedRoute from './components/ProtectedRoute';
import MakerDashboard from './pages/MakerDashboard';
import QuizEditor from './pages/QuizEditor';
import QuizPortal from './pages/QuizPortal';
import ActiveQuiz from './pages/ActiveQuiz';
import QuizResult from './pages/QuizResult';

function App() {
  return (
    <Router>
      <Routes>
        {/* Test Taker Routes (Public) */}
        <Route path="/quiz/:id" element={<QuizPortal />} />
        <Route path="/quiz/:id/active" element={<ActiveQuiz />} />
        <Route path="/quiz/:id/result" element={<QuizResult />} />

        {/* Test Maker Routes */}
        <Route path="/maker" element={<Auth />} />

        <Route path="/maker/dashboard" element={
          <ProtectedRoute>
            <MakerDashboard />
          </ProtectedRoute>
        } />

        <Route path="/maker/quiz/:id" element={
          <ProtectedRoute>
            <QuizEditor />
          </ProtectedRoute>
        } />

        {/* Default Route */}
        <Route path="/" element={<Navigate to="/maker" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
