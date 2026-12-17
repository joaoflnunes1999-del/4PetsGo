import { assertEquals } from 'jsr:@std/assert@1';
import { priceAction } from './prices.ts';

Deno.test('a live price is used only at the decided amount', () => {
  assertEquals(priceAction({ id: 'p', product: 'x', unit_amount: 4990 }, 4990), 'use');
  assertEquals(priceAction({ id: 'p', product: 'x', unit_amount: 7900 }, 4990), 'create');
  assertEquals(priceAction(undefined, 990), 'create');
});
