import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api';
import { useSession } from '../session';
import logo from '../assets/homepage/charlotteLogoWhite.png';
import './Auth.css';

function Signup() {
  const [formData, setFormData] = useState({
    username: '',
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    confirmPassword: '',
    graduation_year: ''
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { signedIn } = useSession();
  const currentYear = new Date().getFullYear();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    if (!formData.email.toLowerCase().endsWith('@charlotte.edu')) {
      setError('Only UNCC emails (@charlotte.edu) are allowed');
      return;
    }

    const gradYear = parseInt(formData.graduation_year);
    if (gradYear < currentYear || gradYear > currentYear + 10) {
      setError('Please enter a valid graduation year');
      return;
    }

    setLoading(true);

    try {
      const { confirmPassword: _confirmPassword, ...signupData } = formData;
      await api.post('/auth/signup', signupData);
      await signedIn();
      navigate('/home');
    } catch (err) {
      setError(err.response?.data?.error || 'Signup failed. Please try again.');
      console.error('Signup error:', err);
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
      <h1>Sign up</h1>

      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          First name
          <input
            type="text"
            name="first_name"
            autoComplete="given-name"
            value={formData.first_name}
            onChange={handleChange}
            maxLength="32"
            required
          />
        </label>

        <label className="field">
          Last name
          <input
            type="text"
            name="last_name"
            autoComplete="family-name"
            value={formData.last_name}
            onChange={handleChange}
            maxLength="32"
            required
          />
        </label>

        <label className="field">
          Username
          <input
            type="text"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            value={formData.username}
            onChange={handleChange}
            maxLength="15"
            required
          />
        </label>

        <label className="field">
          UNCC email
          <input
            type="email"
            name="email"
            inputMode="email"
            autoComplete="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="yourname@charlotte.edu"
            required
          />
        </label>

        <label className="field">
          Graduation year
          <input
            type="number"
            name="graduation_year"
            inputMode="numeric"
            value={formData.graduation_year}
            onChange={handleChange}
            min={currentYear}
            max={currentYear + 10}
            required
          />
        </label>

        <label className="field">
          Password
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            value={formData.password}
            onChange={handleChange}
            placeholder="At least 8 characters"
            minLength="8"
            required
          />
        </label>

        <label className="field">
          Confirm password
          <input
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            value={formData.confirmPassword}
            onChange={handleChange}
            required
          />
        </label>

        {error && <p className="form-error" role="alert">{error}</p>}

        <button type="submit" disabled={loading} className="button">
          {loading ? 'Signing up...' : 'Sign up'}
        </button>
      </form>

      <p className="auth-switch">
        Already signed up? <Link to="/login">Log in</Link>
      </p>
    </main>
  );
}

export default Signup;
