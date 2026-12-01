import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import api from '../api';
import LoginForm from './LoginForm';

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

it('submit a username and password to login', async () => {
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