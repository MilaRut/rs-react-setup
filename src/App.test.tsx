import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

describe('App layout', () => {
  it('renders the header, search area and empty results area', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: /weather dashboard/iu }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'City weather search' })).toBeInTheDocument();
    expect(screen.getByLabelText('City')).toHaveValue('');
    expect(screen.getByLabelText('Units')).toHaveValue('metric');
    expect(screen.getByRole('heading', { name: 'Results' })).toBeInTheDocument();
    expect(screen.getByText(/no city searched yet/iu)).toBeInTheDocument();
  });
});

describe('App search and units state', () => {
  it('captures the units chosen at submit time with the searched city', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByLabelText('Units'), 'imperial');
    await user.type(screen.getByLabelText('City'), 'Paris');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    const summary = screen.getByText(/last search:/iu);
    expect(summary).toHaveTextContent('Paris');
    expect(summary).toHaveTextContent('imperial (°F)');
  });

  it('keeps a completed search snapshot when units change afterwards', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('City'), 'Oslo');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await user.selectOptions(screen.getByLabelText('Units'), 'imperial');

    expect(screen.getByText(/last search:/iu)).toHaveTextContent('Oslo in metric (°C)');
    expect(screen.getByLabelText('Units')).toHaveValue('imperial');
  });
});
