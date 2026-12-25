/**
 * Barcodes on packaged food: scan with Google's scanner (phone app only; no camera permission needed), then look the
 * product up in Open Food Facts, a free, open food database (ODbL; credited where the result is shown).
 * Only the barcode number is sent to Open Food Facts, never anything about the person.
 */
import {Capacitor} from '@capacitor/core';
import {BarcodeFormat, BarcodeScanner} from '@capacitor-mlkit/barcode-scanning';

export type Product = {barcode: string; name: string; carbsPer100g: number | null; servingGrams: number | null};

export const canScan = () => Capacitor.isNativePlatform();

/** Opens the scanner and returns the barcode number, or null if the person backed out. */
export async function scanBarcode(): Promise<string | null> {
  if (!canScan()) return null;
  const {available} = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
  if (!available) {
    await BarcodeScanner.installGoogleBarcodeScannerModule();
    throw new Error('The barcode scanner is being set up on your phone. Try again in a minute.');
  }
  try {
    const {barcodes} = await BarcodeScanner.scan({formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE]});
    return barcodes[0]?.rawValue ?? null;
  } catch (e) {
    if (String(e).toLowerCase().includes('cancel')) return null;
    throw e;
  }
}

/** Looks up a barcode in Open Food Facts. Returns null when the product isn't there. */
export async function lookupBarcode(code: string): Promise<Product | null> {
  const clean = code.replace(/\D/g, '');
  if (clean.length < 8 || clean.length > 14) throw new Error('That doesn\'t look like a barcode number. Check the digits under the bars.');
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=product_name,brands,nutriments,serving_quantity`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('The food database didn\'t answer. Try again soon, or type the food in.');
  const data = await res.json() as {status?: number; product?: {product_name?: string; brands?: string; nutriments?: Record<string, unknown>; serving_quantity?: unknown}};
  if (data.status !== 1 || !data.product) return null;
  const p = data.product;
  const num = (v: unknown) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
  const brand = p.brands?.split(',')[0]?.trim();
  const name = [p.product_name?.trim(), brand && !p.product_name?.includes(brand) ? `(${brand})` : ''].filter(Boolean).join(' ') || `Product ${clean}`;
  const serving = num(p.serving_quantity);
  return {barcode: clean, name: name.slice(0, 80), carbsPer100g: num(p.nutriments?.carbohydrates_100g), servingGrams: serving && serving > 0 && serving < 2000 ? Math.round(serving) : null};
}

/** Carbs for an amount, from the per-100 g figure. */
export const carbsFor = (grams: number | null | undefined, per100: number | null | undefined) =>
  grams != null && per100 != null ? Math.round((grams * per100) / 100) : 0;
