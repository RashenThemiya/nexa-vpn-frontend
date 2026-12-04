import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdminPaymentSettings } from './AdminPaymentSettings.jsx';
import { ToastContext } from '../../app/ToastContext.js';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
test('admin can edit receiving details, enable a method and persist settings', async () => {
  const initial = {
    bankTransfer: {
      enabled: false,
      bankName: '',
      accountName: '',
      accountNumber: '',
      branch: '',
      instructions: '',
    },
    mobileReload: {
      enabled: false,
      network: '',
      phoneNumber: '',
      recipientName: '',
      instructions: '',
    },
  };
  let saved = initial;
  api.mockImplementation(async (path, options) => {
    assert.equal(path, '/admin/payment-details');
    if (options?.method === 'PUT') saved = options.body;
    return { paymentDetails: saved };
  });
  render(
    <ToastContext.Provider value={vi.fn()}>
      <AdminPaymentSettings />
    </ToastContext.Provider>,
  );
  const user = userEvent.setup();
  await screen.findByLabelText('Bank name');
  assert.equal(screen.getByRole('button', { name: 'Save payment details' }).disabled, true);
  await user.click(screen.getByRole('checkbox', { name: /Enable bank transfer/ }));
  await user.type(screen.getByLabelText('Bank name'), 'Test Bank');
  await user.type(screen.getByLabelText('Account holder name'), 'NEXA Test');
  await user.type(screen.getByLabelText('Account number'), '0012345678');
  await user.click(screen.getByRole('button', { name: 'Save payment details' }));
  await waitFor(() => assert.equal(saved.bankTransfer.accountNumber, '0012345678'));
  assert.equal(saved.bankTransfer.enabled, true);
  assert.equal(saved.mobileReload.enabled, false);
});


test('draft receiving details appear in preview and discard restores saved values without a write', async () => {
 const initial={bankTransfer:{enabled:true,bankName:'Saved Bank',accountName:'NEXA',accountNumber:'1234',branch:'',instructions:''},mobileReload:{enabled:false,network:'',phoneNumber:'',recipientName:'',instructions:''}};
 api.mockReset();api.mockResolvedValue({paymentDetails:initial});
 render(<ToastContext.Provider value={vi.fn()}><AdminPaymentSettings/></ToastContext.Provider>);
 const user=userEvent.setup();await screen.findByLabelText('Bank name');
 await user.clear(screen.getByLabelText('Bank name'));await user.type(screen.getByLabelText('Bank name'),'New Bank');
 assert.ok(screen.getByText('New Bank'));
 await user.click(screen.getByRole('button',{name:'Discard changes'}));
 assert.equal(screen.getByLabelText('Bank name').value,'Saved Bank');
 assert.equal(screen.getByRole('button',{name:'Save payment details'}).disabled,true);
 assert.equal(api.mock.calls.some(([,options])=>options?.method==='PUT'),false);
});
