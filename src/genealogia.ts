// Cómo se resuelve un vínculo genealógico escrito a mano: si el nombre que
// tipeó el usuario es un animal DE ESTE CAMPO o uno de afuera. PURO, sin
// Supabase y sin React.
//
// Vive en su propio módulo y no dentro del formulario por lo mismo que
// `sanidad.ts` o `potrero.ts`: es una regla de negocio con casos borde
// —homónimos, tildes, el sexo equivocado— que hay que poder ejercitar con un
// script sin levantar la UI.
import { normalizarTexto } from './formato';
import { esCaballoActivo } from './types';
import type { Caballo, OrigenCaballo, SexoCaballo } from './types';

/**
 * Cómo queda guardado un vínculo. Es UNO de los dos, nunca los dos: la base lo
 * garantiza con un CHECK (migración 017), porque dos fuentes para el mismo dato
 * terminan diciendo cosas distintas.
 *
 * - `id` con `nombre: null` → es un animal de este campo. Vínculo navegable.
 * - `nombre` con `id: null` → es un animal de afuera. Sólo el texto.
 * - los dos en `null`       → no se cargó.
 */
export interface Vinculo {
  id: string | null;
  nombre: string | null;
}

export const VINCULO_VACIO: Vinculo = { id: null, nombre: null };

/** Las cuatro claves de vínculo, que en la base son pares `_id` / `_nombre`. */
export type ClaveVinculo = 'padre' | 'madre' | 'receptora' | 'dador';

/**
 * Los cuatro vínculos con su rótulo y qué sexo tiene que tener el animal.
 *
 * En UNA lista y no repartidos por el formulario: el sexo esperado lo usan el
 * desplegable de sugerencias y la validación, y con dos listas separadas se
 * podría llegar a ofrecer machos y después rechazarlos.
 */
export const VINCULOS: {
  clave: ClaveVinculo;
  etiqueta: string;
  rotulo: string;
  sexo: SexoCaballo;
}[] = [
  { clave: 'padre', etiqueta: 'el padre', rotulo: 'Padre', sexo: 'MACHO' },
  { clave: 'madre', etiqueta: 'la madre', rotulo: 'Madre', sexo: 'HEMBRA' },
  { clave: 'receptora', etiqueta: 'la receptora', rotulo: 'Receptora', sexo: 'HEMBRA' },
  { clave: 'dador', etiqueta: 'el dador', rotulo: 'Dador', sexo: 'MACHO' },
];

export type ResultadoVinculo =
  | { ok: true; vinculo: Vinculo }
  | { ok: false; error: string };

/** Los animales que se pueden ofrecer como padre (MACHO) o madre (HEMBRA). */
export const candidatosPara = (
  caballos: Caballo[],
  sexo: SexoCaballo,
  idActual?: string,
): Caballo[] => caballos.filter(
  (c) => c.sexo === sexo && c.id !== idActual && esCaballoActivo(c),
);

/**
 * Qué vínculos se piden para cada tipo de origen.
 *
 * FUENTE ÚNICA, y es lo que impide un bug silencioso: el formulario dibuja sólo
 * estos, pero el guardado también tiene que recorrer sólo estos. Con dos listas
 * separadas, escribir un dador y después cambiar el origen a Natural guardaba
 * igual el dador —invisible en pantalla y presente en la base—, que es la peor
 * clase de dato: el que nadie puede ver para corregirlo.
 *
 * Padre y madre van para CUALQUIER origen, incluso sin origen elegido: todo
 * animal tiene padre y madre, y esconderlos hasta contestar una pregunta que es
 * opcional volvería obligatorio al tipo de origen por la puerta de atrás. Un
 * clon es la excepción: no tiene padres, tiene un dador.
 */
export const vinculosVisibles = (
  tipoOrigen: OrigenCaballo | '' | null | undefined,
): typeof VINCULOS => VINCULOS.filter(({ clave }) => {
  if (clave === 'padre' || clave === 'madre') return tipoOrigen !== 'CLON';
  if (clave === 'receptora') return tipoOrigen === 'EMBRION';
  return tipoOrigen === 'EMBRION' || tipoOrigen === 'CLON';
});

/**
 * Qué guardar a partir del texto que quedó en el campo.
 *
 * La regla, en un solo lugar:
 *
 * 1. Vacío → no se cargó nada. No es un error: la genealogía es opcional.
 * 2. Coincide con un animal del campo **del sexo que corresponde** → se guarda
 *    el VÍNCULO. Es lo mejor que puede pasar: queda navegable y sobrevive a que
 *    le cambien el nombre al padre.
 * 3. Coincide con uno del campo pero del **sexo equivocado** → ERROR explícito.
 *    Es el caso que no se puede dejar pasar en silencio: quien escribió "Guapa"
 *    en el campo del padre cree que la seleccionó, y guardarlo como texto libre
 *    le daría la razón sin que nadie le avise de que Guapa es una yegua.
 * 4. No coincide con nadie → se guarda el NOMBRE. Es el caso que motivó todo
 *    esto: el padrillo está en otro haras y no tiene por qué estar en esta base.
 *
 * La comparación va por `normalizarTexto` —sin tildes, sin mayúsculas, sin
 * espacios de sobra— igual que el buscador y el control de duplicados: si no
 * normalizaran igual, escribir el nombre del padre con tilde lo guardaría como
 * si fuera un animal de afuera aunque esté cargado en el campo.
 *
 * **Se compara contra el nombre completo, no por comienzo de palabra.** Acá no
 * se está buscando sino identificando: "Tru" no es Trueno, es un animal que se
 * llama Tru.
 */
export const resolverVinculo = (
  texto: string,
  caballos: Caballo[],
  sexoEsperado: SexoCaballo,
  etiquetas: { elCampo: string; delSexo: string },
): ResultadoVinculo => {
  const limpio = texto.trim();
  if (limpio === '') return { ok: true, vinculo: VINCULO_VACIO };

  const buscado = normalizarTexto(limpio);
  const coincide = caballos.filter((c) => normalizarTexto(c.nombre) === buscado);

  const delSexo = coincide.find((c) => c.sexo === sexoEsperado);
  if (delSexo) return { ok: true, vinculo: { id: delSexo.id, nombre: null } };

  // Hay un animal con ese nombre pero no puede cumplir ese rol.
  if (coincide.length > 0) {
    return {
      ok: false,
      error: `${coincide[0].nombre} está cargado como `
        + `${coincide[0].sexo === 'MACHO' ? 'macho' : 'hembra'} y no puede ser `
        + `${etiquetas.elCampo}. Si es otro animal, escribí un nombre distinto.`,
    };
  }

  return { ok: true, vinculo: { id: null, nombre: limpio } };
};

/**
 * Cómo se muestra un vínculo ya guardado.
 *
 * El nombre del animal vinculado se resuelve contra la lista y NO se guarda
 * copiado: si al padre le corrigen el nombre, la ficha del hijo tiene que
 * decirlo bien sola. Es lo contrario de `caballo_nombre_en_momento` en `caja`,
 * y a propósito: allá se congela un hecho histórico, acá se apunta a algo vivo.
 *
 * `deAfuera` es lo que permite mostrarlo distinto: un vínculo real se puede
 * abrir, un nombre suelto no, y ofrecer un click que no lleva a ningún lado es
 * peor que no ofrecerlo.
 */
export interface VinculoParaMostrar {
  texto: string;
  id: string | null;
  deAfuera: boolean;
}

export const vinculoParaMostrar = (
  vinculo: Vinculo,
  caballos: Caballo[],
): VinculoParaMostrar | null => {
  if (vinculo.id) {
    const animal = caballos.find((c) => c.id === vinculo.id);
    // Un id que ya no resuelve significa que el animal se borró de verdad
    // (DELETE, no baja). Se dice así en vez de dejar la fila vacía: el vínculo
    // existió y eso es distinto de no haber cargado nada.
    return animal
      ? { texto: animal.nombre, id: animal.id, deAfuera: false }
      : { texto: 'Animal eliminado', id: null, deAfuera: false };
  }
  if (vinculo.nombre) {
    return { texto: vinculo.nombre, id: null, deAfuera: true };
  }
  return null;
};

/** El texto que va en el campo del formulario al abrir la edición. */
export const textoInicialDeVinculo = (
  vinculo: Vinculo,
  caballos: Caballo[],
): string => vinculoParaMostrar(vinculo, caballos)?.texto ?? '';
