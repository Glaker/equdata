import { useEffect, useState } from 'react';
import { Button, Group, Loader, Paper, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertTriangle, IconArrowLeft } from '@tabler/icons-react';
import { supabase } from '../supabase';
import { useSuscripcion } from '../hooks/useSuscripcion';
import type { LimiteResultado } from '../hooks/useSuscripcion';
import CaballoForm from '../components/CaballoForm';
import type { CaballoPayload } from '../types';

interface Props {
  campoId: string;
  onVolver: () => void;
  onCreado: () => void;
}

/**
 * Alta de un animal. Los campos y las validaciones viven en CaballoForm,
 * compartido con la edición desde la ficha; acá queda solo lo propio del
 * alta: verificar el límite del plan e insertar.
 *
 * El límite se chequea al entrar y no recién al guardar: hacer llenar veinte
 * campos para después avisar que no entra es la peor forma de darse cuenta.
 * El chequeo al guardar igual se mantiene, porque entre que se abre el
 * formulario y se manda pudo entrar otro animal desde otro dispositivo.
 */
function AltaCaballoView({ campoId, onVolver, onCreado }: Props) {
  const { verificarLimite } = useSuscripcion();
  const [cupo, setCupo] = useState<LimiteResultado | null>(null);

  useEffect(() => {
    verificarLimite(campoId).then(setCupo);
  }, [campoId]);

  const handleGuardar = async (payload: CaballoPayload): Promise<boolean> => {
    // Solo al crear: editar un animal existente no cambia el total.
    const { permitido, limite, actual } = await verificarLimite(campoId);
    if (!permitido) {
      setCupo({ permitido, limite, actual });
      notifications.show({
        title: 'Este establecimiento llegó a su límite',
        message: `Tu plan permite ${limite} animales activos por establecimiento.`,
        color: 'orange',
        autoClose: 8000,
      });
      return false;
    }

    const { error } = await supabase.from('caballos').insert({
      ...payload,
      estado: 'ACTIVO',
      establecimiento_id: campoId,
    });

    if (error) {
      notifications.show({ message: error.message, color: 'red' });
      return false;
    }
    notifications.show({ title: 'Animal registrado', message: '', color: 'verde' });
    onCreado();
    return true;
  };

  if (!cupo) {
    return (
      <Group justify="center" p="xl">
        <Loader />
      </Group>
    );
  }

  if (!cupo.permitido) {
    return (
      <Stack gap="md">
        <Button
          variant="subtle"
          leftSection={<IconArrowLeft size={18} />}
          onClick={onVolver}
          style={{ alignSelf: 'flex-start' }}
        >
          Volver
        </Button>

        {/* Fondo teñido = requiere acción, con el naranja del límite de plan. */}
        <Paper
          withBorder
          p="lg"
          radius="md"
          bg="orange.0"
          style={{ borderLeft: 'var(--mantine-color-orange-6) 4px solid' }}
        >
          <Group gap="sm" mb="xs" wrap="nowrap">
            <IconAlertTriangle size={24} color="var(--mantine-color-orange-6)" />
            <Title order={4}>Este establecimiento llegó a su límite</Title>
          </Group>
          <Text c="gray.7">
            Tu plan permite {cupo.limite} animales activos por establecimiento y
            este ya tiene {cupo.actual}. El límite es de cada establecimiento por
            separado: tener lugar en otro campo no libera cupo en este.
          </Text>
          <Text c="gray.7" mt="sm">
            Los animales vendidos o muertos no ocupan lugar, así que dar de baja
            los que ya no están libera cupo. Para cargar más de {cupo.limite}{' '}
            animales activos hay que ampliar el plan.
          </Text>
        </Paper>
      </Stack>
    );
  }

  return (
    <CaballoForm
      campoId={campoId}
      titulo="Nuevo animal"
      textoBoton="Guardar animal"
      onVolver={onVolver}
      onGuardar={handleGuardar}
    />
  );
}

export default AltaCaballoView;
