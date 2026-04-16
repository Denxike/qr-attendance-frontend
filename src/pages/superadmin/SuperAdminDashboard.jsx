import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Building2, UserPlus, LogOut, ShieldCheck, User } from 'lucide-react';
import '../../css/SuperAdminDashboard.css'; 

const SuperAdminDashboard = () => {
    const { user, logout } = useAuth();
    const token = localStorage.getItem('token');

    const [departments, setDepartments] = useState([]);
    const [deptName, setDeptName] = useState('');
    const [deptDesc, setDeptDesc] = useState('');
    const [deptMessage, setDeptMessage] = useState({ type: '', text: '' });

    const [adminName, setAdminName] = useState('');
    const [adminEmail, setAdminEmail] = useState('');
    const [adminPassword, setAdminPassword] = useState('');
    const [adminMessage, setAdminMessage] = useState({ type: '', text: '' });

    useEffect(() => {
        fetchDepartments();
    }, []);

    const fetchDepartments = async () => {
        try {
            // Updated to localhost for testing!
            const response = await fetch('http://localhost:8080/api/departments');
            const data = await response.json();
            if (Array.isArray(data)) setDepartments(data);
        } catch (error) {
            console.error('Failed to fetch departments', error);
        }
    };

    const handleCreateDepartment = async (e) => {
        e.preventDefault();
        setDeptMessage({ type: '', text: '' });

        try {
            const response = await fetch('http://localhost:8080/api/super-admin/departments', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ 
                    departmentName: deptName, 
                    description: deptDesc 
                })
            });

            if (!response.ok) throw new Error('Failed to create department');

            setDeptMessage({ type: 'success', text: 'Department created successfully!' });
            setDeptName('');
            setDeptDesc('');
            fetchDepartments(); 
        } catch (error) {
            setDeptMessage({ type: 'error', text: error.message });
        }
    };

    const handleCreateAdmin = async (e) => {
        e.preventDefault();
        setAdminMessage({ type: '', text: '' });

        try {
            const response = await fetch('http://localhost:8080/api/super-admin/admins', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ 
                    fullName: adminName, 
                    email: adminEmail,
                    password: adminPassword
                })
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Failed to create admin');

            setAdminMessage({ type: 'success', text: 'Admin created successfully!' });
            setAdminName('');
            setAdminEmail('');
            setAdminPassword('');
        } catch (error) {
            setAdminMessage({ type: 'error', text: error.message });
        }
    };

    return (
        <div className="dashboard-container">
            
           {/* Header */}
            <div className="sa-header">
                <div className="sa-header-title">
                    <h1>
                        <div className="sa-icon-wrapper">
                            <ShieldCheck size={28} />
                        </div>
                        Super Admin Dashboard
                    </h1>
                    <p>Manage system departments and access control</p>
                </div>
                
                <div className="sa-header-actions">
                    <div className="sa-user-badge">
                        <User size={16} />
                        <span>Welcome back, <strong>{user?.fullName || 'Super Admin'}</strong></span>
                    </div>
                    <button onClick={logout} className="btn-sa-logout">
                        <LogOut size={16} /> <span>Logout</span>
                    </button>
                </div>
            </div>

            <div className="admin-two-col">
                
                {/* 🏢 CREATE DEPARTMENT SECTION */}
                <div className="admin-form-card">
                    <h2 className="form-title"><Building2 size={20} /> Add Department</h2>
                    
                    {deptMessage.text && (
                        <div className={`alert-message ${deptMessage.type}`}>
                            {deptMessage.text}
                        </div>
                    )}

                    <form onSubmit={handleCreateDepartment}>
                        <div className="form-group">
                            <label>Department Name</label>
                            <input 
                                type="text" 
                                value={deptName} 
                                onChange={(e) => setDeptName(e.target.value)} 
                                required 
                                placeholder="e.g., Computer Science"
                            />
                        </div>
                        <div className="form-group">
                            <label>Description</label>
                            <input 
                                type="text"
                                value={deptDesc} 
                                onChange={(e) => setDeptDesc(e.target.value)} 
                                placeholder="Brief description of the department"
                            />
                        </div>
                        <button type="submit" className="btn-admin-submit">Create Department</button>
                    </form>

                    {/* Quick List of existing departments */}
                    <div style={{ marginTop: '2rem' }}>
                        <h3 style={{ fontSize: '1rem', color: '#64748b', marginBottom: '1rem' }}>Current Departments</h3>
                        <div className="admin-items-list">
                            {departments.map(dept => (
                                <div key={dept.id} className="admin-item">
                                    <strong>{dept.departmentName}</strong>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* 👨‍💼 CREATE ADMIN SECTION */}
                <div className="admin-form-card">
                    <h2 className="form-title"><UserPlus size={20} /> Add Department Admin</h2>
                    
                    {adminMessage.text && (
                        <div className={`alert-message ${adminMessage.type}`}>
                            {adminMessage.text}
                        </div>
                    )}

                    <form onSubmit={handleCreateAdmin}>
                        <div className="form-group">
                            <label>Full Name</label>
                            <input 
                                type="text" 
                                value={adminName} 
                                onChange={(e) => setAdminName(e.target.value)} 
                                required 
                                placeholder="e.g., Dr. Jane Doe"
                            />
                        </div>
                        <div className="form-group">
                            <label>Email Address</label>
                            <input 
                                type="email" 
                                value={adminEmail} 
                                onChange={(e) => setAdminEmail(e.target.value)} 
                                required 
                                placeholder="jane.doe@university.edu"
                            />
                        </div>
                        <div className="form-group">
                            <label>Temporary Password</label>
                            <input 
                                type="password" 
                                value={adminPassword} 
                                onChange={(e) => setAdminPassword(e.target.value)} 
                                required 
                                placeholder="Assign a starting password"
                            />
                        </div>
                        <button type="submit" className="btn-admin-submit">Create Admin Account</button>
                    </form>
                </div>

            </div>
        </div>
    );
};

export default SuperAdminDashboard;