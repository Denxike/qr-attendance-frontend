import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { studentAPI } from '../../services/api';
import Navbar from '../../components/Navbar';
import { BookOpen, PlusCircle, History, ScanLine, CheckCircle2, AlertCircle } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import '../../css/StudentDashboard.css';


const StudentDashboard = () => {
    const { user } = useAuth();
    const [activeTab, setActiveTab] = useState('courses');
    
    // Data states
    const [enrollingId, setEnrollingId] = useState(null);
    const [enrolledCourses, setEnrolledCourses] = useState([]);
    const [availableCourses, setAvailableCourses] = useState([]);
    const [attendanceHistory, setAttendanceHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    
    // Mark attendance states
    const [qrToken, setQrToken] = useState('');
    const [marking, setMarking] = useState(false);
    const [attendanceMessage, setAttendanceMessage] = useState({ type: '', text: '' });

    // ==========================================
    // NEW: Report & Filter States
    // ==========================================
    const [filterCourse, setFilterCourse] = useState('All');
    
    // Automatically find all unique courses the student has attended
    const uniqueCourses = ['All', ...new Set(attendanceHistory.map(record => record.courseName || 'N/A'))];
    
    // The list that actually gets displayed and printed
    const displayedHistory = filterCourse === 'All' 
        ? attendanceHistory 
        : attendanceHistory.filter(record => (record.courseName || 'N/A') === filterCourse);

    // ==========================================
    // Lifecycle & Fetching
    // ==========================================
    useEffect(() => {
        const targetId = user?.studentId || user?.userId || user?.id;
        if (targetId) {
            fetchData(targetId);
        } else {
            setLoading(false);
        }
    }, [user]);

    const fetchData = async (studentId) => {
        try {
            setLoading(true);
            await Promise.all([
                fetchEnrolledCourses(studentId),
                fetchAvailableCourses(studentId),
                fetchAttendanceHistory(studentId)
            ]);
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchEnrolledCourses = async (studentId) => {
        try {
            const response = await studentAPI.getEnrolledCourses(studentId);
            setEnrolledCourses(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            setEnrolledCourses([]);
        }
    };

    const fetchAvailableCourses = async (studentId) => {
        try {
            const response = await studentAPI.getAvailableCourses(studentId);
            setAvailableCourses(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            setAvailableCourses([]);
        }
    };

    const fetchAttendanceHistory = async (studentId) => {
        try {
            const response = await studentAPI.getAttendanceHistory(studentId);
            setAttendanceHistory(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            setAttendanceHistory([]);
        }
    };

    // ==========================================
    // NEW: Export to PDF Logic
    // ==========================================
    const exportHistoryToPDF = () => {
        const doc = new jsPDF();

        // Add Header
        doc.setFontSize(18);
        doc.text("My Attendance History", 14, 22);
        
        doc.setFontSize(11);
        doc.setTextColor(100);
        doc.text(`Student: ${user?.fullName || 'N/A'} (${user?.studentId || 'N/A'})`, 14, 30);
        doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 36);
        doc.text(`Filter Applied: ${filterCourse}`, 14, 42);

        // Table Data
        const tableColumn = ["Date & Time", "Course", "Session", "Status"];
        const tableRows = [];

        displayedHistory.forEach(record => {
            const rowData = [
                new Date(record.markedAt).toLocaleString(),
                record.courseName || 'N/A',
                record.sessionName || 'N/A',
                record.status || 'UNKNOWN'
            ];
            tableRows.push(rowData);
        });

        // Generate Table
        // Generate Table safely using the explicit function
        autoTable(doc, { // 👈 Pass 'doc' as the first parameter!
            head: [tableColumn],
            body: tableRows,
            startY: 48,
            theme: 'grid',
            headStyles: { fillColor: [1, 47, 99] }, 
            styles: { fontSize: 10, cellPadding: 4 }
        });

        doc.save(`Attendance_Report_${user?.studentId || 'Report'}.pdf`);
    };

    // ==========================================
    // Handlers
    // ==========================================
    const handleEnroll = async (courseId) => {
        try {
            setEnrollingId(courseId); 
            const targetId = user?.studentId || user?.userId;
            await studentAPI.selfEnroll(targetId, courseId);
            await fetchData(targetId);
            alert('Successfully enrolled in course!');
        } catch (error) {
            alert(error.response?.data?.message || 'Failed to enroll in course');
        } finally {
            setEnrollingId(null); 
        }
    };

    const handleMarkAttendance = async (e) => {
        e.preventDefault();
        
        if (!qrToken.trim()) {
            setAttendanceMessage({ type: 'error', text: 'Please enter a QR token' });
            return;
        }

        setMarking(true);
        setAttendanceMessage({ type: '', text: '' });

        try {
            const targetId = user?.studentId || user?.userId;
            const requestData = {
                studentId: Number(targetId),
                qrToken: qrToken.trim()
            };
            
            await studentAPI.markAttendance(requestData);

            setAttendanceMessage({ 
                type: 'success', 
                text: 'Attendance marked successfully!' 
            });
            
            setQrToken('');
            
            setTimeout(() => {
                fetchAttendanceHistory(targetId);
                setAttendanceMessage({ type: '', text: '' });
                setActiveTab('history');
            }, 2000);

        } catch (error) {
            let errorMessage = 'Failed to mark attendance';
            if (error.response?.data?.message) {
                errorMessage = error.response.data.message;
            } else if (error.response?.status === 400) {
                errorMessage = 'Invalid or expired QR code';
            }
            setAttendanceMessage({ type: 'error', text: errorMessage });
        } finally {
            setMarking(false);
        }
    };

    if (loading) {
        return (
            <div className="dashboard">
                <Navbar />
                <div className="dashboard-content">
                    <div className="loading-spinner">Loading your dashboard...</div>
                </div>
            </div>
        );
    }

    return (
        <div className="dashboard">
            <Navbar />
            <div className="dashboard-content">
                
                {/* Welcome Header */}
                <div className="dashboard-welcome">
                    <h2>Welcome back, {user?.fullName}!</h2>
                    <p>Student ID: {user?.studentId || user?.userId || 'N/A'}</p>
                </div>

                {/* Interactive Navigation using Stats Row layout */}
                <div className="stats-row">
                    <div 
                        className="stat-card" 
                        onClick={() => setActiveTab('courses')}
                        style={{ cursor: 'pointer', border: activeTab === 'courses' ? '2px solid #012F63' : '' }}
                    >
                        <div className="stat-icon blue"><BookOpen size={24} color="#012F63" /></div>
                        <div className="stat-info">
                            <div className="stat-value" style={{ fontSize: '18px' }}>My Courses</div>
                            <div className="stat-label">View Enrolled</div>
                        </div>
                    </div>

                    <div 
                        className="stat-card" 
                        onClick={() => setActiveTab('register')}
                        style={{ cursor: 'pointer', border: activeTab === 'register' ? '2px solid #012F63' : '' }}
                    >
                        <div className="stat-icon green"><PlusCircle size={24} color="#1A7A45" /></div>
                        <div className="stat-info">
                            <div className="stat-value" style={{ fontSize: '18px' }}>Register</div>
                            <div className="stat-label">Find Courses</div>
                        </div>
                    </div>

                    <div 
                        className="stat-card" 
                        onClick={() => setActiveTab('mark')}
                        style={{ cursor: 'pointer', border: activeTab === 'mark' ? '2px solid #012F63' : '' }}
                    >
                        <div className="stat-icon orange"><ScanLine size={24} color="#9A5C00" /></div>
                        <div className="stat-info">
                            <div className="stat-value" style={{ fontSize: '18px' }}>Scan QR</div>
                            <div className="stat-label">Mark Attendance</div>
                        </div>
                    </div>

                    <div 
                        className="stat-card" 
                        onClick={() => setActiveTab('history')}
                        style={{ cursor: 'pointer', border: activeTab === 'history' ? '2px solid #012F63' : '' }}
                    >
                        <div className="stat-icon purple"><History size={24} color="#5B21B6" /></div>
                        <div className="stat-info">
                            <div className="stat-value" style={{ fontSize: '18px' }}>History</div>
                            <div className="stat-label">View Records</div>
                        </div>
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="section">
                    <div className="section-header">
                        <h3>
                            {activeTab === 'courses' && 'My Enrolled Courses'}
                            {activeTab === 'register' && 'Available Courses'}
                            {activeTab === 'mark' && 'Mark Attendance'}
                            {activeTab === 'history' && 'Attendance History'}
                        </h3>
                    </div>
                    
                    <div className="section-body">
                        
                        {/* TAB: MY COURSES */}
                        {activeTab === 'courses' && (
                            enrolledCourses.length === 0 ? (
                                <div className="empty-state">
                                    <span className="empty-icon"><BookOpen size={48} /></span>
                                    <p>You are not enrolled in any courses yet.</p>
                                </div>
                            ) : (
                                <div className="courses-grid">
                                    {enrolledCourses.map(course => (
                                        <div key={course.id} className="course-card">
                                            <div className="course-code">{course.courseCode}</div>
                                            <div className="course-name">{course.courseName}</div>
                                            <div className="course-attendance">
                                                <p style={{marginBottom: '4px'}}>Teacher: {course.teacherName}</p>
                                                <p>Dept: {course.departmentName}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )
                        )}

                        {/* TAB: REGISTER COURSES */}
                        {activeTab === 'register' && (
                            availableCourses.length === 0 ? (
                                <div className="empty-state">
                                    <span className="empty-icon"><PlusCircle size={48} /></span>
                                    <p>No available courses to enroll in.</p>
                                </div>
                            ) : (
                                <div className="courses-grid">
                                    {availableCourses.map(course => (
                                        <div key={course.id} className="course-card">
                                            <div className="course-code">{course.courseCode}</div>
                                            <div className="course-name">{course.courseName}</div>
                                            <div className="course-attendance" style={{marginBottom: '16px'}}>
                                               <p style={{marginBottom: '4px'}}>
                                                   Teacher: {course.teacherName || (course.teacher && course.teacher.fullName) || (course.teacher && course.teacher.user && course.teacher.user.fullName) || 'Not Assigned'}
                                               </p>
                                                <p>Credits: {course.credits}</p>
                                            </div>
                                            <button 
                                                className="btn-submit" 
                                                style={{width: '100%'}}
                                                onClick={() => handleEnroll(course.id)}
                                                disabled={enrollingId === course.id} 
                                            >
                                                {enrollingId === course.id ? 'Enrolling...' : 'Enroll Now'}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )
                        )}

                        {/* TAB: MARK ATTENDANCE */}
                        {activeTab === 'mark' && (
                            <div style={{ maxWidth: '500px', margin: '0 auto' }}>
                                {attendanceMessage.text && (
                                    <div className={`scan-result ${attendanceMessage.type === 'success' ? 'success' : 'error'}`} style={{display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center', marginBottom: '20px'}}>
                                        {attendanceMessage.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                                        {attendanceMessage.text}
                                    </div>
                                )}

                                <form className="generate-form" onSubmit={handleMarkAttendance}>
                                    <div className="form-group">
                                        <label>Enter QR Token</label>
                                        <input
                                            type="text"
                                            placeholder="Paste the token from the teacher's screen..."
                                            value={qrToken}
                                            onChange={(e) => setQrToken(e.target.value)}
                                            disabled={marking}
                                        />
                                    </div>
                                    <button 
                                        type="submit" 
                                        className="btn-create-qr"
                                        disabled={marking || !qrToken.trim()}
                                    >
                                        {marking ? 'Verifying...' : 'Submit Attendance'}
                                    </button>
                                </form>
                            </div>
                        )}

                        {/* TAB: HISTORY (UPDATED WITH PDF & FILTER) */}
                        {activeTab === 'history' && (
                            <div>
                                {/* Controls Bar */}
                                <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginBottom: '15px', flexWrap: 'wrap', gap: '10px' }}>
                                    
                                    <select 
                                        value={filterCourse} 
                                        onChange={(e) => setFilterCourse(e.target.value)}
                                        style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #ccc', outline: 'none' }}
                                    >
                                        {uniqueCourses.map(course => (
                                            <option key={course} value={course}>{course}</option>
                                        ))}
                                    </select>

                                    <button 
                                        className="btn-submit" 
                                        onClick={() => fetchAttendanceHistory(user?.studentId || user?.userId)} 
                                        style={{ padding: '8px 16px', fontSize: '14px', width: 'auto', backgroundColor: '#7A8499' }}
                                    >
                                        🔄 Refresh
                                    </button>

                                    <button 
                                        className="btn-submit" 
                                        onClick={exportHistoryToPDF} 
                                        disabled={displayedHistory.length === 0} 
                                        style={{ padding: '8px 16px', fontSize: '14px', width: 'auto', backgroundColor: '#B31D1D' }}
                                    >
                                        📄 Download PDF
                                    </button>
                                </div>

                                {displayedHistory.length === 0 ? (
                                    <div className="empty-state">
                                        <span className="empty-icon"><History size={48} /></span>
                                        <p>No attendance records match your filter.</p>
                                    </div>
                                ) : (
                                    <div style={{ overflowX: 'auto' }}>
                                        <table className="attendance-table">
                                            <thead>
                                                <tr>
                                                    <th>Date & Time</th>
                                                    <th>Course</th>
                                                    <th>Session</th>
                                                    <th>Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {displayedHistory.map(record => (
                                                    <tr key={record.id}>
                                                        <td>{new Date(record.markedAt).toLocaleString()}</td>
                                                        <td style={{fontWeight: '600'}}>{record.courseName || 'N/A'}</td>
                                                        <td>{record.sessionName || 'N/A'}</td>
                                                        <td>
                                                            <span className={`status-badge status-${(record.status || 'UNKNOWN').toUpperCase()}`}>
                                                                {record.status}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        )}

                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudentDashboard;