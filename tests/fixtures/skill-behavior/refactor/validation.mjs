export function validateNumbers(values) {
  if (!Array.isArray(values) || values.some(value => typeof value !== 'number')) throw new TypeError('Expected numbers');
}
