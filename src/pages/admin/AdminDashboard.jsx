import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import Navbar from '../../components/Navbar';
import '../../css/AdminDashboard.css'; // Your beautiful CSS!
import { BookOpen, Cog, GraduationCap, Presentation } from 'lucide-react';

const AdminDashboard = () => {
    const { user, logout } = useAuth();
    const token = localStorage.getItem('token');

    const [activeTab, setActiveTab] = useState('courses');

    // Data States
    const [courses, setCourses] = useState([]);
    const [teachers, setTeachers] = useState([]);
    const [departments, setDepartments] = useState([]); // Needed for dropdowns
    const [loading, setLoading] = useState(true);

    // Form States
    const [courseForm, setCourseForm] = useState({
        courseCode: '', courseName: '', description: '',
        credits: '', semester: '', departmentId: '',
        teacherId:''
    });
    const [courseLoading, setCourseLoading] = useState(false);

    const [teacherForm, setTeacherForm] = useState({
        fullName: '', email: '', password: '', employeeId: '', phoneNumber: '', departmentId: ''
    });
    const [teacherLoading, setTeacherLoading] = useState(false);

    // Alert State
    const [alert, setAlert] = useState(null);

    const showAlert = (type, message) => {
        setAlert({ type, message });
        setTimeout(() => setAlert(null), 4000);
    };

    // Fetch Initial Data
    const fetchAll = useCallback(async () => {
        setLoading(true);
        try {
            const headers = { 'Authorization': `Bearer ${token}` };

            // Run fetches in parallel
            const [courseRes, teacherRes, deptRes] = await Promise.all([
                fetch('https://qr-attendance-backend-6m6c.onrender.com/api/admin/courses', { headers }),
                fetch('https://qr-attendance-backend-6m6c.onrender.com/api/admin/teachers', { headers }),
                fetch('https://qr-attendance-backend-6m6c.onrender.com/api/departments') // Public endpoint
            ]);

            if (courseRes.ok) setCourses(await courseRes.json());
            if (teacherRes.ok) setTeachers(await teacherRes.json());
            if (deptRes.ok) setDepartments(await deptRes.json());

        } catch (error) {
            console.error('Failed to load data:', error);
            showAlert('error', 'Failed to load dashboard data');
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => { fetchAll(); }, [fetchAll]);

    // ---- Handlers ----

    const handleCreateCourse = async (e) => {
        e.preventDefault();
        setCourseLoading(true);
        try {
            const response = await fetch('https://qr-attendance-backend-6m6c.onrender.com/api/admin/courses', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({
                    ...courseForm,
                    credits: parseInt(courseForm.credits),
                    department: { id: parseInt(courseForm.departmentId) },
                    teacher: { id: parseInt(courseForm.teacherId) }
                })
            });

            if (!response.ok) throw new Error('Failed to create course');

            setCourseForm({ courseCode: '', courseName: '', description: '', credits: '', semester: '', departmentId: '',teacherId: '' });
            await fetchAll();
            showAlert('success', `Course "${courseForm.courseCode}" created!`);
        } catch (error) {
            showAlert('error', error.message);
        } finally {
            setCourseLoading(false);
        }
    };

    const handleCreateTeacher = async (e) => {
        e.preventDefault();
        setTeacherLoading(true);
        try {
            const response = await fetch('https://qr-attendance-backend-6m6c.onrender.com/api/admin/teachers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify(teacherForm)
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Failed to onboard teacher');

            setTeacherForm({ fullName: '', email: '', password: '', employeeId: '', phoneNumber: '', departmentId: '' });
            await fetchAll();
            showAlert('success', 'Teacher onboarded successfully!');
        } catch (error) {
            showAlert('error', error.message);
        } finally {
            setTeacherLoading(false);
        }
    };

    const tabs = [
        { id: 'courses', label: <><BookOpen size={18}/> Courses</>, count: courses.length },
        { id: 'teachers', label: <><Presentation size={18}/> Lecturers</>, count: teachers.length }
    ];

    return (
        <div className="dashboard">
            <Navbar />
            <div className="dashboard-content">

                <div className="dashboard-welcome" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h2>Admin Dashboard <Cog size={24}/></h2>
                        <p>Manage department courses and faculty members (CoD Level)</p>
                    </div>
                    {/* <button onClick={logout} className="btn-delete" style={{width: 'auto', padding: '0 15px'}}>Logout</button> */}
                </div>

                {alert && (
                    <div className={`admin-alert admin-alert-${alert.type}`}>
                        {alert.type === 'success' ? '✅' : '⚠️'} {alert.message}
                    </div>
                )}

                <div className="stats-row">
                    <div className="stat-card">
                        <div className="stat-icon green"><BookOpen /></div>
                        <div className="stat-info">
                            <div className="stat-value">{courses.length}</div>
                            <div className="stat-label">Total Courses</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon purple"><Presentation /></div>
                        <div className="stat-info">
                            <div className="stat-value">{teachers.length}</div>
                            <div className="stat-label">Total Faculty</div>
                        </div>
                    </div>
                </div>

                <div className="tabs-container">
                    <div className="tabs-header">
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                                onClick={() => setActiveTab(tab.id)}
                            >
                                {tab.label}
                                {tab.count !== null && <span className="tab-badge">{tab.count}</span>}
                            </button>
                        ))}
                    </div>

                    {/* TAB: COURSES */}
                    {activeTab === 'courses' && (
                        <div className="tab-content">
                            <div className="admin-two-col">
                                <div className="admin-form-card">
                                    <h4 className="form-title">➕ Add Course</h4>
                                    <form onSubmit={handleCreateCourse}>
                                        <div className="form-row-two">
                                            <div className="form-group">
                                                <label>Course Code</label>
                                                <input type="text" placeholder="e.g. COMP341" value={courseForm.courseCode} onChange={e => setCourseForm(p => ({ ...p, courseCode: e.target.value }))} required />
                                            </div>
                                            <div className="form-group">
                                                <label>Credits</label>
                                                <input type="number" placeholder="e.g. 3" value={courseForm.credits} onChange={e => setCourseForm(p => ({ ...p, credits: e.target.value }))} required />
                                            </div>
                                        </div>
                                        <div className="form-group">
                                            <label>Course Name</label>
                                            <input type="text" placeholder="e.g. Database Systems" value={courseForm.courseName} onChange={e => setCourseForm(p => ({ ...p, courseName: e.target.value }))} required />
                                        </div>
                                        <div className="form-group">
                                            <label>Department</label>
                                            <select value={courseForm.departmentId} onChange={e => setCourseForm(p => ({ ...p, departmentId: e.target.value }))} required>
                                                <option value="">Select Department</option>
                                                {departments.map(d => <option key={d.id} value={d.id}>{d.departmentName}</option>)}
                                            </select>
                                        </div>
                                        <div className="form-group">
    <label>Assign Lecturer</label>
    <select value={courseForm.teacherId} onChange={e => setCourseForm(p => ({ ...p, teacherId: e.target.value }))} required>
        <option value="">Select a Lecturer</option>
        {teachers.map(t => (
            <option key={t.id} value={t.id}>
                {t.user?.fullName || 'Unnamed'} (ID: {t.employeeId})
            </option>
        ))}
    </select>
</div>
                                        <button type="submit" className="btn-admin-submit" disabled={courseLoading}>
                                            {courseLoading ? 'Creating...' : '+ Create Course'}
                                        </button>
                                    </form>
                                </div>

                                <div className="admin-list-card">
                                    <h4 className="form-title">📚 All Courses</h4>
                                    {loading ? <div className="loading-spinner">Loading...</div> : 
                                     courses.length === 0 ? <p>No courses yet</p> : (
                                        <div className="admin-items-list">
                                            {courses.map(course => (
                                                <div key={course.id} className="admin-item">
                                                    <div className="admin-item-info">
                                                        <div className="admin-item-name"><span className="course-code" style={{fontWeight: 'bold', color: '#012F63'}}>{course.courseCode}</span> {course.courseName}</div>
                                                        <div className="admin-item-meta">
    👨‍🏫 {course.teacher?.user?.fullName || 'Unassigned'}
    {' · '}
    🏛 {course.department?.departmentName || 'N/A'}
</div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* TAB: TEACHERS */}
                    {activeTab === 'teachers' && (
                        <div className="tab-content">
                            <div className="admin-two-col">
                                
                                {/* Form: Add Teacher */}
                                <div className="admin-form-card">
                                    <h4 className="form-title">➕ Onboard New Faculty</h4>
                                    <form onSubmit={handleCreateTeacher}>
                                        <div className="form-group">
                                            <label>Full Name</label>
                                            <input type="text" placeholder="e.g. Dr. Alan Turing" value={teacherForm.fullName} onChange={e => setTeacherForm(p => ({ ...p, fullName: e.target.value }))} required />
                                        </div>
                                        <div className="form-row-two">
                                            <div className="form-group">
                                                <label>Email</label>
                                                <input type="email" placeholder="Email" value={teacherForm.email} onChange={e => setTeacherForm(p => ({ ...p, email: e.target.value }))} required />
                                            </div>
                                            <div className="form-group">
                                                <label>Temporary Password</label>
                                                <input type="password" placeholder="Password" value={teacherForm.password} onChange={e => setTeacherForm(p => ({ ...p, password: e.target.value }))} required />
                                            </div>
                                        </div>
                                        <div className="form-row-two">
                                            <div className="form-group">
                                                <label>Employee ID</label>
                                                <input type="text" placeholder="EMP-001" value={teacherForm.employeeId} onChange={e => setTeacherForm(p => ({ ...p, employeeId: e.target.value }))} required />
                                            </div>
                                            <div className="form-group">
                                                <label>Phone Number</label>
                                                <input type="text" placeholder="0700..." value={teacherForm.phoneNumber} onChange={e => setTeacherForm(p => ({ ...p, phoneNumber: e.target.value }))} required />
                                            </div>
                                        </div>
                                        <div className="form-group">
                                            <label>Department</label>
                                            <select value={teacherForm.departmentId} onChange={e => setTeacherForm(p => ({ ...p, departmentId: e.target.value }))} required>
                                                <option value="">Select Department</option>
                                                {departments.map(d => <option key={d.id} value={d.id}>{d.departmentName}</option>)}
                                            </select>
                                        </div>
                                        <button type="submit" className="btn-admin-submit" disabled={teacherLoading}>
                                            {teacherLoading ? 'Creating...' : '+ Onboard Teacher'}
                                        </button>
                                    </form>
                                </div>

                                <div className="admin-list-card">
                                    <h4 className="form-title"><Presentation size={18} style={{marginRight:'8px'}}/> Active Faculty</h4>
                                    {loading ? <div className="loading-spinner">Loading...</div> : 
                                     teachers.length === 0 ? <p>No teachers yet</p> : (
                                        <div className="admin-items-list">
                                            {teachers.map(teacher => (
                                                <div key={teacher.id} className="admin-item">
                                                    <div className="admin-item-info">
                                                        <div className="admin-item-name">{teacher.user?.fullName || 'Faculty Member'}</div>
                                                        <div className="admin-item-meta">
    ID: {teacher.employeeId} | {teacher.phoneNumber} | 🏛 {teacher.department?.departmentName || 'N/A'}
</div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;