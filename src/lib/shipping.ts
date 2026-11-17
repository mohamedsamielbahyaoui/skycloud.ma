import type { ShippingZone } from "@config/store.config";

/** Frais de livraison pour une zone et un sous-total (en DH). */
export function shippingFee(zone: ShippingZone, subtotal: number) {
  if (zone.freeAbove != null && subtotal >= zone.freeAbove) return 0;
  return Math.max(0, zone.fee);
}

export function cheapestFee(zones: ShippingZone[]) {
  return zones.length ? Math.min(...zones.map((z) => z.fee)) : null;
}
