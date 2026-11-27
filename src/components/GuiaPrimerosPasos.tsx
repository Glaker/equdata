import { Box, Paper, SimpleGrid, Stack, Text, ThemeIcon } from '@mantine/core';
import {
  IconCalendarPlus,
  IconChevronRight,
  IconClipboardPlus,
  IconCreditCard,
  IconMap,
  IconPlus,
  IconUsersGroup,
} from '@tabler/icons-react';
import ItemLista from './ItemLista';
import { accionDePaso, requierePrimeroUnAnimal } from '../bienvenida';
import type { AccionGuia, PasoGuia } from '../bienvenida';

/**
 * Texto, ayuda, ícono y color de cada renglón. El color sigue el papel que
 * tiene en la app (`theme.ts`): petróleo la marca, azul el manejo, uva el lote
 * y verde lo del campo — así el renglón ya se parece al lugar al que lleva.
 */
const RENGLON: Record<PasoGuia, { texto: string; ayuda: string; icono: typeof IconPlus; color: string }> = {
  animal: {
    texto: 'Cargar mi primer animal',
    ayuda: 'Con nombre, sexo, tipo, categoría y generación ya alcanza. Lo demás, después.',
    icono: IconPlus, color: 'petroleo',
  },
  potrero: {
    texto: 'Crear un potrero',
    ayuda: 'Después lo podés dibujar en el mapa satelital.',
    icono: IconMap, color: 'verde',
  },
  tarea: {
    texto: 'Anotar una tarea para después',
    ayuda: 'Una vacuna, un herrado: lo que no te querés olvidar.',
    icono: IconCalendarPlus, color: 'blue',
  },
  evento: {
    texto: 'Registrar un evento a varios animales',
    ayuda: 'Vacunar o desparasitar a muchos de una vez.',
    icono: IconClipboardPlus, color: 'blue',
  },
  lote: {
    texto: 'Armar un lote',
    ayuda: 'Un grupo de animales que se maneja junto, esté en el potrero que esté.',
    icono: IconUsersGroup, color: 'grape',
  },
  plan: {
    texto: 'Mirar mi plan',
    ayuda: 'Cuántos animales te permite y hasta cuándo va la prueba.',
    icono: IconCreditCard, color: 'gray',
  },
};

interface Props {
  pasos: PasoGuia[];
  hayAnimales: boolean;
  onElegir: (paso: PasoGuia, accion: AccionGuia) => void;
  /** Dos columnas en escritorio, una en el celular. */
  columnas: 1 | 2;
}

/**
 * "¿Qué querés hacer?": la guía de primeros pasos de Inicio, adaptada de
 * RodeoControl. Qué renglones lleva y cuándo se apaga lo decide
 * `src/bienvenida.ts`; esto sólo dibuja.
 *
 * Renglones y no botones grandes: seis botones de 64px eran una pared que
 * había que scrollear para ver el último. Cada renglón es un único blanco
 * táctil (ícono + qué es + para qué) con la flecha que dice "esto lleva a
 * algún lado". Sin porcentaje ni medallas: es una lista de tareas, que es un
 * objeto que ya se entiende.
 */
function GuiaPrimerosPasos({ pasos, hayAnimales, onElegir, columnas }: Props) {
  return (
    <Paper withBorder radius="md" p="md" style={{ borderLeft: '4px solid var(--mantine-color-petroleo-6)' }}>
      <Stack gap="sm">
        <Box>
          <Text fw={700} size="lg" lh={1.25}>¿Qué querés hacer?</Text>
          <Text size="sm" c="gray.7">
            Para dejar tu campo listo. Cada paso desaparece de acá cuando lo hacés.
          </Text>
        </Box>

        <SimpleGrid cols={columnas} spacing="sm" verticalSpacing="sm">
          {pasos.map((paso) => {
            const r = RENGLON[paso];
            const Icono = r.icono;
            // Sin animales, "Registrar un evento" lleva al alta y lo dice:
            // mandarlo a una lista vacía es un callejón sin salida.
            const ayuda = requierePrimeroUnAnimal(paso, hayAnimales)
              ? 'Primero cargá un animal: te llevamos al alta.'
              : r.ayuda;
            return (
              <ItemLista
                key={paso}
                izquierda={
                  <ThemeIcon size={40} radius="md" variant="light" color={r.color} aria-hidden>
                    <Icono size={22} stroke={1.8} />
                  </ThemeIcon>
                }
                primario={r.texto}
                secundario={ayuda}
                fin={<IconChevronRight size={20} stroke={2} aria-hidden />}
                onClick={() => onElegir(paso, accionDePaso(paso, hayAnimales))}
              />
            );
          })}
        </SimpleGrid>
      </Stack>
    </Paper>
  );
}

export default GuiaPrimerosPasos;
