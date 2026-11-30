interface LoginNotifProps {
    message: string;
    type?: 'error' | 'success';
}

function ErrorNotif({ message, type = 'error' }: LoginNotifProps) {
    const isSuccess = type === 'success';

    return (
        <div
            role={isSuccess ? 'status' : 'alert'}
            className="login-container card border border-secondary text-white mb-3 shadow-lg p-3 p-md-4"
            style={{ backgroundColor: '#463647' }}
        >
            <h3 className="h5 text-center mb-0">{isSuccess ? 'Success' : 'Error'}</h3>
            <p className={`text-center ${isSuccess ? 'balance-positive' : 'balance-negative'} mt-2 mb-0 text-break`}>
                {message || (isSuccess ? "Success!" : "An error occurred during authentication.")}
            </p>
        </div>
    );
}

export default ErrorNotif;
