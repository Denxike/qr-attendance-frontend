import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import Navbar from '../../components/Navbar';
import '../../css/TeacherDashboard.css'; 
import { BookOpen, QrCode, School, Activity, Calculator, StopCircle, Eye, EyeOff, Copy } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const TeacherDashboard = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');

    const [courses, setCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState(null);
    
    const [activeSession, setActiveSession] = useState(null);
    const [sessionAttendance, setSessionAttendance] = useState([]);
    
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    
    const [timeLeft, setTimeLeft] = useState(null);
    const timerRef = useRef(null);

    const [showToken, setShowToken] = useState(false);
    const [qrForm, setQrForm] = useState({ sessionName: '', durationMinutes: 5 });

    // ==========================================
    // Report & Filter States
    // ==========================================
    const [courseReport, setCourseReport] = useState([]);
    const [reportFilter, setReportFilter] = useState('ThisMonth'); // Default to This Month
    const [fetchingReport, setFetchingReport] = useState(false);

    // 1. Fetch Courses
    const fetchCourses = useCallback(async () => {
        setLoading(true);
        try {
            const response = await fetch(`http://localhost:8080/api/teacher/courses`, {
                headers: { 
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            if (!response.ok) throw new Error("Server error");
            const data = await response.json();
            if (Array.isArray(data)) {
                const myCourses = data.filter(c => c.teacher?.user?.id === user.userId);
                setCourses(myCourses);
            }
        } catch (error) {
            console.error('Failed to load courses', error);
        } finally {
            setLoading(false);
        }
    }, [user.userId, token]);

    useEffect(() => { fetchCourses(); }, [fetchCourses]);

    // 2. Countdown Timer Logic
    useEffect(() => {
        if (timerRef.current) clearInterval(timerRef.current);
        if (!activeSession?.expiryTime || !activeSession?.isActive) {
            setTimeLeft(activeSession?.isActive === false ? 'Ended' : null);
            return;
        }

        const updateTimer = () => {
            const diff = Math.floor((new Date(activeSession.expiryTime).getTime() - new Date().getTime()) / 1000);
            if (diff <= 0) {
                setTimeLeft('Expired');
                setActiveSession(prev => prev ? { ...prev, isActive: false } : null);
                clearInterval(timerRef.current);
            } else {
                setTimeLeft(`${Math.floor(diff / 60)}:${(diff % 60).toString().padStart(2, '0')}`);
            }
        };
        updateTimer();
        timerRef.current = setInterval(updateTimer, 1000);
        return () => clearInterval(timerRef.current);
    }, [activeSession?.expiryTime, activeSession?.isActive]);

    // 3. UNIFIED LIVE POLLING
    useEffect(() => {
        let pollInterval;
        const currentSessionId = activeSession?.id;
        
        if (activeSession?.isActive && currentSessionId) {
            const fetchLiveUpdates = async () => {
                try {
                    const headers = { 'Authorization': `Bearer ${localStorage.getItem('token')}` };
                    const countRes = await fetch(`http://localhost:8080/api/attendance/session/${currentSessionId}/count`, { headers });
                    if (countRes.ok) {
                        const countData = await countRes.json();
                        setActiveSession(prev => ({ ...prev, scans: countData.scans }));
                    }

                    const listRes = await fetch(`http://localhost:8080/api/attendance/session/${currentSessionId}`, { headers });
                    if (listRes.ok) {
                        const listData = await listRes.json();
                        setSessionAttendance(Array.isArray(listData) ? listData : []);
                    }
                } catch (error) {
                    console.error("Polling error:", error);
                }
            };
            fetchLiveUpdates();
            pollInterval = setInterval(fetchLiveUpdates, 3000);
        }
        return () => { if (pollInterval) clearInterval(pollInterval); };
    }, [activeSession?.id, activeSession?.isActive]);

    // ==========================================
    // MATRIX REPORT GENERATOR ENGINE
    // ==========================================
    const fetchCourseReport = async (courseId) => {
        setFetchingReport(true);
        try {
            const res = await fetch(`http://localhost:8080/api/attendance/course/${courseId}/report`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) setCourseReport(await res.json());
        } catch (error) {
            console.error("Failed to fetch report", error);
        } finally {
            setFetchingReport(false);
        }
    };

    // Filter Logic: 'All Time', 'ThisMonth', 'Last7Days'
    const filteredReportData = courseReport.filter(record => {
        if (reportFilter === 'All') return true;
        const recordDate = new Date(record.markedAt);
        const now = new Date();
        
        if (reportFilter === 'ThisMonth') {
            return recordDate.getMonth() === now.getMonth() && recordDate.getFullYear() === now.getFullYear();
        }
        if (reportFilter === 'Last7Days') {
            const sevenDaysAgo = new Date();
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
            return recordDate >= sevenDaysAgo;
        }
        return true;
    });

    // --- PIVOT TABLE LOGIC ---
    // 1. Get unique sessions & their dates
    const sessionDetails = {};
    filteredReportData.forEach(r => {
        if (!sessionDetails[r.sessionName]) {
            // Extracts Date & Time (e.g., "Apr 15, 10:00 AM")
            sessionDetails[r.sessionName] = new Date(r.markedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
        }
    });
    const uniqueSessions = Object.keys(sessionDetails);

    // 2. Group by Student
    const studentGroups = {};
    filteredReportData.forEach(record => {
        if (!studentGroups[record.studentId]) {
            studentGroups[record.studentId] = {
                studentName: record.studentName,
                studentId: record.studentId,
                attendanceMap: {}
            };
        }
        studentGroups[record.studentId].attendanceMap[record.sessionName] = true;
    });

    // 3. Build Matrix Rows (Calculate Percentages & Absences)
    const matrixRows = Object.values(studentGroups).map(student => {
        let attendedCount = 0;
        const sessionData = uniqueSessions.map(sessionName => {
            if (student.attendanceMap[sessionName]) {
                attendedCount++;
                return '✔ Present';
            }
            return '✖ Absent';
        });
        
        return {
            ...student,
            sessionData,
            percentage: uniqueSessions.length > 0 ? Math.round((attendedCount / uniqueSessions.length) * 100) : 0
        };
    });

    // --- PDF GENERATOR ---
    const exportReportToPDF = () => {
        // Landscape mode ('l') allows for many columns to fit cleanly
        const doc = new jsPDF('landscape'); 
        
        // Header Text
        doc.setFontSize(16);
        doc.text(`ATTENDANCE REGISTER`, 14, 15);
        
        doc.setFontSize(11);
        doc.setTextColor(50);
        // Lecturer info
        doc.text(`Lecturer: ${user?.fullName || 'N/A'} (EMP ID: ${user?.employeeId || 'N/A'})`, 14, 23);
        // Course info
        doc.text(`Course: ${selectedCourse?.courseCode} - ${selectedCourse?.courseName}`, 14, 29);
        // Print Details
        doc.text(`Report Period: ${reportFilter === 'ThisMonth' ? 'Current Month' : reportFilter === 'Last7Days' ? 'Last 7 Days' : 'All Time'}`, 14, 35);
        doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 41);

        // Dynamic Columns
        const tableColumns = ["Student Name", "Student ID", ...uniqueSessions.map(s => `${s}\n(${sessionDetails[s]})`), "Total %"];
        
        // Dynamic Rows
        const tableRows = matrixRows.map(student => [
            student.studentName || 'Unknown',
            student.studentId || 'N/A',
            ...student.sessionData.map(status => status.includes('✔') ? 'P' : 'A'), // Uses 'P' and 'A' to save space in PDF
            `${student.percentage}%`
        ]);

        // Generate Table
        autoTable(doc, {
            head: [tableColumns],
            body: tableRows,
            startY: 46,
            theme: 'grid',
            headStyles: { fillColor: [1, 47, 99], halign: 'center' },
            bodyStyles: { halign: 'center' },
            columnStyles: {
                0: { halign: 'left', fontStyle: 'bold' }, // Student Name aligned left
                1: { halign: 'left' } // ID aligned left
            },
            styles: { fontSize: 9, cellPadding: 3 }
        });

        doc.save(`${selectedCourse?.courseCode || 'Course'}_Register.pdf`);
    };

    // 4. Generate QR
    const handleGenerateQR = async (e) => {
        e.preventDefault();
        if (!selectedCourse) return;
        setGenerating(true);
        try {
            const response = await fetch('http://localhost:8080/api/teacher/generate-qr', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ courseId: selectedCourse.id, sessionName: qrForm.sessionName, durationMinutes: parseInt(qrForm.durationMinutes) })
            });
            if (!response.ok) throw new Error("Failed to generate QR Code");
            setActiveSession(await response.json()); 
            setSessionAttendance([]); 
        } catch (error) {
            alert(error.message); 
        } finally {
            setGenerating(false);
        }
    };

    // 5. End Session Early
    const handleDeactivate = async () => {
        if (!activeSession) return;
        try {
            await fetch(`http://localhost:8080/api/qr/deactivate/${activeSession.sessionId || activeSession.id}`, {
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
                            <div className="stat-value">{activeSession?.scans || sessionAttendance.length}</div>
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
                                        onClick={() => { 
                                            setSelectedCourse(course); 
                                            setActiveSession(null); 
                                            setSessionAttendance([]); 
                                            setCourseReport([]); // Clears old reports
                                            setReportFilter('ThisMonth'); // Default back to month
                                        }}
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

                                <div className="secure-token-wrapper">
                                    <p className="token-label">Session Token:</p>
                                    <div className="secure-token-box">
                                    <span className="token-value" style={{ fontFamily: showToken ? 'monospace' : 'inherit' }}>
                                            {showToken ? (activeSession.sessionToken || activeSession.token) : '••••••••••••••••••••••••••••••••'}
                                        </span>
                                        
                                        <div className="token-actions">
                                            <button 
                                                type="button" 
                                                className="btn-token-action"
                                                onClick={() => setShowToken(!showToken)}
                                            >
                                                {showToken ? <EyeOff size={18} /> : <Eye size={18} />}
                                            </button>
                                            
                                            <button 
                                                type="button" 
                                                className="btn-token-action"
                                                onClick={() => {
                                                    navigator.clipboard.writeText(activeSession.sessionToken || activeSession.token);
                                                    alert("Token copied to clipboard!"); 
                                                }}
                                            >
                                                <Copy size={18} />
                                            </button>
                                        </div>
                                    </div>
                                    <p className="token-warning">Only share this token directly with students who cannot scan the QR code.</p>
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

                {/* MATRIX COURSE REPORTS SECTION */}
                {/* ENHANCED ATTENDANCE REGISTER SECTION */}
{selectedCourse && (
    <div className="admin-list-card" style={{ marginTop: '20px' }}>
        <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            flexWrap: 'wrap', 
            gap: '10px',
            marginBottom: '20px'
        }}>
            <div>
                <h4 className="form-title" style={{ margin: '0 0 5px 0' }}>
                    📊 Attendance Register: {selectedCourse.courseCode}
                </h4>
                <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                    {selectedCourse.courseName}
                </p>
            </div>
            
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <select 
                    value={reportFilter} 
                    onChange={(e) => setReportFilter(e.target.value)}
                    style={{ 
                        padding: '8px 12px', 
                        borderRadius: '6px', 
                        border: '1px solid #cbd5e1',
                        backgroundColor: 'white',
                        fontSize: '14px',
                        cursor: 'pointer',
                        outline: 'none'
                    }}
                >
                    <option value="ThisMonth">📅 This Month</option>
                    <option value="Last7Days">📆 Last 7 Days</option>
                    <option value="All">📋 All Time</option>
                </select>
                
                <button 
                    className="btn-submit" 
                    onClick={() => fetchCourseReport(selectedCourse.id)} 
                    disabled={fetchingReport} 
                    style={{ 
                        width: 'auto', 
                        padding: '8px 16px', 
                        fontSize: '14px', 
                        backgroundColor: '#0f172a',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                    }}
                >
                    {fetchingReport ? '⏳ Loading...' : '🔄 Load Register'}
                </button>
                
                <button 
                    className="btn-submit" 
                    onClick={exportReportToPDF} 
                    disabled={matrixRows.length === 0} 
                    style={{ 
                        width: 'auto', 
                        padding: '8px 16px', 
                        fontSize: '14px', 
                        backgroundColor: '#dc2626',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                    }}
                >
                    📄 Export PDF
                </button>
            </div>
        </div>

        {/* Summary Stats */}
        {courseReport.length > 0 && (
            <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', 
                gap: '15px',
                marginBottom: '20px',
                padding: '15px',
                backgroundColor: '#f8fafc',
                borderRadius: '8px'
            }}>
                <div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Total Sessions</div>
                    <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#0f172a' }}>
                        {uniqueSessions.length}
                    </div>
                </div>
                <div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Students Enrolled</div>
                    <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#0f172a' }}>
                        {matrixRows.length}
                    </div>
                </div>
                <div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Total Records</div>
                    <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#0f172a' }}>
                        {filteredReportData.length}
                    </div>
                </div>
                <div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Avg Attendance</div>
                    <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#16a34a' }}>
                        {matrixRows.length > 0 
                            ? Math.round(matrixRows.reduce((sum, s) => sum + s.percentage, 0) / matrixRows.length)
                            : 0}%
                    </div>
                </div>
            </div>
        )}

        {/* Main Table */}
        {matrixRows.length === 0 ? (
            <div className="empty-state" style={{ marginTop: '15px', padding: '40px 20px' }}>
                <span className="empty-icon"><BookOpen size={48} /></span>
                <p style={{ fontSize: '16px', marginTop: '15px' }}>
                    {fetchingReport 
                        ? 'Loading attendance data...' 
                        : 'Click "Load Register" to view attendance matrix'}
                </p>
                <p style={{ fontSize: '13px', color: '#64748b', marginTop: '8px' }}>
                    Select a time period and load the register to see detailed attendance
                </p>
            </div>
        ) : (
            <div style={{ 
                overflowX: 'auto', 
                marginTop: '15px',
                border: '1px solid #e2e8f0',
                borderRadius: '8px'
            }}>
                <table className="attendance-table" style={{ 
                    whiteSpace: 'nowrap',
                    width: '100%',
                    borderCollapse: 'separate',
                    borderSpacing: 0
                }}>
                    <thead>
                        <tr style={{ backgroundColor: '#f1f5f9' }}>
                            <th style={{ 
                                position: 'sticky', 
                                left: 0, 
                                backgroundColor: '#f1f5f9',
                                zIndex: 10,
                                minWidth: '180px',
                                textAlign: 'left',
                                padding: '12px',
                                borderBottom: '2px solid #cbd5e1'
                            }}>
                                Student Name
                            </th>
                            <th style={{ 
                                position: 'sticky', 
                                left: '180px', 
                                backgroundColor: '#f1f5f9',
                                zIndex: 10,
                                minWidth: '120px',
                                textAlign: 'left',
                                padding: '12px',
                                borderBottom: '2px solid #cbd5e1'
                            }}>
                                Student ID
                            </th>
                            
                            {uniqueSessions.map((sessionName, idx) => (
                                <th key={idx} style={{ 
                                    textAlign: 'center',
                                    padding: '12px',
                                    minWidth: '100px',
                                    borderBottom: '2px solid #cbd5e1'
                                }}>
                                    <div style={{ fontWeight: '600', marginBottom: '4px' }}>
                                        {sessionName}
                                    </div>
                                    <div style={{ 
                                        fontSize: '11px', 
                                        fontWeight: 'normal', 
                                        color: '#64748b' 
                                    }}>
                                        {sessionDetails[sessionName]}
                                    </div>
                                </th>
                            ))}
                            
                            <th style={{ 
                                textAlign: 'center', 
                                backgroundColor: '#0f172a',
                                color: 'white',
                                padding: '12px',
                                fontWeight: '600',
                                borderBottom: '2px solid #cbd5e1'
                            }}>
                                Attendance %
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {matrixRows.map((student, index) => (
                            <tr key={index} style={{ 
                                backgroundColor: index % 2 === 0 ? 'white' : '#f8fafc',
                                borderBottom: '1px solid #e2e8f0'
                            }}>
                                <td style={{ 
                                    position: 'sticky', 
                                    left: 0, 
                                    backgroundColor: index % 2 === 0 ? 'white' : '#f8fafc',
                                    zIndex: 5,
                                    fontWeight: '600',
                                    padding: '12px',
                                    borderRight: '1px solid #e2e8f0'
                                }}>
                                    {student.studentName}
                                </td>
                                <td style={{ 
                                    position: 'sticky', 
                                    left: '180px', 
                                    backgroundColor: index % 2 === 0 ? 'white' : '#f8fafc',
                                    zIndex: 5,
                                    color: '#64748b',
                                    padding: '12px',
                                    borderRight: '1px solid #e2e8f0',
                                    fontFamily: 'monospace',
                                    fontSize: '13px'
                                }}>
                                    {student.studentId}
                                </td>
                                
                                {student.sessionData.map((status, idx) => (
                                    <td key={idx} style={{ 
                                        textAlign: 'center',
                                        padding: '12px'
                                    }}>
                                        <span style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            width: '32px',
                                            height: '32px',
                                            borderRadius: '6px',
                                            fontWeight: '600',
                                            fontSize: '14px',
                                            backgroundColor: status.includes('✔') ? '#dcfce7' : '#fee2e2',
                                            color: status.includes('✔') ? '#166534' : '#991b1b'
                                        }}>
                                            {status.includes('✔') ? '✔' : '✖'}
                                        </span>
                                    </td>
                                ))}
                                
                                <td style={{ 
                                    textAlign: 'center', 
                                    fontWeight: 'bold',
                                    fontSize: '16px',
                                    padding: '12px',
                                    backgroundColor: '#f8fafc'
                                }}>
                                    <span style={{ 
                                        color: student.percentage < 50 
                                            ? '#dc2626' 
                                            : student.percentage < 75 
                                                ? '#ea580c' 
                                                : '#16a34a',
                                        padding: '4px 12px',
                                        borderRadius: '6px',
                                        backgroundColor: student.percentage < 50 
                                            ? '#fee2e2' 
                                            : student.percentage < 75 
                                                ? '#ffedd5' 
                                                : '#dcfce7'
                                    }}>
                                        {student.percentage}%
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        )}

        {/* Legend */}
        {matrixRows.length > 0 && (
            <div style={{ 
                marginTop: '15px', 
                padding: '12px', 
                backgroundColor: '#f8fafc', 
                borderRadius: '6px',
                display: 'flex',
                gap: '20px',
                fontSize: '13px',
                color: '#64748b'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ 
                        display: 'inline-block', 
                        width: '20px', 
                        height: '20px', 
                        borderRadius: '4px', 
                        backgroundColor: '#dcfce7',
                        color: '#166534',
                        textAlign: 'center',
                        lineHeight: '20px',
                        fontWeight: '600'
                    }}>✔</span>
                    Present
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ 
                        display: 'inline-block', 
                        width: '20px', 
                        height: '20px', 
                        borderRadius: '4px', 
                        backgroundColor: '#fee2e2',
                        color: '#991b1b',
                        textAlign: 'center',
                        lineHeight: '20px',
                        fontWeight: '600'
                    }}>✖</span>
                    Absent
                </div>
                <div style={{ marginLeft: 'auto', fontStyle: 'italic' }}>
                    Period: {reportFilter === 'ThisMonth' ? 'Current Month' : reportFilter === 'Last7Days' ? 'Last 7 Days' : 'All Time'}
                </div>
            </div>
        )}
    </div>
)}

            </div>
        </div>
    );
};

export default TeacherDashboard;