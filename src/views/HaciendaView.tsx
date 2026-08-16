import { useEffect, useState } from 'react';
import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconFileTypeXls, IconPlus } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useCaballos } from '../hooks/useCaballos';
import { useFavoritos } from '../hooks/useFavoritos';
import ListadoCaballos from '../components/ListadoCaballos';
import {
  CRITERIOS_VACIOS,
  ORDEN_POR_DEFECTO,
  conFavoritosArriba,
  filtrarCaballos,
  opcionesDePotrero,
} from '../busqueda';
import type { CriteriosBusqueda, Orden } from '../busqueda';
import { descripcionHacienda } from '../informes';
import { esCaballoActivo } from '../types';

interface Props {
  campoId: string;
  /** Va impreso en el encabezado del informe descargable. */
  nombreCampo: string;
  onNuevo: () => void;
  onVerFicha: (id: string) => void;
}

function HaciendaView({ campoId, nombreCampo, onNuevo, onVerFicha }: Props) {
  const { caballos, loading, fetchCaballos } = useCaballos();
  const { favoritos, alternar } = useFavoritos(campoId);

  // Los criterios y el orden viven acá y no dentro del listado porque el
  // informe necesita exactamente la lista que se está viendo: si el filtrado
  // quedara encerrado en el componente, el botón de PDF no tendría de dónde
  // sacarla.
  const [criterios, setCriterios] = useState<CriteriosBusqueda>(CRITERIOS_VACIOS);
  const [orden, setOrden] = useState<Orden>(ORDEN_POR_DEFECTO);
  const [generando, setGenerando] = useState(false);

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  // El historial de bajas vive en su propia vista (BajasView): acá sólo entra
  // la hacienda activa, sin conmutador.
  const activos = caballos.filter(esCaballoActivo);

  // Primero se filtra y recién después se acomodan los favoritos: así un
  // favorito que no pasa el filtro NO aparece. Un favorito que se saltea el
  // filtro convierte la lista en una mentira.
  const visibles = conFavoritosArriba(
    filtrarCaballos(activos, criterios, favoritos),
    favoritos,
    orden,
  );

  const handleDescargar = async () => {
    setGenerando(true);
    try {
      // El import es dinámico: la librería de Excel pesa y no tiene por qué
      // viajar en el bundle de alguien que nunca exporta. La primera vez tarda
      // un poco más.
      const { descargarExcelHacienda } = await import('../excel');
      const nombrePotrero = criterios.potreroId
        ? opcionesDePotrero(activos).find((o) => o.value === criterios.potreroId)?.label ?? null
        : null;

      await descargarExcelHacienda(visibles, {
        campo: nombreCampo,
        sufijoArchivo: dayjs().format('YYYY-MM-DD'),
        descripcion: descripcionHacienda(criterios, nombrePotrero),
      });
    } catch (e) {
      notifications.show({
        title: 'No se pudo generar el Excel',
        message: e instanceof Error ? e.message : 'Probá de nuevo en un momento.',
        color: 'red',
      });
    } finally {
      setGenerando(false);
    }
  };

  return (
    <Stack gap="md">
      {/*
        El conteo va al lado del título y no en tarjetas aparte.
        Antes eran tres cajas (hacienda activa, machos, hembras) que ocupaban
        una franja entera de pantalla para tres números que se miran una vez.
        El único que se consulta seguido —cuántos animales hay— entra en la
        misma línea; el desglose por sexo se obtiene filtrando, que además dice
        cuáles son y no sólo cuántos.

        El número NO cambia con los filtros: es el tamaño del campo. Cuánto
        muestra el filtro lo dice el "Mostrando X de Y" de la tarjeta de abajo.
      */}
      <Group justify="space-between" align="center" wrap="wrap" gap="sm">
        {/* El conteo pegado al título, no centrado en la pantalla: es parte de
            lo que el título dice —cuántos animales tiene ESTA hacienda—, así
            que se lee de corrido en vez de obligar a cruzar la pantalla. */}
        <Group gap="sm" align="center" wrap="nowrap">
          <Title order={3}>Hacienda Activa</Title>
          <Paper
            withBorder
            radius="md"
            px="md"
            py={6}
            bg="marino.0"
            style={{ borderColor: 'var(--mantine-color-marino-2)' }}
          >
            <Text size="lg" fw={700} c="marino.7" style={{ whiteSpace: 'nowrap' }}>
              {activos.length} {activos.length === 1 ? 'animal' : 'animales'}
            </Text>
          </Paper>
        </Group>

        <Group gap="sm" wrap="nowrap">
          <Button
            variant="default"
            leftSection={<IconFileTypeXls size={18} />}
            loading={generando}
            disabled={visibles.length === 0}
            onClick={handleDescargar}
          >
            Generar Excel
          </Button>
          <Button leftSection={<IconPlus size={18} />} onClick={onNuevo}>
            Nuevo animal
          </Button>
        </Group>
      </Group>

      <ListadoCaballos
        caballos={activos}
        visibles={visibles}
        criterios={criterios}
        onCriterios={setCriterios}
        loading={loading}
        textoSinAnimales="No hay animales registrados todavía."
        onVerFicha={onVerFicha}
        orden={orden}
        onOrden={setOrden}
        favoritos={favoritos}
        onAlternarFavorito={alternar}
      />
    </Stack>
  );
}

export default HaciendaView;
