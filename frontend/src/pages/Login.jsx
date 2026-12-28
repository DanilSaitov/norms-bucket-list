import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api';
import { useSession } from '../session';
import logo from '../assets/homepage/charlotteLogoWhite.png';
import './Auth.css';

function Login() {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { signedIn } = useSession();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.post('/auth/login', formData);

      // The login response has no avatar, so the session reads the full user.
      const user = await signedIn();
      navigate(user?.role === 'admin' ? '/admin' : '/home');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
      console.error('Login error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth">
      <Link to="/" className="auth-brand">
        <span className="auth-brand-mark"><img src={logo} alt="" /></span>
        Norm&apos;s Bucket List
      </Link>
      <h1>Log in</h1>

      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          UNCC email
          <input
            type="email"
            name="email"
            inputMode="email"
            autoComplete="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="norm@charlotte.edu"
            required
          />
        </label>

        <label className="field">
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={formData.password}
            onChange={handleChange}
            required
          />
        </label>

        {error && <p className="form-error" role="alert">{error}</p>}

        <button type="submit" disabled={loading} className="button">
          {loading ? 'Logging in...' : 'Log in'}
        </button>
      </form>

      <p className="auth-switch">
        No account yet? <Link to="/signup">Sign up</Link>
      </p>
    </main>
  );
}

export default Login;
