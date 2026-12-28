import { counties } from "@/config/places";
import { deliveryOptions } from "@/config/shop";

export const countyNames = Object.keys(counties).sort((a, b) => a.localeCompare(b));
export const isCounty = (name: string) => Object.hasOwn(counties, name);

/** The county decides how an order travels, so the fee always matches the address. */
export const deliveryFor = (county: string) => deliveryOptions.find((d) => d.id === (county === "Nairobi" ? "nairobi" : "countrywide"))!;

const ending = (county: string) => (county === "Nairobi" ? ", Nairobi" : `, ${county} County`);
/** Orders keep the address as one text, with the county at the end. */
export const joinAddress = (address: string, county: string) => (address.endsWith(ending(county)) ? address : address + ending(county));
/** Takes a saved address apart again. Orders from before the county was asked have none. */
export function splitAddress(saved: string) {
  const county = countyNames.find((name) => saved.endsWith(ending(name))) ?? "";
  return { county, address: county ? saved.slice(0, -ending(county).length) : saved };
}
