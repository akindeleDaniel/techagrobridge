import { render, screen, userEvent } from '@testing-library/react-native';

import FoundationScreen from '@/app/index';

describe('Foundation screen', () => {
  it('renders the foundation content', async () => {
    await render(<FoundationScreen />);

    expect(screen.getByText('TechAgroBridge')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Check foundation control' }),
    ).toBeTruthy();
  });

  it('shows and hides local feedback when the control is pressed', async () => {
    await render(<FoundationScreen />);
    const user = userEvent.setup();
    const control = screen.getByRole('button', {
      name: 'Check foundation control',
    });

    expect(
      screen.queryByText('Foundation control is responding locally.'),
    ).toBeNull();
    await user.press(control);
    expect(
      screen.getByText('Foundation control is responding locally.'),
    ).toBeTruthy();
    await user.press(control);
    expect(
      screen.queryByText('Foundation control is responding locally.'),
    ).toBeNull();
  });
});
