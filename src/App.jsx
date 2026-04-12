import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

// Keep normal imports for smaller components that load instantly
import ForgotPassword from './pages/ForgotPassword';

// Lazy loaded components
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard'));
const TeacherDashboard = lazy(() => import('./pages/teacher/TeacherDashboard'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const SuperAdminDashboard = lazy(() => import('./pages/superadmin/SuperAdminDashboard'));
const MarkAttendance = lazy(() => import('./pages/student/MarkAttendance'));

function App() {
    return (
        /* ✅ FIX 1: Router MUST be on the outside! */
        <Router>
            <AuthProvider>
                <Suspense fallback={<div className="flex items-center justify-center h-screen">Loading...</div>}>
                    <Routes>
                        {/* Public Routes */}
                        <Route path="/login" element={<Login />} />
                        <Route path="/register" element={<Register />} />
                        <Route path="/forgot-password" element={<ForgotPassword />} />

                        {/* Student Routes */}
                        <Route 
                            path="/student/dashboard" 
                            element={
                                <ProtectedRoute allowedRoles={['STUDENT']}>
                                    <StudentDashboard />
                                </ProtectedRoute>
                            } 
                        />
                        {/* ✅ FIX 2: Protected the Mark Attendance route */}
                        <Route 
                            path="/mark-attendance" 
                            element={
                                <ProtectedRoute allowedRoles={['STUDENT']}>
                                    <MarkAttendance />
                                </ProtectedRoute>
                            } 
                        />
                        
                        {/* Teacher Routes */}
                        <Route 
                            path="/teacher/dashboard" 
                            element={
                                <ProtectedRoute allowedRoles={['TEACHER']}>
                                    <TeacherDashboard />
                                </ProtectedRoute>
                            } 
                        />

                        {/* Admin Routes */}
                        <Route
                            path="/admin/dashboard"
                            element={
                                <ProtectedRoute allowedRoles={['ADMIN']}>
                                    <AdminDashboard />
                                </ProtectedRoute>
                            }
                        />

                        {/* ✅ FIX 3: Protected the Super Admin route */}
                        <Route 
                            path="/super-admin-dashboard" 
                            element={
                                <ProtectedRoute allowedRoles={['SUPER_ADMIN']}> {/* Adjust role name as needed */}
                                    <SuperAdminDashboard />
                                </ProtectedRoute>
                            } 
                        />
                    
                        {/* Default redirects */}
                        <Route path="/" element={<Navigate to="/login" replace />} />
                        <Route path="*" element={<Navigate to="/login" replace />} />
                    </Routes>
                </Suspense>
            </AuthProvider>
        </Router>
    );
}

export default App;
