import ModalFormulario from '../ModalFormulario';
import { useState } from 'react';
import {
  Alert,
  Button,
  Divider,
  Group,
  NumberInput,
  Paper,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconAlertTriangle, IconCheck, IconClipboardPlus } from '@tabler/icons-react';
import dayjs from 'dayjs';
import {
  ACTIVIDADES_MASIVAS,
  ayudaDeActividad,
  descartesDeEvento,
  planearEventoMasivo,
  repartirCosto,
  textoResumenMasivo,
} from '../../masivos';
import type { PlanMasivo } from '../../masivos';
import { LABEL_EVENTO, formatoARS } from '../../formato';
import { RESULTADO_PRENADA, RESULTADO_VACIA } from '../../types';
import { OPCIONES_MESES_GESTACION, estimarParto } from '../../parto';
import { fechaCorta } from '../../ficha';
import type { Caballo, Potrero, TipoEvento } from '../../types';
import { esquemaEvento, sinError, validar } from '../../validaciones';
import type { ErroresCampo } from '../../validaciones';
import TituloTarjeta from '../TituloTarjeta';

/**
 * Los eventos que preguntan si la yegua quedó preñada o vacía.
 *
 * Es la MISMA lista que mira `efectoEnEstadoReproductivo()`, igual que en la
 * ficha: si acá se agrega un tipo y allá no, el formulario pregunta algo que
 * después no tiene ningún efecto.
 */
const EVENTOS_QUE_PREGUNTAN_PRENEZ: TipoEvento[] = ['TACTO', 'PREÑEZ'];

const FORM_VACIO = {
  tipo: '' as TipoEvento | '',
  fecha_evento: dayjs().format('YYYY-MM-DD'),
  descripcion: '',
  resultado: '',
  costo: '' as string,
  // No se usa: ningún evento en lote da de baja. Va para que el formulario se
  // valide con el MISMO esquema que la ficha en vez de con una copia recortada.
  detalle_baja: '',
  // Sólo con un tacto "Preñada": de acá sale el parto estimado de cada una.
  meses_gestacion: '',
  // Sólo en un MOVIMIENTO: a qué potrero van.
  potrero_destino: '',
  // Sólo en un DOMA: quién los empezó a domar.
  domador: '',
};

/**
 * La ayuda va DEBAJO del input, igual que en el formulario del animal: con el
 * orden por defecto de Mantine (label · description · input), un campo con
 * ayuda empuja su input hacia abajo y la columna queda despareja.
 */
const ORDEN_CAMPO = ['label', 'input', 'description', 'error'] as const;

interface Props {
  campoId: string;
  /** Los animales marcados en la lista, ENTEROS: acá se decide cuáles entran. */
  seleccionados: Caballo[];
  /** Los potreros del campo: el destino de un MOVIMIENTO. */
  potreros: Pick<Potrero, 'id' | 'nombre'>[];
  /** Manda el plan a la base. Sale de `useEventos`. */
  onRegistrar: (plan: PlanMasivo) => Promise<boolean>;
  /** Se llama sólo si salió bien: refresca la lista y limpia la selección. */
  onListo: (resumen: string) => void;
}

/**
 * El paso 2 de Masivos: qué se les hizo a los animales marcados.
 *
 * Es un PANEL y no un modal: en Masivos se elige el grupo y la actividad en la
 * misma pantalla, y los dos campos que dependen de la cantidad —el reparto del
 * costo, el conteo de descartes— se recalculan mientras se marca. Con la
 * actividad adentro de un modal habría que cerrarlo para corregir la selección
 * y volver a abrirlo perdiendo lo escrito.
 *
 * Nada de lo que decide qué se escribe vive en este archivo: todo sale de
 * `masivos.ts`.
 */
function PanelActividad({ campoId, seleccionados, potreros, onRegistrar, onListo }: Props) {
  const [form, setForm] = useState(FORM_VACIO);
  const [errores, setErrores] = useState<ErroresCampo>({});
  const [guardando, setGuardando] = useState(false);
  const [confirmando, { open: abrirConfirmar, close: cerrarConfirmar }] = useDisclosure();

  const setCampo = (campo: keyof typeof FORM_VACIO, valor: string) => {
    setForm((p) => ({ ...p, [campo]: valor }));
    setErrores((p) => sinError(p, campo));
  };

  /**
   * Cambiar el tipo BORRA el resultado, igual que en la ficha: el campo cambia
   * de forma según el tipo (desplegable preñada/vacía en un tacto, texto libre
   * en el resto) y un texto viejo quedaría adentro del desplegable como un
   * valor que no es ninguna de las dos opciones.
   */
  const cambiarTipo = (tipo: TipoEvento | '') => {
    setForm((p) => ({ ...p, tipo, resultado: '', meses_gestacion: '', potrero_destino: '', domador: '' }));
    setErrores((p) => ['tipo', 'resultado', 'meses_gestacion', 'potrero_destino', 'domador']
      .reduce((acc, k) => sinError(acc, k), p));
  };

  const tipo = form.tipo === '' ? null : form.tipo;

  // El aviso EN VIVO y el filtrado real del guardado salen de la misma función:
  // el usuario ve el número que se va a procesar de verdad ANTES de apretar.
  const { validos, descartados, motivo } = descartesDeEvento(
    tipo, seleccionados, form.potrero_destino || null,
  );
  const esMovimiento = tipo === 'MOVIMIENTO';
  const destino = potreros.find((p) => p.id === form.potrero_destino) ?? null;

  const preguntaPrenez = tipo !== null && EVENTOS_QUE_PREGUNTAN_PRENEZ.includes(tipo);
  const quedanPrenadas = preguntaPrenez && form.resultado === RESULTADO_PRENADA;
  // En lote no se mira el servicio de cada yegua: el parto sale sólo de los
  // meses, que son los mismos para todo el grupo (como en RodeoControl).
  const parto = quedanPrenadas
    ? estimarParto({ fechaEvento: form.fecha_evento, mesesGestacion: form.meses_gestacion })
    : null;

  const costoTotal = form.costo === '' ? 0 : Number(form.costo);
  const cuotas = repartirCosto(costoTotal, validos.length);
  const porAnimal = cuotas.length > 0 ? cuotas[cuotas.length - 1] : 0;

  const revisar = () => {
    const r = validar(esquemaEvento, form);
    if (!r.ok) {
      setErrores(r.errores);
      return;
    }
    if (validos.length === 0) return;
    setErrores({});
    abrirConfirmar();
  };

  const guardar = async () => {
    const r = validar(esquemaEvento, form);
    if (!r.ok || validos.length === 0) return;

    setGuardando(true);
    const plan = planearEventoMasivo({
      batchId: crypto.randomUUID(),
      campoId,
      caballos: validos,
      tipo: r.datos.tipo,
      fecha: r.datos.fecha_evento,
      descripcion: r.datos.descripcion ?? null,
      resultado: r.datos.resultado ?? null,
      costoTotal: r.datos.costo,
      mesesGestacion: r.datos.meses_gestacion,
      potreroDestino: destino,
      domador: r.datos.domador,
    });
    const ok = await onRegistrar(plan);
    setGuardando(false);
    if (!ok) return;

    cerrarConfirmar();
    onListo(textoResumenMasivo(plan));
    setForm(FORM_VACIO);
    setErrores({});
  };

  const filaRevision = (etiqueta: string, valor: string) => (
    <Group justify="space-between" gap="md" wrap="nowrap" align="flex-start">
      <Text size="sm" c="dimmed" style={{ whiteSpace: 'nowrap' }}>{etiqueta}</Text>
      <Text size="sm" fw={600} ta="right">{valor}</Text>
    </Group>
  );

  return (
    <>
      <Paper withBorder radius="md" p="md">
        <Stack gap="sm">
          <TituloTarjeta
            icono={<IconClipboardPlus size={20} />}
            texto="Qué se les hizo"
            ayuda="El mismo evento queda registrado en el historial de cada animal."
          />

          {seleccionados.length === 0 ? (
            /*
              El vacío explica el gesto en vez de mostrar un formulario que no
              se puede usar: los campos deshabilitados no dicen POR QUÉ están
              deshabilitados, y el que entra por primera vez a esta pantalla no
              tiene forma de adivinar que primero hay que marcar animales.
            */
            <Text c="dimmed" size="sm">
              Marcá animales en la lista para poder registrarles un evento. También
              podés traer un grupo entero desde Lotes, o una selección desde Hacienda.
            </Text>
          ) : (
            <>
              <Text size="sm">
                {seleccionados.length === 1
                  ? 'Le vas a registrar el evento a 1 animal.'
                  : `Les vas a registrar el mismo evento a ${seleccionados.length} animales.`}
              </Text>

              <Select
                label="Evento"
                required
                placeholder="Elegí qué se les hizo"
                data={ACTIVIDADES_MASIVAS.map((a) => ({
                  value: a.tipo, label: LABEL_EVENTO[a.tipo],
                }))}
                value={form.tipo || null}
                onChange={(v) => cambiarTipo((v ?? '') as TipoEvento | '')}
                error={errores.tipo}
                // La ayuda va abajo y no adentro de cada opción: adentro se lee
                // una vez mientras se elige, abajo queda a la vista mientras se
                // completa el resto.
                description={tipo
                  ? ayudaDeActividad(tipo)
                  : 'La baja y la venta se hacen de a uno, desde la ficha.'}
                inputWrapperOrder={[...ORDEN_CAMPO]}
              />

              {/* Los descartes se avisan ANTES de confirmar y CON NOMBRE:
                  "quedan 4 afuera" no se puede contra-verificar mirando la
                  lista, y el que marcó de más quiere saber a quién le erró. */}
              {descartados.length > 0 && (
                <Alert
                  color={validos.length === 0 ? 'red' : 'orange'}
                  icon={<IconAlertTriangle size={18} />}
                  title={validos.length === 0
                    ? 'Ninguno de los marcados entra en este evento'
                    : `Quedan ${descartados.length} afuera`}
                >
                  <Text size="sm">
                    {descartados.length === 1 ? 'No entra' : 'No entran'} porque{' '}
                    {motivo}: {descartados.map((c) => c.nombre).join(', ')}.
                  </Text>
                </Alert>
              )}

              <TextInput
                label="Fecha"
                required
                type="date"
                value={form.fecha_evento}
                onChange={(e) => setCampo('fecha_evento', e.currentTarget.value)}
                error={errores.fecha_evento}
              />

              {/* El destino de un movimiento va arriba de todo lo opcional:
                  sin él no hay movimiento. Los que ya están en ese potrero
                  quedan afuera, y el aviso de arriba los nombra. */}
              {esMovimiento && (
                <Select
                  label="¿A qué potrero van?"
                  required
                  searchable
                  placeholder={potreros.length === 0 ? 'No hay potreros cargados' : 'Elegí el potrero'}
                  disabled={potreros.length === 0}
                  data={potreros.map((p) => ({ value: p.id, label: p.nombre }))}
                  value={form.potrero_destino || null}
                  onChange={(v) => setCampo('potrero_destino', v ?? '')}
                  error={errores.potrero_destino}
                  description={potreros.length === 0
                    ? 'Cargá los potreros en la sección Potreros para poder mover animales.'
                    : 'En el historial de cada uno queda de qué potrero salió.'}
                  inputWrapperOrder={[...ORDEN_CAMPO]}
                />
              )}

              {tipo === 'DOMA' && (
                <TextInput
                  label="Domador"
                  placeholder="Quién los empieza a domar"
                  value={form.domador}
                  onChange={(e) => setCampo('domador', e.currentTarget.value)}
                  error={errores.domador}
                />
              )}

              {preguntaPrenez ? (
                <Select
                  label="Resultado"
                  placeholder="Seleccioná"
                  data={[RESULTADO_PRENADA, RESULTADO_VACIA]}
                  value={form.resultado || null}
                  onChange={(v) => setCampo('resultado', v ?? '')}
                  error={errores.resultado}
                  description={form.resultado === RESULTADO_PRENADA
                    ? `Las ${validos.length} van a figurar como preñadas.`
                    : (form.resultado === RESULTADO_VACIA
                        ? 'Se les saca la marca de preñada a las que la tengan.'
                        : 'Sin resultado, el evento queda en el historial y no cambia el estado de ninguna.')}
                  inputWrapperOrder={[...ORDEN_CAMPO]}
                />
              ) : (
                <Textarea
                  label="Resultado"
                  placeholder="Resultado u observaciones..."
                  minRows={2}
                  autosize
                  value={form.resultado}
                  onChange={(e) => setCampo('resultado', e.currentTarget.value)}
                  error={errores.resultado}
                />
              )}

              {/* De cuánto están: de acá sale el parto estimado, que se anota
                  solo en la Agenda para cada una (src/parto.ts). Opcional: sin
                  meses el tacto se registra igual, pero en lote no hay otro
                  lugar de donde sacar la fecha, y lo dice. */}
              {quedanPrenadas && (
                <Select
                  label="Meses de gestación"
                  placeholder="Sin dato"
                  clearable
                  data={OPCIONES_MESES_GESTACION}
                  value={form.meses_gestacion || null}
                  onChange={(v) => setCampo('meses_gestacion', v ?? '')}
                  error={errores.meses_gestacion}
                  description={parto
                    ? `Parto estimado: ${fechaCorta(parto.fecha)}. Se anota solo en la Agenda de cada una.`
                    : 'Elegilos para que el parto de cada una quede anotado en la Agenda.'}
                  inputWrapperOrder={[...ORDEN_CAMPO]}
                />
              )}

              <Textarea
                label="Descripción"
                placeholder="Producto, dosis, quién lo hizo..."
                minRows={2}
                autosize
                value={form.descripcion}
                onChange={(e) => setCampo('descripcion', e.currentTarget.value)}
                error={errores.descripcion}
              />

              {/* Se pide el TOTAL y no el costo por animal: el total es el
                  número que el usuario tiene en la mano (la factura dice lo que
                  salió la vuelta entera). Dividido a mano se redondea, y la
                  caja deja de cerrar contra el papel. */}
              <NumberInput
                label="Costo total de la carga"
                placeholder="0"
                prefix="$"
                thousandSeparator="."
                decimalSeparator=","
                min={0}
                value={form.costo === '' ? '' : Number(form.costo)}
                onChange={(v) => setCampo('costo', v === '' ? '' : String(v))}
                error={errores.costo}
                description={costoTotal > 0 && validos.length > 0
                  ? `Se reparte en partes iguales: ${formatoARS(porAnimal)} por animal. Entra como ${validos.length} egresos en Caja.`
                  : 'Es lo que salió la carga entera, no lo de cada animal.'}
                inputWrapperOrder={[...ORDEN_CAMPO]}
              />

              <Button
                size="md"
                mt="xs"
                disabled={!tipo || validos.length === 0}
                onClick={revisar}
              >
                {validos.length === seleccionados.length
                  ? 'Revisar y registrar'
                  : `Revisar y registrar a los ${validos.length}`}
              </Button>
            </>
          )}
        </Stack>
      </Paper>

      {/*
        El paso de revisión existe porque esto escribe en el historial de N
        animales de una sola vez y todavía no hay "deshacer esta carga": lo
        único que puede evitar una carga con la fecha o el evento equivocados es
        leerla enumerada antes de confirmar. El botón dice el número que se
        procesa de verdad, no el de marcados.
      */}
      <ModalFormulario
        sucio={false}
        opened={confirmando}
        onClose={cerrarConfirmar}
        title="Revisá antes de registrar"
      >
        <Stack gap="xs">
          {filaRevision('Evento', tipo ? LABEL_EVENTO[tipo] : '—')}
          {filaRevision('Fecha', dayjs(form.fecha_evento).format('DD/MM/YYYY'))}
          {filaRevision('Animales', String(validos.length))}
          {esMovimiento && destino && filaRevision('Van a', destino.nombre)}
          {tipo === 'DOMA' && form.domador.trim() !== '' && filaRevision('Domador', form.domador.trim())}
          {form.resultado !== '' && filaRevision('Resultado', form.resultado)}
          {quedanPrenadas && filaRevision(
            'Parto estimado',
            parto ? `${fechaCorta(parto.fecha)} (se anota en la Agenda)` : 'Sin meses: no se anota',
          )}
          {costoTotal > 0 && filaRevision(
            'Costo',
            `${formatoARS(costoTotal)} · ${formatoARS(porAnimal)} c/u`,
          )}
          {descartados.length > 0 && filaRevision(
            'Quedan afuera',
            `${descartados.length} (${motivo})`,
          )}

          <Divider my="xs" />

          <Text size="sm" c="dimmed">
            El evento queda en el historial de cada animal. Todavía no se puede
            deshacer una carga entera desde la app.
          </Text>

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={cerrarConfirmar} disabled={guardando}>
              Volver
            </Button>
            <Button
              loading={guardando}
              leftSection={<IconCheck size={18} />}
              onClick={guardar}
            >
              Registrar a {validos.length === 1 ? 'el animal' : `los ${validos.length}`}
            </Button>
          </Group>
        </Stack>
      </ModalFormulario>
    </>
  );
}

export default PanelActividad;
