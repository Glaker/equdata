import {
  Button,
  Group,
  Popover,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { DatePicker, MonthPicker } from '@mantine/dates';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { IconCalendar, IconChevronDown } from '@tabler/icons-react';
import dayjs from 'dayjs';
import {
  ETIQUETA_TIPO,
  cambiarTipoDePeriodo,
  esPeriodoDeHoy,
  etiquetaCortaDePeriodo,
  periodoInicial,
  rangoDePeriodo,
  volverAHoy,
} from '../periodo';
import type { EstadoPeriodo, TipoPeriodo } from '../periodo';
import classes from './SelectorPeriodo.module.css';

interface Props {
  valor: EstadoPeriodo;
  onChange: (valor: EstadoPeriodo) => void;
  /**
   * Qué opciones ofrece esta vista. Agenda incluye 'todas' porque sirve para
   * ver lo que viene; Caja incluye 'mes' y no 'todas', porque el historial
   * completo de movimientos es inmanejable en una lista y en un PDF.
   */
  opciones: TipoPeriodo[];
  /**
   * Modo calendario: UN botón que abre un almanaque, como el de Google
   * Calendar. Adentro se elige la granularidad y el día; afuera no queda nada
   * más que el botón.
   *
   * Que sea un solo control no es estética: con los controles sueltos en la
   * barra, elegir "Mes" cambiaba la forma de la fila entera y todo lo demás
   * —los filtros, el botón del informe— se corría de lugar. Acá la barra tiene
   * UNA sola forma, siempre, y lo único que cambia es el texto del botón.
   *
   * Es opcional y no el default porque cambia el gesto: sin esto se elige un
   * mes de un campito. Hoy lo usa el Registro de actividad; Agenda y Caja
   * siguen con el selector de siempre hasta que alguien decida cambiarlas, y
   * ese día es esta misma prop.
   */
  calendario?: boolean;
}

const FORMATO = 'YYYY-MM-DD';

/** 'YYYY-MM-DD' → Date al MEDIODÍA: a medianoche, cualquier corrimiento de
 *  huso devuelve el día anterior y el calendario marca el día equivocado. */
const comoFecha = (dia: string): Date => new Date(`${dia}T12:00:00`);

/**
 * Selector de período compartido por Agenda, Caja y el Registro de actividad.
 *
 * "Hoy" y "Semana" se resuelven de un toque, que es el 90% de los casos.
 * "Mes" y "Día" revelan un campito al lado sólo cuando se los elige: así no
 * se pierde poder ir a un mes viejo o a una fecha puntual, pero tampoco
 * ocupan lugar mientras no hacen falta.
 */
function SelectorPeriodo({ valor, onChange, opciones, calendario }: Props) {
  // El mismo corte del AppShell. `getInitialValueInEffect: false` mide en el
  // primer render: con el default se pinta una vez el layout de escritorio y
  // recién después cambia, que acá se ve como un salto de los controles.
  const enCelular = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false });
  const [abierto, { toggle, close }] = useDisclosure(false);

  if (!calendario) {
    return (
      <Group gap="sm" wrap="wrap" align="flex-end">
        <SegmentedControl
          value={valor.tipo}
          onChange={(v) => onChange({ ...valor, tipo: v as TipoPeriodo })}
          data={opciones.map((o) => ({ value: o, label: ETIQUETA_TIPO[o] }))}
          aria-label="Período"
          color="petroleo"
          classNames={{
            root: classes.root, indicator: classes.indicator,
            label: classes.label, control: classes.control,
          }}
        />

        {/* `opciones.includes(...)` y no sólo `valor.tipo === ...`: el estado
            puede llegar en 'dia' desde AFUERA (la tira de días de Agenda
            pone el filtro en 'dia' sin pasar por este control), y en ese
            caso este campo sería un segundo selector de fecha compitiendo
            con el que ya lo puso ahí — mismo dato, dos controles a la vista. */}
        {opciones.includes('mes') && valor.tipo === 'mes' && (
          <TextInput
            type="month"
            aria-label="Mes"
            // A lo ancho en el celular: con 170px el navegador cortaba el
            // nombre del mes ("noviembre de 202").
            w={enCelular ? '100%' : 170}
            value={valor.mes}
            onChange={(e) => onChange({ ...valor, mes: e.currentTarget.value })}
          />
        )}

        {opciones.includes('dia') && valor.tipo === 'dia' && (
          <TextInput
            type="date"
            // "Día" a secas: lo usa Caja, y el rótulo viejo hablaba de
            // tareas, de cuando la Agenda tenía este selector.
            aria-label="Día"
            w={enCelular ? '100%' : 200}
            value={valor.dia}
            onChange={(e) => onChange({ ...valor, dia: e.currentTarget.value })}
          />
        )}
      </Group>
    );
  }

  // "Todas" no es una granularidad más: es no tener filtro de fecha puesto, y
  // por eso vive en el pie del panel y no entre Día/Semana/Mes. "Hoy" tampoco
  // entra: su rango es un día, y para eso está el botón de al lado.
  const granularidades = opciones.filter((o) => o !== 'todas' && o !== 'hoy');
  const ofreceTodas = opciones.includes('todas');

  const elegir = (estado: EstadoPeriodo) => { onChange(estado); close(); };

  // Con qué mes se abre el almanaque: el del período que se está mirando, no
  // el de hoy. Si no, revisar marzo obliga a retroceder cinco meses cada vez
  // que se abre el panel.
  const rango = rangoDePeriodo(valor);
  const anclaVisible = comoFecha(rango ? rango.desde : dayjs().format(FORMATO));

  const almanaque = valor.tipo === 'mes' ? (
    <MonthPicker
      value={comoFecha(`${valor.mes}-01`)}
      onChange={(d) => d && elegir({ ...valor, tipo: 'mes', mes: dayjs(d).format('YYYY-MM') })}
      aria-label="Elegir mes"
    />
  ) : (
    <DatePicker
      // La semana no se "selecciona" día por día: se pinta entera la que
      // contiene al día tocado, que es lo que el filtro va a mostrar. Sin
      // esto, el calendario marcaría un solo día y la lista traería siete.
      getDayProps={valor.tipo === 'semana' && rango
        ? (date) => {
          const f = dayjs(date).format(FORMATO);
          if (f < rango.desde || f > rango.hasta) return {};
          return {
            inRange: true,
            firstInRange: f === rango.desde,
            lastInRange: f === rango.hasta,
            selected: false,
          };
        }
        : undefined}
      value={valor.tipo === 'dia' ? comoFecha(valor.dia) : null}
      defaultDate={anclaVisible}
      onChange={(d) => {
        if (!d) return;
        const dia = dayjs(d).format(FORMATO);
        // Elegir un día estando en "Todo el historial" pone el filtro en ese
        // día: es lo único que puede querer alguien que abrió el almanaque.
        elegir(valor.tipo === 'semana'
          ? { ...valor, tipo: 'semana', semana: dia }
          : { ...valor, tipo: 'dia', dia });
      }}
      aria-label="Elegir fecha"
    />
  );

  return (
    <Popover
      opened={abierto}
      onChange={(o) => { if (!o) close(); }}
      // Se abre alineado al borde DERECHO del botón, que es donde vive el
      // almanaque en el registro: con `bottom-start` el panel crecía hacia
      // afuera de la pantalla y Mantine tenía que reacomodarlo de un salto.
      position="bottom-end"
      shadow="md"
      radius="md"
      trapFocus
    >
      <Popover.Target>
        <Button
          variant="default"
          leftSection={<IconCalendar size={18} />}
          rightSection={<IconChevronDown size={16} />}
          justify="space-between"
          onClick={toggle}
          aria-expanded={abierto}
          // Ancho FIJO, en las dos pantallas: es lo que garantiza que cambiar
          // de "Todo el historial" a "19/08/2026" no corra ni un píxel a lo
          // que tiene al lado.
          w={enCelular ? '100%' : 260}
        >
          {/* `component="span"`: el default de Text es un <p>, y un párrafo
              adentro de un <button> es HTML inválido — el navegador lo
              "arregla" partiendo el botón. */}
          <Text component="span" size="sm" truncate>{etiquetaCortaDePeriodo(valor)}</Text>
        </Button>
      </Popover.Target>

      <Popover.Dropdown p="sm">
        <Stack gap="sm" w={252}>
          {granularidades.length > 1 && (
            <SegmentedControl
              fullWidth
              // Sin selección cuando no hay filtro de fecha: marcar "Día"
              // mientras se está viendo todo el historial sería mentir sobre
              // lo que la lista de abajo está mostrando.
              value={valor.tipo === 'todas' ? '' : valor.tipo}
              onChange={(v) => onChange(cambiarTipoDePeriodo(valor, v as TipoPeriodo))}
              data={granularidades.map((o) => ({ value: o, label: ETIQUETA_TIPO[o] }))}
              aria-label="Ver por día, semana o mes"
              color="petroleo"
              classNames={{
                root: classes.root, indicator: classes.indicator,
                label: classes.label, control: classes.control,
              }}
            />
          )}

          {almanaque}

          <Group gap="xs" grow>
            {ofreceTodas && (
              // "Todo" a secas y no "Todo el historial": acá abajo compite por
              // ancho con "Hoy" y el nombre largo ya está arriba, en el botón
              // que abrió este panel. Repetirlo entero no agrega nada.
              <Button
                variant="subtle"
                px="xs"
                onClick={() => elegir(periodoInicial('todas'))}
              >
                Todo
              </Button>
            )}
            {/* Marcado cuando el usuario se fue al pasado: es la salida de
                vuelta al presente y tiene que verse sin buscarla.

                Desde "Todo el historial" pasa a filtrar por el día de hoy:
                conservar la granularidad ahí lo dejaría sin hacer nada, que es
                la peor respuesta posible a un botón. */}
            <Button
              variant={esPeriodoDeHoy(valor) ? 'default' : 'light'}
              px="xs"
              onClick={() => elegir(
                volverAHoy(valor.tipo === 'todas' ? { ...valor, tipo: 'dia' } : valor),
              )}
            >
              Hoy
            </Button>
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

export default SelectorPeriodo;
