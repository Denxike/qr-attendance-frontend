import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Building2, UserPlus, LogOut } from 'lucide-react';
// Make sure to add basic CSS for this, or reuse your existing container classes

const SuperAdminDashboard = () => {
    const { user, logout } = useAuth();
    const token = localStorage.getItem('token');

    // State for fetching data
    const [departments, setDepartments] = useState([]);
    
    // State for Department Form
    const [deptName, setDeptName] = useState('');
    const [deptDesc, setDeptDesc] = useState('');
    const [deptMessage, setDeptMessage] = useState({ type: '', text: '' });

    // State for Admin Form
    const [adminName, setAdminName] = useState('');
    const [adminEmail, setAdminEmail] = useState('');
    const [adminPassword, setAdminPassword] = useState('');
    const [adminMessage, setAdminMessage] = useState({ type: '', text: '' });

    // Fetch existing departments when dashboard loads
    useEffect(() => {
        fetchDepartments();
    }, []);

    const fetchDepartments = async () => {
        try {
            const response = await fetch('https://qr-attendance-backend-6m6c.onrender.com/api/departments');
            const data = await response.json();
            if (Array.isArray(data)) setDepartments(data);
        } catch (error) {
            console.error('Failed to fetch departments', error);
        }
    };

    // Handle Creating a Department
    const handleCreateDepartment = async (e) => {
        e.preventDefault();
        setDeptMessage({ type: '', text: '' });

        try {
            const response = await fetch('https://qr-attendance-backend-6m6c.onrender.com/api/super-admin/departments', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}` // <--- THE VIP PASS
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
            fetchDepartments(); // Refresh the list
        } catch (error) {
            setDeptMessage({ type: 'error', text: error.message });
        }
    };

    // Handle Creating an Admin
    const handleCreateAdmin = async (e) => {
        e.preventDefault();
        setAdminMessage({ type: '', text: '' });

        try {
            const response = await fetch('https://qr-attendance-backend-6m6c.onrender.com/api/super-admin/admins', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}` // <--- THE VIP PASS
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
        <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
            
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <div>
                    <h1>👑 Super Admin Dashboard</h1>
                    <p>Welcome back, {user?.fullName}</p>
                </div>
                <button onClick={logout} style={{ padding: '0.5rem 1rem', display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }}>
                    <LogOut size={18} /> Logout
                </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                
                {/* 🏢 CREATE DEPARTMENT SECTION */}
                <div style={{ padding: '1.5rem', border: '1px solid #ccc', borderRadius: '8px' }}>
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Building2 /> Add Department</h2>
                    
                    {deptMessage.text && (
                        <div style={{ padding: '0.5rem', marginBottom: '1rem', backgroundColor: deptMessage.type === 'error' ? '#ffebee' : '#e8f5e9', color: deptMessage.type === 'error' ? '#c62828' : '#2e7d32' }}>
                            {deptMessage.text}
                        </div>
                    )}

                    <form onSubmit={handleCreateDepartment} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div>
                            <label>Department Name</label>
                            <input 
                                type="text" 
                                value={deptName} 
                                onChange={(e) => setDeptName(e.target.value)} 
                                required 
                                style={{ width: '100%', padding: '0.5rem' }} 
                                placeholder="e.g., Computer Science"
                            />
                        </div>
                        <div>
                            <label>Description</label>
                            <textarea 
                                value={deptDesc} 
                                onChange={(e) => setDeptDesc(e.target.value)} 
                                style={{ width: '100%', padding: '0.5rem' }} 
                                placeholder="Brief description of the department"
                            />
                        </div>
                        <button type="submit" style={{ padding: '0.5rem', cursor: 'pointer' }}>Create Department</button>
                    </form>

                    {/* Quick List of existing departments */}
                    <div style={{ marginTop: '2rem' }}>
                        <h3>Current Departments</h3>
                        <ul style={{ paddingLeft: '1.5rem' }}>
                            {departments.map(dept => (
                                <li key={dept.id}>{dept.departmentName}</li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* 👨‍💼 CREATE ADMIN SECTION */}
                <div style={{ padding: '1.5rem', border: '1px solid #ccc', borderRadius: '8px' }}>
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><UserPlus /> Add Department Admin (CoD)</h2>
                    
                    {adminMessage.text && (
                        <div style={{ padding: '0.5rem', marginBottom: '1rem', backgroundColor: adminMessage.type === 'error' ? '#ffebee' : '#e8f5e9', color: adminMessage.type === 'error' ? '#c62828' : '#2e7d32' }}>
                            {adminMessage.text}
                        </div>
                    )}

                    <form onSubmit={handleCreateAdmin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div>
                            <label>Full Name</label>
                            <input 
                                type="text" 
                                value={adminName} 
                                onChange={(e) => setAdminName(e.target.value)} 
                                required 
                                style={{ width: '100%', padding: '0.5rem' }} 
                                placeholder="e.g., Dr. Jane Doe"
                            />
                        </div>
                        <div>
                            <label>Email Address</label>
                            <input 
                                type="email" 
                                value={adminEmail} 
                                onChange={(e) => setAdminEmail(e.target.value)} 
                                required 
                                style={{ width: '100%', padding: '0.5rem' }} 
                                placeholder="jane.doe@university.edu"
                            />
                        </div>
                        <div>
                            <label>Temporary Password</label>
                            <input 
                                type="password" 
                                value={adminPassword} 
                                onChange={(e) => setAdminPassword(e.target.value)} 
                                required 
                                style={{ width: '100%', padding: '0.5rem' }} 
                            />
                        </div>
                        <button type="submit" style={{ padding: '0.5rem', cursor: 'pointer' }}>Create Admin Account</button>
                    </form>
                </div>

            </div>
        </div>
    );
};

export default SuperAdminDashboard;