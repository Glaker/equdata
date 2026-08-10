import { useState } from 'react';
import { Button, Center, Paper, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import { esquemaEstablecimiento, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';

interface Props {
  userId: string;
  onCreado: () => void;
}

function CrearEstablecimientoView({ userId, onCreado }: Props) {
  const [nombre, setNombre] = useState('');
  const [renspa, setRenspa] = useState('');
  const [loading, setLoading] = useState(false);
  const [errores, setErrores] = useState<ErroresCampo>({});

  const handleCrear = async () => {
    // Antes esto era `if (nombre.trim() === '') return;`: el botón no hacía
    // nada y no decía por qué. En la primera pantalla de la app, eso se lee
    // como que el sistema está roto.
    const resultado = validar(esquemaEstablecimiento, { nombre, renspa });
    if (!resultado.ok) {
      setErrores(resultado.errores);
      return;
    }

    setErrores({});
    setLoading(true);
    const { error } = await supabase
      .from('establecimientos')
      .insert({
        nombre: resultado.datos.nombre,
        renspa: resultado.datos.renspa,
        user_id: userId,
      });

    if (error) {
      notifications.show({ title: 'Error', message: error.message, color: 'red' });
      setLoading(false);
      return;
    }

    const { error: errorSuscripcion } = await supabase
      .from('suscripciones')
      .insert({ user_id: userId });
    if (errorSuscripcion) {
      console.warn(errorSuscripcion);
    }

    setLoading(false);
    onCreado();
  };

  return (
    <Center h="100vh">
      <Paper withBorder p="xl" radius="md" w={400}>
        <Stack gap="sm">
          <Title order={3} c="marino.6">Crear tu primer campo</Title>
          <Text c="dimmed" size="sm">
            Ingresá los datos de tu establecimiento para comenzar.
          </Text>
          <TextInput
            label="Nombre del campo"
            placeholder="Haras El Ombú"
            value={nombre}
            onChange={(e) => {
              setNombre(e.currentTarget.value);
              setErrores((prev) => sinError(prev, 'nombre'));
            }}
            required
            error={errores.nombre}
          />
          <TextInput
            label="RENSPA"
            placeholder="11.222.3.33333/44"
            description="Opcional — podés completarlo después."
            value={renspa}
            onChange={(e) => {
              setRenspa(e.currentTarget.value);
              setErrores((prev) => sinError(prev, 'renspa'));
            }}
            error={errores.renspa}
          />
          <Button fullWidth mt="xs" loading={loading} onClick={handleCrear}>
            Crear campo
          </Button>
        </Stack>
      </Paper>
    </Center>
  );
}

export default CrearEstablecimientoView;
