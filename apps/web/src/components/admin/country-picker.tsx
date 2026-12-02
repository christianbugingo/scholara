'use client';
import { useId, useState } from 'react';
import { countries, countryName, findCountry } from '@scholara/shared';
type Props = {
  label: string;
  value: string[];
  onChange: (codes: string[]) => void;
  multiple?: boolean;
  required?: boolean;
  disabledCodes?: string[];
};
export function CountryPicker({
  label,
  value,
  onChange,
  multiple = false,
  required = false,
  disabledCodes = [],
}: Props) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const options = countries.filter(
    (c) =>
      !disabledCodes.includes(c.code) &&
      (!multiple || !value.includes(c.code)) &&
      (c.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()) ||
        findCountry(query)?.code === c.code),
  );
  function choose(code: string) {
    onChange(multiple ? [...value, code] : [code]);
    setQuery('');
    setOpen(false);
    setActive(0);
  }
  return (
    <div className="country-picker">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={id + '-list'}
        aria-autocomplete="list"
        aria-activedescendant={
          open && options[active] ? id + '-' + options[active].code : undefined
        }
        autoComplete="off"
        placeholder={multiple ? 'Search and add countries' : 'Search countries'}
        value={
          open ? query : multiple ? '' : value[0] ? countryName(value[0]) : ''
        }
        required={required && !value.length}
        onFocus={() => {
          setOpen(true);
          setQuery('');
          setActive(0);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setOpen(false);
            return;
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
            setActive((i) =>
              Math.max(
                0,
                Math.min(
                  options.length - 1,
                  i + (e.key === 'ArrowDown' ? 1 : -1),
                ),
              ),
            );
          }
          if (e.key === 'Enter' && open) {
            e.preventDefault();
            if (options[active]) choose(options[active].code);
          }
        }}
      />
      {open && (
        <ul
          className="country-options"
          id={id + '-list'}
          role="listbox"
          aria-label={label + ' options'}
        >
          {options.length ? (
            options.map((c, i) => (
              <li
                role="option"
                aria-selected={active === i}
                id={id + '-' + c.code}
                key={c.code}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(c.code)}
              >
                {c.name}
              </li>
            ))
          ) : (
            <li role="presentation">No matching countries</li>
          )}
        </ul>
      )}
      {multiple && (
        <div className="country-chips">
          {value.map((code) => (
            <button
              type="button"
              className="secondary"
              aria-label={
                'Remove ' + countryName(code) + ' from ' + label.toLowerCase()
              }
              key={code}
              onClick={() => onChange(value.filter((c) => c !== code))}
            >
              {countryName(code)} ×
            </button>
          ))}
        </div>
      )}
      <small className="muted">
        {multiple
          ? 'Select as many countries as needed.'
          : 'Select a country from the results.'}
      </small>
    </div>
  );
}
