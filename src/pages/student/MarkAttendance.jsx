import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { studentAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Navbar from '../../components/Navbar';
import { QrCode, CheckCircle2, AlertCircle, Info, Camera, ScanLine, Pointer } from 'lucide-react';
import '../../css/MarkAttendance.css'; // 👈 Using the new isolated CSS

const MarkAttendance = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [token, setToken] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    useEffect(() => {
        const urlToken = searchParams.get('token');
        if (urlToken) {
            setToken(urlToken);
            handleSubmit(null, urlToken);
        }
    }, [searchParams]);

    const handleSubmit = async (e, qrToken = null) => {
        if (e) e.preventDefault();
        
        const tokenToSubmit = qrToken || token;
        
        if (!tokenToSubmit) {
            setMessage({ type: 'error', text: 'Please enter a QR token to proceed.' });
            return;
        }

        setLoading(true);
        setMessage({ type: '', text: '' });

        try {
            const requestData = {
                studentId: Number(user.studentId), 
                qrToken: String(tokenToSubmit)     
            };
            
            await studentAPI.markAttendance(requestData);

            setMessage({ 
                type: 'success', 
                text: 'Attendance marked successfully! Redirecting to dashboard...' 
            });
            
            setToken('');

            setTimeout(() => {
                navigate('/student-dashboard');
            }, 2000);

        } catch (error){
            console.error('❌ Mark attendance error:', error);
            
            let errorMessage = 'Failed to mark attendance. Please try again.';
            
            if (error.response?.status === 400) {
                errorMessage = 'Invalid request. Please check the QR code and try again.';
            } else if (error.response?.status === 401) {
                errorMessage = 'Session expired. Please login again.';
            } else if (error.response?.status === 404) {
                errorMessage = 'QR code not found or expired.';
            } else if (error.response?.data?.message) {
                errorMessage = error.response.data.message;
            }
            
            setMessage({ type: 'error', text: errorMessage });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="student-dashboard">
            <Navbar />
            
            <div className="ma-wrapper">
                <div className="ma-container">
                    
                    {/* Header */}
                    <div className="ma-header">
                        <h1><QrCode size={28} color="#2563eb" /> Scan QR Code</h1>
                        <p>Register your presence for this session</p>
                    </div>

                    {/* Main Interaction Card */}
                    <div className="ma-card">
                        
                        {/* Dynamic Alert Messages */}
                        {message.text && (
                            <div className={`ma-alert ${message.type}`}>
                                <div className="ma-alert-icon">
                                    {message.type === 'success' 
                                        ? <CheckCircle2 size={20} /> 
                                        : <AlertCircle size={20} />}
                                </div>
                                <div>{message.text}</div>
                            </div>
                        )}

                        {/* Manual Entry Form */}
                        <form onSubmit={handleSubmit}>
                            <div className="ma-input-group">
                                <input
                                    type="text"
                                    className="ma-input"
                                    placeholder="Enter manual token..."
                                    value={token}
                                    onChange={(e) => setToken(e.target.value)}
                                    disabled={loading || message.type === 'success'}
                                />
                            </div>

                            <button 
                                type="submit" 
                                className="btn-ma-submit"
                                disabled={loading || !token || message.type === 'success'}
                            >
                                {loading ? (
                                    'Verifying...'
                                ) : (
                                    <>
                                        <ScanLine size={20} />
                                        Mark Attendance
                                    </>
                                )}
                            </button>
                        </form>
                    </div>

                    {/* How-To Guide */}
                    <div className="ma-instructions">
                        <h3><Info size={18} /> How to mark attendance</h3>
                        <ul className="ma-instructions-list">
                            <li className="ma-step">
                                <div className="ma-step-icon"><Camera size={16} /></div>
                                <span>Open your phone's camera and point it at the teacher's screen.</span>
                            </li>
                            <li className="ma-step">
                                <div className="ma-step-icon"><Pointer size={16} /></div>
                                <span>Tap the notification banner that appears on your screen.</span>
                            </li>
                            <li className="ma-step">
                                <div className="ma-step-icon"><CheckCircle2 size={16} /></div>
                                <span>Wait for the success message. Your attendance is saved!</span>
                            </li>
                        </ul>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default MarkAttendance;
