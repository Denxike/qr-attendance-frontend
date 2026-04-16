import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Eye, EyeClosed } from 'lucide-react';
import '../css/Register.css';

const Register = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  
  const [userType, setUserType] = useState('student');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    departmentId: '',
    phoneNumber: '',
    studentId: '',
    employeeId: '',
    yearOfStudy: ''
  });

  const [passwordValidation, setPasswordValidation] = useState({
    minLength: false,
    hasUpperCase: false,
    hasNumber: false,
    hasSpecialChar: false
  });

  const [passwordsMatch, setPasswordsMatch] = useState(true);

  // Fetch departments on component mount
  useEffect(() => {
    fetchDepartments();
  }, []);

  const fetchDepartments = async () => {
    try {
      const response = await fetch('https://qr-attendance-backend-6m6c.onrender.com/api/departments');
      const data = await response.json();
      
      // Log to see what the backend is actually returning
      console.log("API Response for Departments:", data); 

      // Safely set the state based on the data shape
      if (Array.isArray(data)) {
          setDepartments(data);
      } else if (data && Array.isArray(data.content)) {
          setDepartments(data.content); // Common for Spring Boot Pageable
      } else if (data && Array.isArray(data.data)) {
          setDepartments(data.data); // Common for custom response wrappers
      } else {
          console.warn("Expected an array of departments, but got:", data);
          setDepartments([]); 
      }
      
    } catch (error) {
      console.error('Error fetching departments:', error);
      setDepartments([]); // Ensure it stays an array on network failure
    }
  };

  const validatePassword = (password) => {
    const validation = {
      minLength: password.length >= 8,
      hasUpperCase: /[A-Z]/.test(password),
      hasNumber: /[0-9]/.test(password),
      hasSpecialChar: /[!@#$%^&*(),.?":{}|<>]/.test(password)
    };
    setPasswordValidation(validation);
    return Object.values(validation).every(Boolean);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    if (name === 'password') {
      validatePassword(value);
      setPasswordsMatch(value === formData.confirmPassword || formData.confirmPassword === '');
    }

    if (name === 'confirmPassword') {
      setPasswordsMatch(value === formData.password);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!validatePassword(formData.password)) {
      setError('Password does not meet requirements');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);

    try {
      const registrationData = {
        fullName: formData.fullName,
        email: formData.email,
        password: formData.password,
        departmentId: parseInt(formData.departmentId),
        phoneNumber: formData.phoneNumber,
        ...(userType === 'student' 
          ? { 
              studentId: formData.studentId,
              yearOfStudy: parseInt(formData.yearOfStudy)
            }
          : { 
              employeeId: formData.employeeId 
            }
        )
      };

      await register(registrationData, userType);
      
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const isFormValid = () => {
    const baseValid = formData.fullName && 
                     formData.email && 
                     formData.password && 
                     formData.confirmPassword &&
                     formData.departmentId && 
                     formData.phoneNumber &&
                     passwordsMatch &&
                     Object.values(passwordValidation).every(Boolean);

    if (userType === 'student') {
      return baseValid && formData.studentId && formData.yearOfStudy;
    }
    return baseValid && formData.employeeId;
  };

  return (
    <div className="register-container">
      <div className="register-card">
        <h2>📝 Register</h2>
        
        {error && <div className="error-message">{error}</div>}
{/* 
        <div className="user-type-selector">
          <button
            type="button"
            className={userType === 'student' ? 'active' : ''}
            onClick={() => setUserType('student')}
          >
            👨‍🎓 Student
          </button>
          <button
            type="button"
            className={userType === 'teacher' ? 'active' : ''}
            onClick={() => setUserType('teacher')}
          >
            👨‍🏫 Teacher
          </button>
        </div> */}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Full Name *</label>
            <input
              type="text"
              name="fullName"
              value={formData.fullName}
              onChange={handleChange}
              placeholder="Enter your full name"
              required
            />
          </div>

          <div className="form-group">
            <label>Email *</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Enter your email"
              required
            />
          </div>

          <div className="form-group">
            <label>Password *</label>
            <div className="password-input-wrapper">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter your password"
                required
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeClosed size={20} /> : <Eye size={20} />}
              </button>
            </div>
            
            <div className="password-requirements">
              <div className={passwordValidation.minLength ? 'valid' : 'invalid'}>
                {passwordValidation.minLength ? '✓' : '✗'} At least 8 characters
              </div>
              <div className={passwordValidation.hasUpperCase ? 'valid' : 'invalid'}>
                {passwordValidation.hasUpperCase ? '✓' : '✗'} One uppercase letter
              </div>
              <div className={passwordValidation.hasNumber ? 'valid' : 'invalid'}>
                {passwordValidation.hasNumber ? '✓' : '✗'} One number
              </div>
              <div className={passwordValidation.hasSpecialChar ? 'valid' : 'invalid'}>
                {passwordValidation.hasSpecialChar ? '✓' : '✗'} One special character (!@#$%^&*)
              </div>
            </div>
          </div>

          <div className="form-group">
            <label>Confirm Password *</label>
            <div className="password-input-wrapper">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter your password"
                required
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                {showConfirmPassword ? <EyeClosed size={20} /> : <Eye size={20} />}
              </button>
            </div>
            {formData.confirmPassword && (
              <div className={`password-match ${passwordsMatch ? 'valid' : 'invalid'}`}>
                {passwordsMatch ? '✓ Passwords match' : '✗ Passwords do not match'}
              </div>
            )}
          </div>

          <div className="form-group">
            <label>Department *</label>
            <select
              name="departmentId"
              value={formData.departmentId}
              onChange={handleChange}
              required
            >
              <option value="">Select Department</option>
              {/* Safely check if departments is an array before mapping */}
              {Array.isArray(departments) && departments.map(dept => (
                <option key={dept.id} value={dept.id}>
                  {dept.departmentName}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Phone Number *</label>
            <input
              type="tel"
              name="phoneNumber"
              value={formData.phoneNumber}
              onChange={handleChange}
              placeholder="e.g., 0712345678"
              required
            />
          </div>

          {userType === 'student' ? (
            <>
              <div className="form-group">
                <label>Student ID *</label>
                <input
                  type="text"
                  name="studentId"
                  value={formData.studentId}
                  onChange={handleChange}
                  placeholder="e.g., CS22/00001/22"
                  required
                />
              </div>

              <div className="form-group">
                <label>Year of Study *</label>
                <select
                  name="yearOfStudy"
                  value={formData.yearOfStudy}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Year</option>
                  <option value="1">Year 1</option>
                  <option value="2">Year 2</option>
                  <option value="3">Year 3</option>
                  <option value="4">Year 4</option>
                </select>
              </div>
            </>
          ) : (
            <div className="form-group">
              <label>Employee ID *</label>
              <input
                type="text"
                name="employeeId"
                value={formData.employeeId}
                onChange={handleChange}
                placeholder="e.g., EMP001"
                required
              />
            </div>
          )}

          <button 
            type="submit" 
            className={`register-button ${loading ? 'loading' : ''}`}
            disabled={loading || !isFormValid()}
          >
            {loading ? 'Registering...' : 'Register'}
          </button>
        </form>

        <div className="login-link">
          Already have an account? <Link to="/login">Login here</Link>
        </div>
      </div>
    </div>
  );
};

export default Register;