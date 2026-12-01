import { useState } from 'react';
import api from "../api";
import LoginNotif from './ErrorNotif';

interface RegisterFormProps {
    onSwitchToLogin: () => void;
}

function RegisterForm({ onSwitchToLogin }: RegisterFormProps) {
    // arguments
    const [email, setEmail] = useState('');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

    const handleForm = async (e: any) => {
        e.preventDefault();

        try {
            setErrorMessage('');
            await api.get('/api/auth/csrf');

            const response = await api.post('/api/auth/register', {username, email, password });
            console.log('Authentication successful', response.data);
            setSuccessMessage("Registration Successful!");
            await new Promise(resolve => setTimeout(resolve, 2000));
            onSwitchToLogin();
        } catch (error: any) {
            console.error('Authentication failed', error);
            const msg = error.response?.data?.message || "Registration failed. Check your email and password."
            setErrorMessage(msg);
        }
    };

    return (
        <div className="login-container card border border-secondary text-white mb-3 shadow-lg p-3 p-md-4" style={{ backgroundColor: '#342835' }}>
            <h2 className="text-center mb-3">Register</h2>
            <form className="login-form" onSubmit={handleForm}>
                <div className="form-group mb-3">
                    <label htmlFor="username" className="form-label">Username:</label>
                    <input
                        type="text"
                        id="username"
                        required
                        minLength={3}
                        maxLength={30}
                        autoComplete="username"
                        className="form-control"
                        value={username}
                        placeholder='username'
                        onChange={(e) => setUsername(e.target.value)}
                    />
                </div>

                <div className="form-group mb-3">
                    <label htmlFor="email" className="form-label">Email:</label>
                    <input
                        type="email"
                        id="email"
                        required
                        autoComplete="email"
                        className="form-control"
                        value={email}
                        placeholder='email'
                        onChange={(e) => setEmail(e.target.value)}
                    />
                </div>

                <div className="form-group mb-3">
                    <label htmlFor="password" className="form-label">Password:</label>
                    <input
                        type="password"
                        id="password"
                        required
                        autoComplete="new-password"
                        className="form-control"
                        value={password}
                        placeholder='password'
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </div>
                <div className="d-grid mt-3 mb-3">
                    <button type="submit" className="btn btn-secondary touch-target-btn">
                        Sign Up
                    </button>
                </div>
                <p className="text-center mb-0">
                    Already have an account?{' '}
                    <button type="button" onClick={onSwitchToLogin} className="btn btn-link text-white touch-target-btn p-1">
                        Login
                    </button>
                </p>
                {successMessage && <div className="mt-3"><LoginNotif message={successMessage} type="success" /></div>}
                {errorMessage && <div className="mt-3"><LoginNotif message={errorMessage} /></div>}
            </form>
        </div>
    )
}

export default RegisterForm