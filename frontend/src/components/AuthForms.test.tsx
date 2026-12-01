import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import api from '../api';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';

vi.mock('../api', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn(),
    },
}));

beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.post).mockReset();
});

it('submit a valid username and password to login', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: {} });
    vi.mocked(api.post).mockResolvedValueOnce({ data: { ok: true } });

    render(
        <MemoryRouter>
            <LoginForm onSwitchToRegister={vi.fn()} />
        </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/email or username/i), {
        target: { value: 'alice' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'green776' },
    });
    fireEvent.click(screen.getByRole('button', { name: /log in/i }));

    await waitFor(() => {
        expect(api.get).toHaveBeenCalledWith('/api/auth/csrf');
        expect(api.post).toHaveBeenCalledWith('/api/auth/login', {
            email: 'alice',
            password: 'green776',
        });
    });
});

it('submit a valid email and password to login', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: {} });
    vi.mocked(api.post).mockResolvedValueOnce({ data: { ok: true } });

    render(
        <MemoryRouter>
            <LoginForm onSwitchToRegister={vi.fn()} />
        </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/email or username/i), {
        target: { value: 'alice@gmail.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'green776' },
    });
    fireEvent.click(screen.getByRole('button', { name: /log in/i }));

    await waitFor(() => {
        expect(api.get).toHaveBeenCalledWith('/api/auth/csrf');
        expect(api.post).toHaveBeenCalledWith('/api/auth/login', {
            email: 'alice@gmail.com',
            password: 'green776',
        });
    });
});

it('submit a valid username, email, and password to register', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: {} });
    vi.mocked(api.post).mockResolvedValueOnce({ data: { ok: true } });

    render(
        <MemoryRouter>
            <RegisterForm onSwitchToLogin={vi.fn()} />
        </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/username/i), {
        target: { value: 'alice' },
    });
    fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'alice@gmail.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'green776' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign Up/i }));

    await waitFor(() => {
        expect(api.get).toHaveBeenCalledWith('/api/auth/csrf');
        expect(api.post).toHaveBeenCalledWith('/api/auth/register', {
            username: 'alice',
            email: 'alice@gmail.com',
            password: 'green776',
        });
    });
});

it('failed registration with a short username', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: {} });

    render(
        <MemoryRouter>
            <RegisterForm onSwitchToLogin={vi.fn()} />
        </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/username/i), {
        target: { value: 'a' },
    });
    fireEvent.change(screen.getByLabelText(/email/i), {
        target: { value: 'alice@gmail.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
        target: { value: 'green776' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign Up/i }));

    await waitFor(() => {
        expect(api.post).not.toHaveBeenCalledWith(
            '/api/auth/register',
            expect.anything()
        );
    });
});