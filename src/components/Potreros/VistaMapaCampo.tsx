import { Suspense, lazy } from 'react';
import {
  Box,
  Button,
  Center,
  Group,
  Loader,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconArrowLeft, IconCheck, IconMapPin } from '@tabler/icons-react';
import { esPoligonoValido, type PoligonoPotrero } from '../../geo';
import type { Potrero } from '../../types';

// El mapa se baja sólo cuando alguien entra a esta pantalla: Leaflet + Geoman
// pesan y la app se usa a campo con mala señal. Ver el encabezado de
// `MapaPotreros.tsx` — no convertir esto en un import estático.
const MapaPotreros = lazy(() => import('../MapaPotreros'));

export type ModoMapa = 'ver' | 'dibujar' | 'editar';

interface Props {
  campoId: string;
  potreros: Potrero[];
  /** Si ya llegaron los potreros de ESTE campo (ver el comentario de abajo). */
  potrerosListos: boolean;
  modo: ModoMapa;
  /** A qué potrero le estamos poniendo o corrigiendo la forma. */
  dibujandoPara: Potrero | null;
  onCambiarModo: (modo: ModoMapa) => void;
  onDibujado: (geometria: PoligonoPotrero, hectareas: number) => void;
  onEditado: (id: string, geometria: PoligonoPotrero, hectareas: number) => void;
  onSeleccionar: (potrero: Potrero) => void;
  onVolver: () => void;
}

/**
 * El mapa del establecimiento, en pantalla completa.
 *
 * Vivía arriba de la lista de potreros y ocupaba media pantalla en cada
 * entrada, hubiera o no algo dibujado. Ahora es un destino propio al que se
 * entra desde el botón "Ver mapa del campo": el que va a mirar el mapa lo
 * quiere grande, y el que entra a registrar una labor no lo necesita en el
 * medio. Es la misma decisión que separó la ficha del potrero de la lista.
 */
function VistaMapaCampo({
  campoId,
  potreros,
  potrerosListos,
  modo,
  dibujandoPara,
  onCambiarModo,
  onDibujado,
  onEditado,
  onSeleccionar,
  onVolver,
}: Props) {
  // Mismo corte que el resto de la app: abajo de 62em el sidebar ya se comió el
  // ancho y el mapa necesita ser más bajo para que abajo se siga viendo que hay
  // contenido.
  const esAngosto = useMediaQuery('(max-width: 62em)');
  const altoMapa = esAngosto ? 380 : 560;

  const sinDibujar = potreros.filter((p) => !esPoligonoValido(p.geometria)).length;

  const cargandoMapa = (
    <Center h={altoMapa} bg="gray.1" style={{ borderRadius: 8 }}>
      <Stack align="center" gap="xs">
        <Loader />
        <Text size="sm" c="dimmed">Cargando el mapa…</Text>
      </Stack>
    </Center>
  );

  return (
    <Stack gap="md">
      <Group justify="space-between" wrap="wrap" gap="sm">
        <Group gap="sm" wrap="nowrap">
          {/* La flecha sola no dice "volver" a quien no tiene el modelo mental
              del navegador: va con la palabra al lado. */}
          <Button
            variant="light"
            color="gray"
            leftSection={<IconArrowLeft size={20} />}
            onClick={onVolver}
          >
            Volver
          </Button>
          <div>
            <Title order={4}>Mapa del campo</Title>
            <Text size="sm" c="dimmed">
              {sinDibujar > 0
                ? `${sinDibujar} potrero${sinDibujar === 1 ? '' : 's'} sin dibujar todavía`
                : 'Tocá un potrero para abrir su ficha'}
            </Text>
          </div>
        </Group>

        {modo === 'ver' ? (
          <Button
            variant="light"
            leftSection={<IconMapPin size={18} />}
            onClick={() => onCambiarModo('dibujar')}
          >
            Dibujar potrero
          </Button>
        ) : (
          <Button
            variant="default"
            leftSection={<IconCheck size={18} />}
            onClick={() => onCambiarModo('ver')}
          >
            {modo === 'editar' ? 'Listo' : 'Cancelar'}
          </Button>
        )}
      </Group>

      {/* Instrucciones. El fondo teñido no es decoración: marca que la pantalla
          está esperando una acción del usuario (naranja), igual que el resto de
          los estados semánticos de la app. */}
      {modo === 'dibujar' && (
        <Box
          bg="orange.0"
          p="sm"
          style={{ borderLeft: '4px solid var(--mantine-color-orange-6)', borderRadius: 4 }}
        >
          <Text size="sm" c="gray.7">
            {dibujandoPara ? <>Dibujando <b>{dibujandoPara.nombre}</b>. </> : null}
            Tocá una por una las esquinas del potrero siguiendo el alambrado.
            Entre toque y toque podés mover el mapa y acercarlo. Para terminar,
            tocá de nuevo el primer punto.
          </Text>
        </Box>
      )}

      {modo === 'editar' && (
        <Box
          bg="orange.0"
          p="sm"
          style={{ borderLeft: '4px solid var(--mantine-color-orange-6)', borderRadius: 4 }}
        >
          <Text size="sm" c="gray.7">
            Arrastrá los puntos para corregir la forma. Cada cambio se guarda
            solo. Cuando termines, tocá <b>Listo</b>.
          </Text>
        </Box>
      )}

      {/* Dos esperas distintas con la misma cara, y está bien que así sea:
          primero llegan los potreros (para que el mapa abra ya encuadrado en el
          campo), después baja el chunk de Leaflet. Al usuario le da igual cuál
          de las dos está corriendo. */}
      {!potrerosListos ? (
        cargandoMapa
      ) : (
        <Suspense fallback={cargandoMapa}>
          <MapaPotreros
            // El `key` con el campo NO es adorno: sin él, cambiar de
            // establecimiento en el selector no remonta esta vista (ocupa el
            // mismo lugar del árbol), el mapa se queda encuadrado sobre el campo
            // anterior y los potreros del nuevo aparecen fuera de pantalla. Con
            // dos campos a 100 km, se ve satelital vacío y parece que el campo
            // nuevo no tiene nada dibujado.
            key={campoId}
            potreros={potreros}
            modo={modo}
            potreroEditandoId={dibujandoPara?.id ?? null}
            onDibujado={onDibujado}
            onEditado={onEditado}
            onSeleccionar={onSeleccionar}
            alto={altoMapa}
          />
        </Suspense>
      )}
    </Stack>
  );
}

export default VistaMapaCampo;
