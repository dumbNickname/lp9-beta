import { createSignal } from "solid-js";
import {
  approveCoupon,
  declineCoupon,
  deleteCoupon,
  listCoupons,
  retireCoupon,
  submitCoupon,
  updateCouponDraft,
} from "~/lib/data/coupons";
import type { Coupon, CouponInput } from "~/lib/data/types";

// Module-level stores: Dashboard resets them while it mounts (an owned
// scope), so writes there are allowed explicitly (Solid 2 ownedWrite).
const OWNED = { ownedWrite: true } as const;
const [coupons, setCoupons] = createSignal<Coupon[]>([], OWNED);
const [couponsLoading, setCouponsLoading] = createSignal(false, OWNED);
const [couponsError, setCouponsError] = createSignal(false, OWNED);
// True after the first successful load for the current pair.
const [couponsLoaded, setCouponsLoaded] = createSignal(false, OWNED);

let currentRel: string | null = null;
let seq = 0;

export async function refreshCoupons(relId: string): Promise<void> {
  currentRel = relId;
  const my = ++seq;
  setCouponsLoading(true);
  try {
    const rows = await listCoupons(relId);
    if (my !== seq) return;
    setCoupons(rows);
    setCouponsError(false);
    setCouponsLoaded(true);
  } catch {
    if (my === seq) setCouponsError(true);
  } finally {
    if (my === seq) setCouponsLoading(false);
  }
}

async function after<T>(p: Promise<T>): Promise<T> {
  const r = await p;
  if (currentRel) await refreshCoupons(currentRel);
  return r;
}

export const addCoupon = (relId: string, input: CouponInput, templateKey: string | null = null) =>
  after(submitCoupon(relId, input, templateKey));
export const editCoupon = (id: string, input: CouponInput) => after(updateCouponDraft(id, input));
export const removeCoupon = (id: string) => after(deleteCoupon(id));
export const approve = (id: string) => after(approveCoupon(id));
export const decline = (id: string, note: string | null) => after(declineCoupon(id, note));
export const retire = (id: string) => after(retireCoupon(id));

export function resetCoupons(): void {
  currentRel = null;
  seq++;
  setCoupons([]);
  setCouponsError(false);
  setCouponsLoading(false);
  setCouponsLoaded(false);
}

export function refreshCurrentCoupons(): void {
  if (currentRel) void refreshCoupons(currentRel);
}

export { coupons, couponsLoaded, couponsLoading, couponsError };
