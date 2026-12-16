import type { ChangeEvent } from 'react';
import type { Units } from '../types';

interface UnitsSelectorProps {
  units: Units;
  onChange: (units: Units) => void;
}

function isUnits(value: string): value is Units {
  return value === 'metric' || value === 'imperial';
}

export function UnitsSelector({ units, onChange }: UnitsSelectorProps) {
  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    if (isUnits(event.target.value)) {
      onChange(event.target.value);
    }
  }

  return (
    <label className="units-selector">
      Units
      <select value={units} onChange={handleChange}>
        <option value="metric">Metric (°C)</option>
        <option value="imperial">Imperial (°F)</option>
      </select>
    </label>
  );
}
