import { useState } from 'react';
import LoginHeader from '../components/LoginHeader';
import LoginForm from '../components/LoginForm';
import RegisterForm from '../components/RegisterForm';
import bgImage from '../assets/zeroedBG.png';

function LoginPage() {
    const [isRegistering, setIsRegistering] = useState(false);

    return (
        <div className="app-shell d-flex flex-column" style={{
            backgroundImage: `url(${bgImage})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat'
        }}>
            <LoginHeader />

            <div className="container d-flex flex-column flex-grow-1 justify-content-center py-4">
                <div className="row justify-content-center">
                    <div className="col-12 col-sm-10 col-md-6 col-lg-4">
                        <main className="form-container">
                            {isRegistering ? (
                                <RegisterForm onSwitchToLogin={() => setIsRegistering(false)} />
                            ) : (
                                <LoginForm onSwitchToRegister={() => setIsRegistering(true)} />
                            )}
                        </main>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default LoginPage;
