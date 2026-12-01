import { useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import api from "../api";
import LoginNotif from './ErrorNotif';

interface LoginFormProps {
    onSwitchToRegister: () => void;
}

function LoginForm({ onSwitchToRegister }: LoginFormProps) {
    // arguments
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errorMessage, setErrorMessage] = useState('');

    const navigate = useNavigate();
    const location = useLocation();

    const handleForm = async (e: any) => {
        e.preventDefault();

        try {
            setErrorMessage('');
            await api.get('/api/auth/csrf');

            const response = await api.post('/api/auth/login', { email, password });
            console.log('Authentication successful', response.data);
            const from = location.state?.from;
            const destination = typeof from === 'string' && (from === '/groups' || from.startsWith('/groups/'))
                ? from
                : '/groups';
            navigate(destination, { replace: true });
        } catch (error: any) {
            console.error('Authentication failed', error);
            const msg = error.response?.data?.message || "Login failed. Check your email and password."
            setErrorMessage(msg);
        }
    };

    return (
        <div className="login-container card border border-secondary text-white mb-3 shadow-lg p-3 p-md-4" style={{ backgroundColor: '#342835' }}>
            <h2 className="text-center mb-3">Login</h2>
            <form className="login-form" onSubmit={handleForm}>
                <div className="form-group mb-3">
                    <label htmlFor="email" className="form-label">Email or Username:</label>
                    <input
                        type="text"
                        id="email"
                        required
                        autoComplete="email"
                        className="form-control"
                        value={email}
                        placeholder='email or username'
                        onChange={(e) => setEmail(e.target.value)}
                    />
                </div>

                <div className="form-group mb-3">
                    <label htmlFor="password" className="form-label">Password:</label>
                    <input
                        type="password"
                        id="password"
                        required
                        autoComplete="current-password"
                        className="form-control"
                        value={password}
                        placeholder='password'
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </div>
                <div className="d-grid mt-3 mb-3">
                    <button type="submit" className="btn btn-secondary touch-target-btn">
                        Log In
                    </button>
                </div>
                <p className="text-center mb-0">
                    Don't have an account?{' '}
                    <button type="button" onClick={onSwitchToRegister} className="btn btn-link text-white touch-target-btn p-1">
                        Sign up
                    </button>
                </p>
                {errorMessage && <div className="mt-3"><LoginNotif message={errorMessage} /></div>}
            </form>
        </div>
    )
}

export default LoginForm