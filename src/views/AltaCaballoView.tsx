import Cargando from '../components/Cargando';
import { mensajeDeError } from '../errores';
import { useEffect, useState } from 'react';
import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertTriangle, IconArrowLeft } from '@tabler/icons-react';
import { supabase } from '../supabase';
import { useSuscripcion } from '../hooks/useSuscripcion';
import { useCroquis } from '../hooks/useCroquis';
import { CROQUIS_VACIO } from '../croquis';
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
  const { subirFoto, guardar: guardarCroquis } = useCroquis();
  const [cupo, setCupo] = useState<LimiteResultado | null>(null);

  useEffect(() => {
    verificarLimite(campoId).then(setCupo);
  }, [campoId]);

  const handleGuardar = async (
    payload: CaballoPayload,
    fotoCroquis: File | null,
  ): Promise<boolean> => {
    // Solo al crear: editar un animal existente no cambia el total.
    const { permitido, limite, actual } = await verificarLimite(campoId);
    if (!permitido) {
      setCupo({ permitido, limite, actual });
      notifications.show({
        title: 'El plan llegó a su límite de animales',
        message: `El plan permite ${limite} animales activos entre todos los campos del dueño.`,
        color: 'orange',
        autoClose: 8000,
      });
      return false;
    }

    // `select('id')` porque la foto lo necesita: la ruta del bucket es
    // `{campo}/{caballo}.{ext}` y de esa convención depende toda la seguridad
    // del bucket (las policies leen el id del campo de la primera carpeta), así
    // que no se puede subir nada antes de que el animal exista.
    const { data, error } = await supabase
      .from('caballos')
      .insert({ ...payload, estado: 'ACTIVO', establecimiento_id: campoId })
      .select('id')
      .single();

    if (error || !data) {
      notifications.show({ message: mensajeDeError(error, 'No se pudo crear el animal.'), color: 'red' });
      return false;
    }

    // La foto va DESPUÉS y aparte, y su fracaso NO cancela el alta: el animal
    // ya está creado y volver atrás sería borrarlo por una foto. Se avisa con
    // un error explícito en vez de dejarlo pasar en silencio —misma regla que
    // la tarjeta de croquis de la ficha— y se dice dónde reintentar, porque el
    // formulario de alta ya no vuelve a estar disponible para ese animal.
    if (fotoCroquis) {
      const subida = await subirFoto(campoId, data.id, fotoCroquis);
      if ('error' in subida) {
        notifications.show({
          title: 'El animal se creó, pero la foto no se pudo subir',
          message: `${subida.error} Podés volver a subirla desde la ficha del animal.`,
          color: 'orange',
          autoClose: 10000,
        });
      } else {
        // Se guarda la RUTA y no una URL firmada: la firma vence en una hora y
        // una URL guardada en la base deja de funcionar sola.
        const falla = await guardarCroquis(data.id, {
          ...CROQUIS_VACIO,
          fotoUrl: subida.ruta,
        });
        if (falla) {
          notifications.show({
            title: 'El animal se creó, pero la foto no quedó asociada',
            message: `${falla} Podés volver a subirla desde la ficha del animal.`,
            color: 'orange',
            autoClose: 10000,
          });
        }
      }
    }

    notifications.show({ title: 'Animal registrado', message: '', color: 'verde' });
    onCreado();
    return true;
  };

  if (!cupo) {
    return (
      <Cargando que="el formulario" />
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
            <Title order={4}>El plan llegó a su límite de animales</Title>
          </Group>
          {/* El cupo es el TOTAL de la cuenta (migración 022): decir "entre
              todos los campos" explica por qué no deja cargar en un campo que
              tiene pocos animales. */}
          <Text c="gray.7">
            El plan permite {cupo.limite} animales activos entre todos los
            campos del dueño, y ya hay {cupo.actual} cargados.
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
