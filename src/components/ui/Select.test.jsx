import { test } from 'vitest';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Select } from './Select.jsx';
function Harness() {
  const [value, setValue] = useState('a');
  return (
    <>
      <Select
        label="Choose data"
        value={value}
        onChange={setValue}
        options={[
          { value: 'a', label: '100 GB', description: '30 days / LKR 200' },
          { value: 'b', label: '200 GB', description: '30 days / LKR 350' },
        ]}
      />
      <button>Outside</button>
    </>
  );
}
test('keyboard navigation commits the highlighted option and restores a closed combobox', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const trigger = screen.getByRole('combobox', { name: 'Choose data' });
  trigger.focus();
  await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
  assert.equal(trigger.textContent, '200 GB');
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(document.activeElement, trigger);
  await user.click(trigger);
  assert.equal(
    screen.getByRole('option', { name: /200 GB/ }).getAttribute('aria-selected'),
    'true',
  );
  await user.keyboard('{Home}{Escape}');
  assert.equal(trigger.textContent, '200 GB');
  assert.equal(screen.queryByRole('listbox'), null);
});
test('pointer selection and outside dismissal preserve the selected value', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const trigger = screen.getByRole('combobox', { name: 'Choose data' });
  await user.click(trigger);
  await user.click(screen.getByRole('option', { name: /200 GB/ }));
  assert.equal(trigger.textContent, '200 GB');
  await user.click(trigger);
  await user.click(screen.getByRole('button', { name: 'Outside' }));
  assert.equal(screen.queryByRole('listbox'), null);
});

test('window resize and scrolling keep an open menu positioned without treating window as a DOM node', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  await user.click(screen.getByRole('combobox', { name: 'Choose data' }));
  fireEvent.resize(window);
  fireEvent.scroll(window);
  assert.ok(screen.getByRole('listbox', { name: 'Choose data' }));
  await user.keyboard('{Escape}');
  assert.equal(screen.queryByRole('listbox'), null);
});

test('radio indicator marks current server and refuses disabled destinations', async () => {
  const user = userEvent.setup();
  let changes = 0;
  render(
    <Select
      label="Server"
      value="current"
      indicator="radio"
      onChange={() => changes++}
      options={[
        { value: 'current', label: 'Primary', description: 'Current server' },
        { value: 'full', label: 'Full backup', disabled: true },
      ]}
    />,
  );
  await user.click(screen.getByRole('combobox', { name: 'Server' }));
  const current = screen.getByRole('option', { name: /Primary/ });
  assert.equal(current.getAttribute('aria-selected'), 'true');
  assert.ok(current.querySelector('.nexa-select-radio[data-selected="true"]'));
  await user.click(screen.getByRole('option', { name: 'Full backup' }));
  assert.equal(changes, 0);
});
