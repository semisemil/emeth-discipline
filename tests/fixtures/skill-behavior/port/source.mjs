export function orderTotal(quantity, unitPrice, shippingFee) {
  if (quantity === 0) return 0;
  return quantity * unitPrice + shippingFee;
}
