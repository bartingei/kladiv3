import { randomInt } from "node:crypto";
import { shop } from "@/config/shop";
import type { orders } from "@/db/schema";
import { orderUrl } from "./email";
import { orderNumber } from "./format";

type Order = typeof orders.$inferSelect;

/** No 0, O, 1, I or L, so a number read out on the phone is not mistaken. */
const letters = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/** The shop's own tracking number. Random, so it does not show how many orders the shop has. */
export const newTrackingNumber = () => `KT-${Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join("")}`;

/** A Nairobi rider comes to the door, so the customer needs a number to call. A courier company may not have one. */
export const riderPhoneNeeded = (delivery: string) => delivery === "nairobi";

export const phoneText = (phone: string) => `0${phone.slice(3)}`;

/** One sentence for the customer: who has the order, and how to reach them. */
export const riderLine = (order: Pick<Order, "courier" | "riderPhone" | "trackingNumber">) => [
  order.courier ? `It is with ${order.courier}${order.riderPhone ? `, who you can call on ${phoneText(order.riderPhone)}` : ""}.` : "",
  order.trackingNumber ? `Your tracking number is ${order.trackingNumber}.` : "",
].filter(Boolean).join(" ");

export const customerMessage = (order: Order) =>
  `Hello ${order.name}, your ${shop.name} order ${orderNumber(order.number)} is on the way. ${riderLine(order)}\n\nFollow it here: ${orderUrl(order.token)}`;

/** What the rider needs to deliver. It has no link to the order page, because that shows prices and payments. */
export const riderMessage = (order: Order, pieces: number) => [
  `Hello${order.courier ? ` ${order.courier}` : ""}, here is a delivery from ${shop.name}.`,
  "",
  `Tracking number: ${order.trackingNumber ?? orderNumber(order.number)}`,
  `Customer: ${order.name}`,
  `Phone: ${phoneText(order.phone)}`,
  ...(order.otherPhone ? [`Other phone: ${phoneText(order.otherPhone)}`] : []),
  `Deliver to: ${order.address}`,
  ...(order.notes ? [`Note: ${order.notes}`] : []),
  `Pieces: ${pieces}`,
  "",
  "It is already paid, so do not ask the customer for money.",
].join("\n");
