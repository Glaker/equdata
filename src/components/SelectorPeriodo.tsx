import { Group, SegmentedControl, TextInput } from '@mantine/core';
import { ETIQUETA_TIPO } from '../periodo';
import type { EstadoPeriodo, TipoPeriodo } from '../periodo';

interface Props {
  valor: EstadoPeriodo;
  onChange: (valor: EstadoPeriodo) => void;
  /**
   * Qué opciones ofrece esta vista. Agenda incluye 'todas' porque sirve para
   * ver lo que viene; Caja incluye 'mes' y no 'todas', porque el historial
   * completo de movimientos es inmanejable en una lista y en un PDF.
   */
  opciones: TipoPeriodo[];
}

/**
 * Selector de período compartido por Agenda y Caja.
 *
 * "Hoy" y "Semana" se resuelven de un toque, que es el 90% de los casos.
 * "Mes" y "Día" revelan un campito al lado sólo cuando se los elige: así no
 * se pierde poder ir a un mes viejo o a una fecha puntual, pero tampoco
 * ocupan lugar mientras no hacen falta.
 */
function SelectorPeriodo({ valor, onChange, opciones }: Props) {
  return (
    <Group gap="sm" wrap="wrap" align="flex-end">
      <SegmentedControl
        value={valor.tipo}
        onChange={(v) => onChange({ ...valor, tipo: v as TipoPeriodo })}
        data={opciones.map((o) => ({ value: o, label: ETIQUETA_TIPO[o] }))}
        aria-label="Período"
      />

      {valor.tipo === 'mes' && (
        <TextInput
          type="month"
          aria-label="Mes"
          w={170}
          value={valor.mes}
          onChange={(e) => onChange({ ...valor, mes: e.currentTarget.value })}
        />
      )}

      {valor.tipo === 'dia' && (
        <TextInput
          type="date"
          aria-label="Fecha"
          w={170}
          value={valor.dia}
          onChange={(e) => onChange({ ...valor, dia: e.currentTarget.value })}
        />
      )}
    </Group>
  );
}

export default SelectorPeriodo;
