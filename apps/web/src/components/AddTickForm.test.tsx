import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { climb, TABLE } from '../test/utils';
import { AddTickForm } from './AddTickForm';

const scales = { boulderScale: 'V' as const, routeScale: 'YDS' as const };

function setup(props: Partial<Parameters<typeof AddTickForm>[0]> = {}) {
  const onSubmit = vi.fn();
  render(
    <AddTickForm
      climbs={[
        climb(),
        climb({ id: 'c2', name: 'Fresh One', totalTries: 0, status: 'NEW' }),
        climb({ id: 'c3', name: 'Gave Up', status: 'RETIRED' }),
        climb({ id: 'c4', name: 'Already Done Today' }),
      ]}
      tickedClimbIds={new Set(['c4'])}
      table={TABLE}
      scales={scales}
      pending={false}
      onSubmit={onSubmit}
      {...props}
    />,
  );
  return { onSubmit, user: userEvent.setup() };
}

describe('AddTickForm', () => {
  it('hides retired climbs and climbs already ticked in this session', () => {
    setup();
    expect(screen.getByRole('radio', { name: 'Existing (2)' })).toBeInTheDocument();
    expect(screen.queryByText('Gave Up')).not.toBeInTheDocument();
    expect(screen.queryByText('Already Done Today')).not.toBeInTheDocument();
  });

  it('asks for a climb before submitting', async () => {
    const { user, onSubmit } = setup();
    await user.click(screen.getByRole('button', { name: 'Add tick' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Pick the climb you tried.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('ticks an existing climb with tries and result', async () => {
    const { user, onSubmit } = setup();
    await user.click(screen.getByRole('option', { name: /Pinch Me/ }));
    // A climb with earlier tries cannot be onsighted or flashed, so beta is not asked.
    expect(screen.queryByLabelText(/I had beta/)).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('More tries'));
    await user.click(screen.getByRole('radio', { name: 'Not yet' }));
    await user.click(screen.getByRole('button', { name: 'Add tick' }));
    expect(onSubmit).toHaveBeenCalledWith(
      { climbId: 'c1', tries: 2, sent: false, hadBeta: false },
      expect.any(Function),
    );
  });

  it('asks about beta for a first try and filters by search', async () => {
    const { user, onSubmit } = setup();
    await user.type(screen.getByPlaceholderText(/Search/), 'fresh');
    expect(screen.queryByText('Pinch Me')).not.toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: /Fresh One/ }));
    await user.click(screen.getByLabelText(/I had beta/));
    await user.click(screen.getByRole('button', { name: 'Add tick' }));
    expect(onSubmit).toHaveBeenCalledWith(
      { climbId: 'c2', tries: 1, sent: true, hadBeta: true },
      expect.any(Function),
    );
  });

  it('creates a new route inline in the preferred scale', async () => {
    const { user, onSubmit } = setup();
    await user.click(screen.getByRole('radio', { name: 'New climb' }));
    await user.click(screen.getByRole('button', { name: 'Add tick' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Give the new climb a name.');
    await user.type(screen.getByLabelText('Name'), 'Sea Cliff');
    await user.click(screen.getByRole('radio', { name: 'Route' }));
    expect(screen.getByLabelText('Grade')).toHaveValue('5.10a');
    await user.click(screen.getByRole('button', { name: 'Add tick' }));
    expect(onSubmit).toHaveBeenCalledWith(
      {
        newClimb: {
          name: 'Sea Cliff',
          discipline: 'ROUTE',
          gradeScale: 'YDS',
          grade: '5.10a',
          sector: null,
        },
        tries: 1,
        sent: true,
        hadBeta: false,
      },
      expect.any(Function),
    );
  });

  it('starts on "New climb" when nothing here can be ticked', () => {
    setup({ climbs: [] });
    expect(screen.getByRole('radio', { name: 'New climb' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});
