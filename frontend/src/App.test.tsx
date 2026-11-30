import { render, screen } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, expect, it, vi } from 'vitest';
import App from './App';
import api from './api';

vi.mock('./api', () => ({ default: { get: vi.fn() } }));

beforeEach(() => {
    window.history.replaceState(null, '', '/');
    vi.mocked(api.get).mockReset();
});

it('opens the groups overview from the root for a signed-in user', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: [] });
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Groups' })).toBeVisible();
    expect(window.location.pathname).toBe('/groups');
});

it('opens login from the root when the groups request is unauthorized', async () => {
    vi.mocked(api.get).mockRejectedValueOnce(new AxiosError('Unauthorized', undefined, undefined, undefined, {
        data: null,
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config: { headers: new AxiosHeaders() },
    }));
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Login' })).toBeVisible();
    expect(window.location.pathname).toBe('/login');
    expect(api.get).toHaveBeenCalledWith('/api/groups', expect.anything());
});
