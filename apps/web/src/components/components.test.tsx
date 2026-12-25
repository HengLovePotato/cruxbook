import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { GradeScale } from '../api/types';
import { TABLE } from '../test/utils';
import { GradeBadge, StatusBadge, StyleBadge } from './badges';
import { GradePicker } from './GradePicker';
import { PyramidChart } from './PyramidChart';
import { TriesStepper } from './TriesStepper';
import { WeekChart } from './WeekChart';

describe('badges', () => {
  it('labels redpoints as sends for boulders', () => {
    render(
      <>
        <StyleBadge style="REDPOINT" discipline="BOULDER" />
        <StyleBadge style="REDPOINT" discipline="ROUTE" />
        <StatusBadge status="RETIRED" />
      </>,
    );
    expect(screen.getByText('Send')).toBeInTheDocument();
    expect(screen.getByText('Redpoint')).toBeInTheDocument();
    expect(screen.getByText('Retired')).toBeInTheDocument();
  });

  it('shows the converted grade with the original as a tooltip', () => {
    render(
      <GradeBadge
        grade={{ label: 'V4', scale: 'V', index: 7, display: '6B', displayScale: 'FONT' }}
      />,
    );
    expect(screen.getByText('6B')).toHaveAttribute('title', 'Logged as V4 (V)');
  });
});

describe('TriesStepper', () => {
  function Harness() {
    const [n, setN] = useState(1);
    return <TriesStepper id="t" value={n} onChange={setN} max={3} />;
  }

  it('steps within its bounds', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('spinbutton');
    expect(screen.getByLabelText('Fewer tries')).toBeDisabled();
    await user.click(screen.getByLabelText('More tries'));
    await user.click(screen.getByLabelText('More tries'));
    expect(input).toHaveValue(3);
    expect(screen.getByLabelText('More tries')).toBeDisabled();
  });

  it('clamps typed values', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('spinbutton');
    await user.clear(input);
    await user.type(input, '9');
    expect(input).toHaveValue(3);
  });
});

describe('GradePicker', () => {
  function Harness() {
    const [v, setV] = useState<{ scale: GradeScale; grade: string }>({ scale: 'V', grade: 'V3' });
    return (
      <>
        <GradePicker
          table={TABLE}
          discipline="BOULDER"
          scale={v.scale}
          grade={v.grade}
          onChange={setV}
        />
        <output>{`${v.scale}:${v.grade}`}</output>
      </>
    );
  }

  it('offers only the scales of the discipline', () => {
    render(<Harness />);
    const options = within(screen.getByLabelText('Scale')).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['V scale', 'Font']);
  });

  it('converts the selected grade when the scale changes', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.selectOptions(screen.getByLabelText('Scale'), 'FONT');
    expect(screen.getByText('FONT:6A')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Grade'), '6B');
    await user.selectOptions(screen.getByLabelText('Scale'), 'V');
    expect(screen.getByText('V:V4')).toBeInTheDocument();
  });
});

describe('charts', () => {
  it('draws pyramid levels with progress against the target', () => {
    render(
      <PyramidChart
        levels={[
          {
            grade: 'V5',
            rank: 6,
            target: 1,
            sends: 0,
            missing: 1,
            byStyle: { ONSIGHT: 0, FLASH: 0, REDPOINT: 0 },
          },
          {
            grade: 'V4',
            rank: 5,
            target: 2,
            sends: 2,
            missing: 0,
            byStyle: { ONSIGHT: 0, FLASH: 1, REDPOINT: 1 },
          },
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('V50/1');
    expect(items[1]).toHaveTextContent('V42/2✓');
    expect(within(screen.getByTestId('level-V4')).getAllByTitle(/Flash|Redpoint/)).toHaveLength(2);
  });

  it('draws one column per week', () => {
    render(
      <WeekChart
        weeks={[
          { week: '2026-12-14', sessions: 1, tries: 4, sends: 1 },
          { week: '2026-12-21', sessions: 2, tries: 8, sends: 3 },
        ]}
      />,
    );
    expect(screen.getByRole('img', { name: /last 12 weeks/ })).toBeInTheDocument();
    expect(screen.getByText(/2 sessions · 8 tries · 3 sends/)).toBeInTheDocument();
  });
});
