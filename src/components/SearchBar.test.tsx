import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchBar } from './SearchBar';

describe('SearchBar city input', () => {
  it('renders a controlled empty input with a disabled Search button', () => {
    render(<SearchBar units="metric" onUnitsChange={vi.fn()} onSearch={vi.fn()} />);

    expect(screen.getByLabelText('City')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Search' })).toBeDisabled();
  });

  it('enables Search while typing and submits the trimmed city', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<SearchBar units="metric" onUnitsChange={vi.fn()} onSearch={onSearch} />);

    const input = screen.getByLabelText('City');
    const button = screen.getByRole('button', { name: 'Search' });

    await user.type(input, '  New York  ');
    expect(input).toHaveValue('  New York  ');
    expect(button).toBeEnabled();

    await user.click(button);
    expect(onSearch).toHaveBeenCalledWith('New York');
  });

  it('ignores form submission when the city is blank or whitespace', () => {
    const onSearch = vi.fn();
    render(<SearchBar units="metric" onUnitsChange={vi.fn()} onSearch={onSearch} />);

    fireEvent.submit(screen.getByRole('form', { name: 'City weather search' }));
    fireEvent.change(screen.getByLabelText('City'), { target: { value: '   ' } });
    fireEvent.submit(screen.getByRole('form', { name: 'City weather search' }));

    expect(onSearch).not.toHaveBeenCalled();
  });
});

describe('SearchBar units selector', () => {
  it('passes the selected units through to the callback', async () => {
    const user = userEvent.setup();
    const onUnitsChange = vi.fn();
    render(<SearchBar units="metric" onUnitsChange={onUnitsChange} onSearch={vi.fn()} />);

    await user.selectOptions(screen.getByLabelText('Units'), 'imperial');

    expect(onUnitsChange).toHaveBeenCalledWith('imperial');
  });

  it('displays the units supplied by its parent', () => {
    render(<SearchBar units="imperial" onUnitsChange={vi.fn()} onSearch={vi.fn()} />);

    expect(screen.getByLabelText('Units')).toHaveValue('imperial');
  });
});
