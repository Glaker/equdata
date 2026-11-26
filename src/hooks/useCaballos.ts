import { mensajeDeError } from '../errores';
import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import type { Caballo, CategoriaCaballo } from '../types';

// Recordar: la lista incluye todos los estados; para vistas de hacienda
// activa filtrar con esCaballoActivo() de types.ts, nunca a mano.
export function useCaballos() {
  const [caballos, setCaballos] = useState<Caballo[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchCaballos = async (establecimientoId: string): Promise<void> => {
    setLoading(true);
    const { data, error } = await supabase
      .from('caballos')
      .select(
        `*, padre:padre_id(id, nombre), madre:madre_id(id, nombre), receptora:receptora_id(id, nombre), dador:dador_id(id, nombre), potrero:potrero_id(id, nombre), lote:lote_id(id, nombre)`,
      )
      .eq('establecimiento_id', establecimientoId)
      .order('nombre', { ascending: true });
    setLoading(false);

    if (error) {
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
      return;
    }
    setCaballos((data as Caballo[]) ?? []);
  };

  /**
   * Cambia de potrero a varios animales de una.
   *
   * Es un UPDATE en lote y no un `for` de updates sueltos: con veinte animales
   * son veinte viajes a la base sobre la señal de un campo, y si el décimo
   * falla queda la mitad movida sin que nadie sepa cuál.
   *
   * `potrero_desde` NO se toca acá: la escribe el trigger de la migración 011,
   * que corre por fila y ya contempla este caso (la carga masiva está nombrada
   * en el comentario de la migración). Escribirla desde el cliente sería la
   * segunda fuente de verdad que ese trigger existe para evitar.
   *
   * Tampoco toca `estado`, así que no hay cascada de baja que reusar: mover de
   * potrero no da de baja a nadie.
   */
  const moverAPotrero = async (
    ids: string[],
    potreroId: string | null,
  ): Promise<boolean> => {
    if (ids.length === 0) return true;

    const { error } = await supabase
      .from('caballos')
      .update({ potrero_id: potreroId })
      .in('id', ids);

    if (error) {
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
      return false;
    }
    return true;
  };

  /**
   * Cambiar la CATEGORÍA de varios animales de una, en UN SOLO UPDATE.
   *
   * Mismo criterio que `moverAPotrero`: con un `for` de updates sueltos serían
   * veinte viajes sobre la señal de un campo, y si el décimo falla queda la
   * mitad cambiada sin que nadie sepa cuál.
   *
   * Existe porque las categorías de ADULTO se cambian a mano y en tanda: cuando
   * termina la temporada, la tropa entera pasa de trabajo a descanso, y hacerlo
   * animal por animal desde la ficha son cincuenta idas y vueltas.
   *
   * NO valida que la categoría corresponda a la etapa del animal: eso es
   * justamente lo que se está corrigiendo a mano. Lo que sí garantiza el CHECK
   * de la base es que sea una de las ocho.
   */
  const cambiarCategoria = async (
    ids: string[],
    categoria: CategoriaCaballo,
  ): Promise<boolean> => {
    if (ids.length === 0) return true;

    const { error } = await supabase
      .from('caballos')
      .update({ categoria })
      .in('id', ids);

    if (error) {
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
      return false;
    }
    return true;
  };

  /**
   * Mover un animal a una parcela del potrero donde ya está, o sacarlo de toda
   * parcela (`null` = suelto en el potrero).
   *
   * Va aparte de `moverAPotrero` y no como un parámetro más: son dos
   * movimientos distintos. Cambiar de potrero reinicia el contador de días —lo
   * hace el trigger de la migración 011—, y cambiar de parcela adentro del
   * mismo potrero NO, porque el pastoreo es el mismo. Metiendo las dos cosas en
   * una sola función, cualquier llamada que pasara `potrero_id` de más
   * reiniciaría el contador sin quererlo.
   */
  const asignarParcela = async (
    id: string,
    parcelaId: string | null,
  ): Promise<boolean> => {
    const { error } = await supabase
      .from('caballos')
      .update({ parcela_id: parcelaId })
      .eq('id', id);

    if (error) {
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
      return false;
    }
    return true;
  };

  return {
    caballos, loading, fetchCaballos, moverAPotrero, asignarParcela, cambiarCategoria,
  };
}
