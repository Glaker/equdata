import { useState } from 'react';
import { Button, Center, Paper, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';

interface Props {
  userId: string;
  onCreado: () => void;
}

function CrearEstablecimientoView({ userId, onCreado }: Props) {
  const [nombre, setNombre] = useState('');
  const [renspa, setRenspa] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCrear = async () => {
    if (nombre.trim() === '') return;

    setLoading(true);
    const { error } = await supabase
      .from('establecimientos')
      .insert({ nombre: nombre.trim(), renspa: renspa.trim() || null, user_id: userId });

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
            onChange={(e) => setNombre(e.currentTarget.value)}
            required
          />
          <TextInput
            label="RENSPA"
            placeholder="11.222.3.33333/44"
            description="Opcional — podés completarlo después."
            value={renspa}
            onChange={(e) => setRenspa(e.currentTarget.value)}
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
