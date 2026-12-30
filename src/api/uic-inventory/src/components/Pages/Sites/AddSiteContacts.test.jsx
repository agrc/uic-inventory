import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { AuthContext } from '../../../AuthContext';
import { Component } from './AddSiteContacts';

vi.mock('../../FormElements/LimitedTextarea', () => ({}));

vi.mock('@ugrc/utilities/hooks', async () => {
  const { useState } = await import('react');

  return {
    useOpenClosed: () => {
      const [isOpen, setIsOpen] = useState(false);

      return [isOpen, { open: () => setIsOpen(true), close: () => setIsOpen(false) }];
    },
  };
});

vi.mock('../../PageElements', async () => {
  const { Link, useParams } = await import('react-router');

  return {
    BackButton: () => null,
    Chrome: ({ children }) => children,
    Link,
    onRequestError: vi.fn(),
    toast: { success: vi.fn(), info: vi.fn() },
    useParams,
  };
});

afterEach(cleanup);

test('switches between regular and remediation contact fields', () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(['contacts', '1'], { owner: { email: '' }, contacts: [] });

  render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={{ authInfo: { id: '1' } }}>
        <MemoryRouter initialEntries={['/site/1/contacts']}>
          <Routes>
            <Route path="/site/:siteId/contacts" element={<Component />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );

  expect(screen.getByLabelText('Street address')).toBeTruthy();
  fireEvent.click(screen.getByRole('switch'));
  expect(screen.getByLabelText('Oversight agency')).toBeTruthy();
  expect(screen.queryByLabelText('Street address')).toBeNull();
  fireEvent.click(screen.getByRole('switch'));
  expect(screen.getByLabelText('Street address')).toBeTruthy();
});
