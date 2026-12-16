import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UnitsSelector } from './UnitsSelector';

describe('UnitsSelector', () => {
  it('shows the current units and reports a change', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<UnitsSelector units="metric" onChange={onChange} />);

    const select = screen.getByLabelText('Units');
    expect(select).toHaveValue('metric');

    await user.selectOptions(select, 'imperial');

    expect(onChange).toHaveBeenCalledWith('imperial');
  });

  it('stays controlled when the parent does not apply the change', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<UnitsSelector units="metric" onChange={onChange} />);

    await user.selectOptions(screen.getByLabelText('Units'), 'imperial');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Units')).toHaveValue('metric');
  });

  it('displays imperial when passed imperial', () => {
    render(<UnitsSelector units="imperial" onChange={vi.fn()} />);

    expect(screen.getByLabelText('Units')).toHaveValue('imperial');
  });
});
