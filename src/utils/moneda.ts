// Símbolo configurable. TODO: moverlo a Ajustes si se necesita otra moneda.
export const MONEDA = '$';
export const dinero = (n: number) => `${MONEDA}${n.toFixed(2)}`;
