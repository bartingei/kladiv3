/** A short text that changes whenever the customer would want to see the order page again. */
export const orderSnapshot = (order: { status: string; refundDue: boolean }, payments: { status: string }[]) =>
  [order.status, order.refundDue, ...payments.map((p) => p.status)].join("|");
