import { useEffect, useState } from 'react';
import { Paper, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { useCaballos } from '../hooks/useCaballos';
import ListadoCaballos from '../components/ListadoCaballos';
import { CRITERIOS_VACIOS, filtrarCaballos } from '../busqueda';
import type { CriteriosBusqueda } from '../busqueda';
import { LABEL_ESTADO_PLURAL } from '../formato';
import { ESTADOS_INACTIVOS, esCaballoActivo } from '../types';

interface Props {
  campoId: string;
  onVerFicha: (id: string) => void;
}

/**
 * Historial de bajas: los animales que salieron del campo (vendidos, muertos)
 * o que se dieron de baja por error de carga.
 *
 * Es una vista aparte y no un filtro dentro de Hacienda porque son dos listas
 * que se miran en momentos distintos, y porque el conmutador dejaba al usuario
 * parado en "bajas" sin darse cuenta.
 *
 * Mismo diseño que Hacienda Activa a propósito: se aprende una vez. Lo único
 * que cambia es qué se cuenta arriba y que acá sí hay filtro por motivo.
 */
function BajasView({ campoId, onVerFicha }: Props) {
  const { caballos, loading, fetchCaballos } = useCaballos();

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  // Contrario exacto de la hacienda activa, derivado del mismo helper: si
  // algún día se agrega un estado nuevo, las dos vistas se enteran juntas.
  const bajas = caballos.filter((c) => !esCaballoActivo(c));

  // Los criterios viven en la vista para que el listado sea el mismo
  // componente controlado que usa Hacienda. Acá no hay orden ni favoritos:
  // fijar arriba un animal vendido no le sirve a nadie.
  const [criterios, setCriterios] = useState<CriteriosBusqueda>(CRITERIOS_VACIOS);
  const visibles = filtrarCaballos(bajas, criterios);

  return (
    <Stack gap="md">
      <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
        <Paper withBorder p="md" radius="md">
          <Text size="sm" c="dimmed">Total de bajas</Text>
          <Title order={3}>{bajas.length}</Title>
        </Paper>
        {/* Un conteo por motivo, salido de ESTADOS_INACTIVOS y no de una lista
            escrita a mano: vender diez animales y perder dos no es lo mismo
            aunque las dos cosas sean una baja. */}
        {ESTADOS_INACTIVOS.map((estado) => (
          <Paper key={estado} withBorder p="md" radius="md">
            <Text size="sm" c="dimmed">{LABEL_ESTADO_PLURAL[estado]}</Text>
            <Title order={3}>{bajas.filter((c) => c.estado === estado).length}</Title>
          </Paper>
        ))}
      </SimpleGrid>

      <Stack gap={2}>
        <Title order={4}>Animales dados de baja</Title>
        {/* Que el historial sobrevive a la baja no es obvio: sin esta línea, el
            usuario no tiene por qué saber que puede entrar a la ficha de un
            animal vendido y ver sus eventos y sus movimientos. */}
        <Text size="sm" c="dimmed">
          Conservan todo su historial. Tocá un animal para ver su ficha completa.
        </Text>
      </Stack>

      <ListadoCaballos
        caballos={bajas}
        visibles={visibles}
        criterios={criterios}
        onCriterios={setCriterios}
        loading={loading}
        conMotivoBaja
        textoSinAnimales="No hay animales dados de baja."
        onVerFicha={onVerFicha}
      />
    </Stack>
  );
}

export default BajasView;
