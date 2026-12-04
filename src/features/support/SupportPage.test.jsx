import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { test, vi, expect } from 'vitest';
import { SupportPage } from './SupportPage.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
vi.mock('../auth/useAuth.js', () => ({
  useAuth: () => ({ user: { id: 'u1', role: 'CUSTOMER' } }),
}));
test('customer opens a ticket and sees the conversation reply form', async () => {
  const ticket = {
    id: 'ticket1',
    subject: 'Need help',
    customerName: 'Customer',
    status: 'OPEN',
    updatedAt: 1,
  };
  api.mockImplementation(async (path, options) => {
    if (options?.method === 'POST') return { ticket };
    if (path.startsWith('/support/ticket1'))
      return {
        ticket,
        messages: [{ id: 'm1', body: 'My connection stopped', role: 'CUSTOMER', createdAt: 1 }],
        pagination: { page: 1, pages: 1, total: 1 },
      };
    return { tickets: [], pagination: { page: 1, pages: 1, total: 0 } };
  });
  render(
    <MemoryRouter>
      <SupportPage />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'New ticket' }));
  fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Need help' } });
  fireEvent.change(screen.getByLabelText('Describe your problem'), {
    target: { value: 'My connection stopped' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith('/support', {
      method: 'POST',
      body: { subject: 'Need help', body: 'My connection stopped' },
    }),
  );
  await screen.findByLabelText('Your reply');
  expect(screen.getByText('My connection stopped')).toBeTruthy();
});

test('reply drafts survive switching between support tickets', async () => {
  const tickets = ['one', 'two'].map((id) => ({
    id,
    subject: 'Ticket ' + id,
    customerName: 'Customer',
    status: 'OPEN',
    updatedAt: 1,
  }));
  api.mockImplementation(async (path) => {
    const ticket = tickets.find((row) => path.startsWith('/support/' + row.id));
    return ticket
      ? { ticket, messages: [], pagination: { page: 1, pages: 1, total: 0 } }
      : { tickets, pagination: { page: 1, pages: 1, total: 2 } };
  });
  render(
    <MemoryRouter>
      <SupportPage />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /Ticket one/ }));
  fireEvent.change(await screen.findByLabelText('Your reply'), {
    target: { value: 'Keep my draft' },
  });
  fireEvent.click(screen.getByRole('button', { name: /Ticket two/ }));
  await waitFor(() => expect(screen.getByLabelText('Your reply').value).toBe(''));
  fireEvent.click(screen.getByRole('button', { name: /Ticket one/ }));
  await waitFor(() => expect(screen.getByLabelText('Your reply').value).toBe('Keep my draft'));
});
