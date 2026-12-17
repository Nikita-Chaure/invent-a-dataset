import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './components/DashboardLayout';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import OverviewPage from './pages/OverviewPage';
import GenerateDatasetPage from './pages/GenerateDatasetPage';
import MyDatasetsPage from './pages/MyDatasetsPage';
import ReviewSamplesPage from './pages/ReviewSamplesPage';
import DuplicateDetectionPage from './pages/DuplicateDetectionPage';
import PromptOptimizationPage from './pages/PromptOptimizationPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ExportDatasetPage from './pages/ExportDatasetPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<OverviewPage />} />
              <Route path="generate" element={<GenerateDatasetPage />} />
              <Route path="datasets" element={<MyDatasetsPage />} />
              <Route path="review" element={<ReviewSamplesPage />} />
              <Route path="duplicates" element={<DuplicateDetectionPage />} />
              <Route path="prompts" element={<PromptOptimizationPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="export" element={<ExportDatasetPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
