// Formateo para mostrar en pantalla. Vive acá y no en types.ts porque no es
// dominio: es presentación. Extraído al aparecer el segundo consumidor real
// (CajaView e InicioView), no antes.

/** Monto en pesos, sin decimales cuando son enteros. */
export const formatoARS = (n: number): string =>
  `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0 })}`;
