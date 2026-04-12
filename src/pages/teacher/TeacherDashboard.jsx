import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import Navbar from '../../components/Navbar';
import '../../css/AdminDashboard.css'; // Reusing your global dashboard styles
import { BookOpen, QrCode, School, Activity, Calculator, StopCircle } from 'lucide-react';

const TeacherDashboard = () => {
    const { user, logout } = useAuth();
    const token = localStorage.getItem('token');

    const [courses, setCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState(null);
    
    const [activeSession, setActiveSession] = useState(null);
    const [sessionAttendance, setSessionAttendance] = useState([]);
    
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    
    const [timeLeft, setTimeLeft] = useState(null);
    const timerRef = useRef(null);
    const pollRef = useRef(null);

    const [qrForm, setQrForm] = useState({ sessionName: '', durationMinutes: 5 });

    // Fetch Courses
    const fetchCourses = useCallback(async () => {
        setLoading(true);
        try {
            // Note: Update this endpoint if your backend route differs
            const response = await fetch(`https://qr-attendance-backend-6m6c.onrender.com/api/admin/courses`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await response.json();
            // Filter to only show courses assigned to this teacher
            const myCourses = data.filter(c => c.teacher?.user?.id === user.userId);
            setCourses(myCourses);
        } catch (error) {
            console.error('Failed to load courses', error);
        } finally {
            setLoading(false);
        }
    }, [user.userId, token]);

    useEffect(() => { fetchCourses(); }, [fetchCourses]);

    // Timer Logic
    useEffect(() => {
        if (timerRef.current) clearInterval(timerRef.current);

        if (!activeSession?.expiryTime || !activeSession?.isActive) {
            setTimeLeft(activeSession?.isActive === false ? 'Ended' : null);
            return;
        }

        const updateTimer = () => {
            const expiry = new Date(activeSession.expiryTime).getTime();
            const now = new Date().getTime();
            const diff = Math.floor((expiry - now) / 1000);

            if (diff <= 0) {
                setTimeLeft('Expired');
                setActiveSession(prev => prev ? { ...prev, isActive: false } : null);
                clearInterval(timerRef.current);
            } else {
                const mins = Math.floor(diff / 60);
                const secs = diff % 60;
                setTimeLeft(`${mins}:${secs.toString().padStart(2, '0')}`);
            }
        };

        updateTimer();
        timerRef.current = setInterval(updateTimer, 1000);
        return () => clearInterval(timerRef.current);
    }, [activeSession?.expiryTime, activeSession?.isActive]);

    // Polling Attendance Logic
    const fetchSessionAttendance = useCallback(async (sessionId) => {
        if (!sessionId) return;
        try {
            // Note: Ensure you have an endpoint to get attendance by session ID
            const response = await fetch(`https://qr-attendance-backend-6m6c.onrender.com/api/attendance/session/${sessionId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                const data = await response.json();
                setSessionAttendance(data);
            }
        } catch (error) {
            console.error('Failed to fetch attendance', error);
        }
    }, [token]);

    useEffect(() => {
        if (pollRef.current) clearInterval(pollRef.current);
        if (!activeSession?.isActive || !activeSession?.sessionId) return;

        fetchSessionAttendance(activeSession.sessionId);
        pollRef.current = setInterval(() => {
            fetchSessionAttendance(activeSession.sessionId);
        }, 5000);

        return () => clearInterval(pollRef.current);
    }, [activeSession?.sessionId, activeSession?.isActive, fetchSessionAttendance]);

    // Generate QR
    const handleGenerateQR = async (e) => {
        e.preventDefault();
        if (generating || !selectedCourse) return;

        setGenerating(true);
        try {
            const response = await fetch('https://qr-attendance-backend-6m6c.onrender.com/api/qr/generate', { // Update URL to match your QrCodeController
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({
                    courseId: selectedCourse.id,
                    sessionName: qrForm.sessionName,
                    durationMinutes: parseInt(qrForm.durationMinutes),
                    teacherId: user.teacherId // Or however you get the specific Teacher entity ID
                })
            });

            if (!response.ok) throw new Error('Failed to generate QR');
            
            const data = await response.json();
            setActiveSession(data);
            setSessionAttendance([]);
            setQrForm({ sessionName: '', durationMinutes: 5 });
        } catch (error) {
            alert(error.message);
        } finally {
            setGenerating(false);
        }
    };

    const handleDeactivate = async () => {
        if (!activeSession) return;
        try {
            await fetch(`https://qr-attendance-backend-6m6c.onrender.com/api/qr/deactivate/${activeSession.sessionId}`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setActiveSession(prev => ({ ...prev, isActive: false }));
            setTimeLeft('Ended');
        } catch (error) {
            alert('Failed to deactivate session');
        }
    };

    return (
        <div className="dashboard">
            <Navbar />
            <div className="dashboard-content">

                <div className="dashboard-welcome" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h2>Teacher Dashboard <School size={24}/></h2>
                        <p>Generate QR codes and track real-time attendance</p>
                    </div>
                    <button onClick={logout} className="btn-delete" style={{width: 'auto', padding: '0 15px'}}>Logout</button>
                </div>

                <div className="stats-row">
                    <div className="stat-card">
                        <div className="stat-icon blue"><BookOpen /></div>
                        <div className="stat-info">
                            <div className="stat-value">{courses.length}</div>
                            <div className="stat-label">My Courses</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon purple"><Activity /></div>
                        <div className="stat-info">
                            <div className="stat-value" style={{ color: activeSession?.isActive ? '#1A7A45' : '#1A2340' }}>
                                {activeSession?.isActive ? 'LIVE' : 'None'}
                            </div>
                            <div className="stat-label">Active Session</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon green"><Calculator /></div>
                        <div className="stat-info">
                            <div className="stat-value">{sessionAttendance.length}</div>
                            <div className="stat-label">Students Scanned</div>
                        </div>
                    </div>
                </div>

                <div className="admin-two-col">

                    {/* Left Column: Courses List */}
                    <div className="admin-list-card">
                        <h4 className="form-title"><BookOpen size={18} style={{marginRight: '8px'}}/> My Assigned Courses</h4>
                        {loading ? (
                            <div className="loading-spinner">Loading...</div>
                        ) : courses.length === 0 ? (
                            <div className="empty-state">
                                <span className="empty-icon"><BookOpen /></span>
                                <p>No courses assigned to you yet.</p>
                            </div>
                        ) : (
                            <div className="admin-items-list">
                                {courses.map(course => (
                                    <div 
                                        key={course.id} 
                                        className="admin-item" 
                                        style={{ cursor: 'pointer', border: selectedCourse?.id === course.id ? '2px solid #012F63' : '' }}
                                        onClick={() => { setSelectedCourse(course); setActiveSession(null); }}
                                    >
                                        <div className="admin-item-info">
                                            <div className="admin-item-name">
                                                <span className="course-code" style={{fontWeight: 'bold', color: '#012F63'}}>{course.courseCode}</span> {course.courseName}
                                            </div>
                                            <div className="admin-item-meta">{course.department?.departmentName || 'Department'}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Right Column: QR Generator / Display */}
                    <div className="admin-form-card">
                        <h4 className="form-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {activeSession?.isActive ? <><Activity size={18} color="#1A7A45"/> Live QR Session</> : <><QrCode size={18}/> Generate QR Code</>}
                        </h4>

                        {activeSession?.isActive ? (
                            <div style={{ textAlign: 'center', padding: '20px 0' }}>
                                <img 
                                    src={`data:image/png;base64,${activeSession.qrCodeImage}`} 
                                    alt="QR Code" 
                                    style={{ width: '250px', height: '250px', border: '4px solid #012F63', borderRadius: '12px', padding: '10px', background: 'white' }}
                                />
                                <h3 style={{ marginTop: '20px', color: '#012F63' }}>{selectedCourse?.courseCode}</h3>
                                <p style={{ color: '#7A8499' }}>{activeSession.sessionName}</p>
                                
                                <div style={{ fontSize: '24px', fontWeight: 'bold', margin: '20px 0', color: timeLeft === 'Expired' ? '#B31D1D' : '#1A2340' }}>
                                    ⏱ {timeLeft}
                                </div>
                                
                                <button className="btn-admin-submit" onClick={handleDeactivate} style={{ backgroundColor: '#B31D1D' }}>
                                    <StopCircle size={18} style={{marginRight: '8px', verticalAlign: 'middle'}}/> End Session Early
                                </button>
                            </div>
                        ) : selectedCourse ? (
                            <form onSubmit={handleGenerateQR}>
                                <div className="admin-alert admin-alert-success" style={{ padding: '10px' }}>
                                    Selected: <strong>{selectedCourse.courseCode}</strong>
                                </div>
                                <div className="form-group">
                                    <label>Session Title</label>
                                    <input type="text" placeholder="e.g. Week 5 Lecture" value={qrForm.sessionName} onChange={e => setQrForm(prev => ({ ...prev, sessionName: e.target.value }))} required />
                                </div>
                                <div className="form-group">
                                    <label>Timer Duration</label>
                                    <select value={qrForm.durationMinutes} onChange={e => setQrForm(prev => ({ ...prev, durationMinutes: e.target.value }))}>
                                        <option value="5">5 Minutes</option>
                                        <option value="10">10 Minutes</option>
                                        <option value="15">15 Minutes</option>
                                    </select>
                                </div>
                                <button type="submit" className="btn-admin-submit" disabled={generating}>
                                    {generating ? 'Generating...' : '🔲 Create QR Code'}
                                </button>
                            </form>
                        ) : (
                            <div className="empty-state">
                                <span className="empty-icon">👈</span>
                                <p>Select a course from the list to begin</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Attendance Table */}
                {activeSession && (
                    <div className="admin-list-card" style={{ marginTop: '20px' }}>
                        <h4 className="form-title">✅ Live Scans ({sessionAttendance.length})</h4>
                        {sessionAttendance.length === 0 ? (
                            <p style={{textAlign: 'center', color: '#7A8499', padding: '20px'}}>Waiting for students to scan...</p>
                        ) : (
                            <table className="attendance-table">
                                <thead>
                                    <tr>
                                        <th>Student Name</th>
                                        <th>Scan Time</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sessionAttendance.map((record) => (
                                        <tr key={record.id}>
                                            <td style={{ fontWeight: 600 }}>{record.studentName}</td>
                                            <td>{new Date(record.markedAt).toLocaleTimeString()}</td>
                                            <td><span className="status-badge status-PRESENT">Present</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                )}

            </div>
        </div>
    );
};

export default TeacherDashboard;