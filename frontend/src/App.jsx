import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import Patients from './pages/Patients';
import Doctors from './pages/Doctors';
import Appointments from './pages/Appointments';
import Login from './pages/Login';
import MedicalRecords from './pages/MedicalRecords';
import Settings from './pages/Settings';
import AISymptomAnalyzer from './pages/AISymptomAnalyzer';
import QueueDisplay from './pages/QueueDisplay';
import QueueManager from './pages/QueueManager';
import Billing from './pages/Billing';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/queue-display" element={<QueueDisplay />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 transition-colors">
                    <Navbar />
                    <main className="max-w-7xl mx-auto px-4 py-6">
                      <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/patients" element={<Patients />} />
                        <Route path="/doctors" element={<Doctors />} />
                        <Route path="/appointments" element={<Appointments />} />
                        <Route path="/medical-records" element={<MedicalRecords />} />
                        <Route path="/billing" element={<Billing />} />
                        <Route path="/ai-analyzer" element={<AISymptomAnalyzer />} />
                        <Route path="/queue-manager" element={<QueueManager />} />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                      </Routes>
                    </main>
                  </div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
