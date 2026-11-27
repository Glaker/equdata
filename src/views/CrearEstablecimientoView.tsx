import { useState } from 'react';
import { Button, Center, Paper, Stack, Text, Title } from '@mantine/core';
import CamposEstablecimiento from '../components/CamposEstablecimiento';
import type { FormEstablecimiento } from '../components/CamposEstablecimiento';
import { useEstablecimientos } from '../hooks/useEstablecimientos';
import { esquemaEstablecimiento, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';

interface Props {
  userId: string;
  onCreado: () => void;
}

/**
 * Onboarding: primer campo del usuario. El alta en sí (y la creación de la
 * fila de suscripción si todavía no tiene) vive en `crearEstablecimiento` del
 * hook, compartida con "Mis Establecimientos" — acá no se reimplementa.
 *
 * Es el único alta que NO verifica el límite del plan: sin fila en
 * `suscripciones` no hay límite contra el cual comparar, y bloquear el primer
 * campo dejaría al usuario sin poder entrar a la app.
 */
function CrearEstablecimientoView({ userId, onCreado }: Props) {
  const { crearEstablecimiento } = useEstablecimientos();
  const [form, setForm] = useState<FormEstablecimiento>({ nombre: '', renspa: '' });
  const [loading, setLoading] = useState(false);
  const [errores, setErrores] = useState<ErroresCampo>({});

  const handleCrear = async () => {
    // Antes esto era `if (nombre.trim() === '') return;`: el botón no hacía
    // nada y no decía por qué. En la primera pantalla de la app, eso se lee
    // como que el sistema está roto.
    const resultado = validar(esquemaEstablecimiento, form);
    if (!resultado.ok) {
      setErrores(resultado.errores);
      return;
    }

    setErrores({});
    setLoading(true);
    const ok = await crearEstablecimiento(userId, resultado.datos);
    setLoading(false);

    if (ok) onCreado();
  };

  return (
    <Center h="100vh">
      <Paper withBorder p="xl" radius="md" w={400}>
        <Stack gap="sm">
          <Title order={3} c="petroleo.6">Crear tu primer campo</Title>
          <Text c="dimmed" size="sm">
            Ingresá los datos de tu establecimiento para comenzar.
          </Text>
          <CamposEstablecimiento
            valores={form}
            setValores={setForm}
            errores={errores}
            setErrores={setErrores}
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
