// Login Page Component
// Allows existing users to authenticate with email and password

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api';
import { useSession } from '../session';
import './Auth.css';

function Login() {
  // State for form inputs
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  
  // State for error/success messages
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  // React Router navigation
  const navigate = useNavigate();
  const { refresh } = useSession();

  // Handle input changes
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault(); // Prevent page reload
    setError('');
    setLoading(true);

    try {
      // Call login API
      await api.post('/auth/login', formData);

      // The login response has no avatar, so the session reads the full user.
      const user = await refresh();
      navigate(user?.role === 'admin' ? '/admin' : '/home');

    } catch (err) {
      // Display error message from server
      setError(err.response?.data?.error || 'Login failed. Please try again.');
      console.error('Login error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>Norm's Bucketlist</h1>
        <h2>Login</h2>
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">UNCC Email</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="norm@charlotte.edu"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Enter your password"
              required
            />
          </div>

          {error && <div className="error-message">{error}</div>}

          <button type="submit" disabled={loading} className="submit-btn">
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <p className="auth-switch">
          Don't have an account? <Link to="/signup">Sign up here</Link>
        </p>
      </div>
    </div>
  );
}

export default Login;
