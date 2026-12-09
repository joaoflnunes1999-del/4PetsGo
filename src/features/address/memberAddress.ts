/**
 * The member's exact address, private (founder's request of 09/12/2026): kept on the server in `member_addresses`,
 * read by nobody until a mission is confirmed; then each party receives the other's (calendar event, confirmation
 * e-mail). A Pet Sitter needs it to make or accept an offer, an Owner to pay. Pure and tested.
 */
import type { Country } from '@/domain/types';
import type { FoundAddress } from '@/features/location/country';

export type MemberAddress = { street: string; postalCode: string; town: string; country: Country };

/** The row of `member_addresses`. */
export type AddressRow = { member_id: string; street: string; postal_code: string; town: string; country: Country };

/** Shown to a Pet Sitter wherever the address is given and before an offer is accepted. */
export const SITTER_ADDRESS_NOTICE = 'Quand une mission est confirmée, le propriétaire reçoit votre adresse.';
export const OWNER_ADDRESS_NOTICE = 'Quand une mission est confirmée, le Pet Sitter reçoit votre adresse.';
export const ADDRESS_INCOMPLETE = 'Adresse incomplète : indiquez le numéro, la rue et le code postal.';

/** A street needs a number or a name long enough to find the door: "12 rue des Lilas", "Route de Lyon". */
const hasStreet = (s: string | undefined): s is string => !!s && s.trim().length >= 3;

/** The address of a place chosen in the address picker, when it is complete enough to find the door. */
export function addressFromPlace(place: { address?: FoundAddress; location: { town?: string } } | undefined): MemberAddress | undefined {
  const a = place?.address;
  const town = (a?.city ?? place?.location.town)?.trim();
  if (!a?.country || !hasStreet(a.street) || !a.postalCode?.trim() || !town) return undefined;
  return { street: a.street.trim(), postalCode: a.postalCode.trim(), town, country: a.country };
}

/** "12 rue des Lilas, 75011 Paris". */
export const addressLine = (a: Pick<MemberAddress, 'street' | 'postalCode' | 'town'>) => `${a.street}, ${a.postalCode} ${a.town}`;

export function addressRow(uid: string, a: MemberAddress): AddressRow {
  return { member_id: uid, street: a.street, postal_code: a.postalCode, town: a.town, country: a.country };
}

export function addressFromRow(r: { street: string; postal_code: string; town: string; country: string } | null | undefined): MemberAddress | undefined {
  return r ? { street: r.street, postalCode: r.postal_code, town: r.town, country: r.country as Country } : undefined;
}
