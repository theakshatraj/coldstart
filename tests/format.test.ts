import { expect, it } from 'vitest';
import { formatChange } from '../src/format.js';

it('uses neutral direction when a rate or relative change rounds to zero', () => {
  expect(formatChange(0.004, 'pp')).toEqual({ direction: 'flat', text: '0.00 pp' });
  expect(formatChange(-0.049, '%')).toEqual({ direction: 'flat', text: '0.0%' });
});

it('keeps a direction and distinct units when a rounded change is visible', () => {
  expect(formatChange(0.006, 'pp')).toEqual({ direction: 'up', text: '+0.01 pp' });
  expect(formatChange(-0.051, '%')).toEqual({ direction: 'down', text: '−0.1%' });
});
