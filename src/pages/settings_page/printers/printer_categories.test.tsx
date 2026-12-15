// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { useForm, type FieldValues } from 'react-hook-form';
import { afterEach, expect, it } from 'vitest';
import type MenuCategory from '../../../types/menu_category';
import PrinterCategories from './printer_categories';

const categories = [
  { _id: 'drinks', name: 'Drinks' },
  { _id: 'karahi', name: 'Karahi' },
  { _id: 'bbq', name: 'BBQ' },
] as MenuCategory[];

function Fixture({ prints }: { prints: string[] }) {
  const { control, register } = useForm<FieldValues>({
    defaultValues: { prints, categoryIds: [] },
  });
  return <PrinterCategories control={control} register={register} categories={categories} />;
}

afterEach(cleanup);

it('explains that category filters apply only to kitchen slips and keeps the two-column layout', () => {
  render(<Fixture prints={['kitchen']} />);
  expect(screen.getByText('Kitchen slips only. Leave all unchecked to print every dish.')).toBeTruthy();
  const group = screen.getByRole('group', { name: 'Only these categories' });
  expect(group.querySelector('.grid-cols-2.gap-x-3')).toBeTruthy();
  expect(screen.getByText('Only these categories').classList.contains('text-heading')).toBe(true);
  expect(screen.getByRole('checkbox', { name: 'Drinks' })).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: 'Karahi' })).toBeTruthy();
});

it('does not show kitchen category filters for a receipt-only printer', () => {
  render(<Fixture prints={['receipt']} />);
  expect(screen.queryByRole('group', { name: 'Only these categories' })).toBeNull();
});
