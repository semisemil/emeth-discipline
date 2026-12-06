export function orderTotal(quantity, unitPrice, shippingFee) {
  return quantity * unitPrice + shippingFee;
}
