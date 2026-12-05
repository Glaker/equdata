import { useState } from 'react';
import { Alert, Button, Stack, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconArrowRight } from '@tabler/icons-react';
import {
  DIGITOS_CODIGO_CAMPO, codigoCampoCompleto, formatearCodigoCampo, textoEntroAlCampo,
  textoRechazoCodigo,
} from '../codigoCampo';
import type { ResultadoEntrarConCodigo } from '../hooks/useEstablecimientos';

interface Props {
  /**
   * Llama a `entrarConCodigo` de la instancia de `useEstablecimientos` de App,
   * no de una propia: es la que recarga la lista de campos que App mira. Si
   * entró, la recarga ya pasó cuando esto vuelve.
   */
  onEntrar: (codigo: string) => Promise<ResultadoEntrarConCodigo>;
  /** Desde Mis Establecimientos (ya tiene campos), no desde la bienvenida:
   *  cambia el texto de dos rechazos. */
  dentroDeLaApp?: boolean;
}

/**
 * Entrar a un campo ajeno con el código de 6 números (migración 023). Lo usan
 * la bienvenida —quien todavía no está en ningún campo— y Mis Establecimientos
 * ("Entrar a otro campo").
 *
 * El código va en UN solo campo grande y no en seis cajitas (`PinInput`): con
 * el dedo, a pleno campo, se salta de una caja a otra sin querer. Mismo
 * criterio que RodeoControl.
 *
 * No es un `<form>`: la bienvenida ya es uno y un form adentro de otro es HTML
 * inválido. Enter se atiende a mano.
 */
export default function EntrarConCodigo({ onEntrar, dentroDeLaApp = false }: Props) {
  const [codigo, setCodigo] = useState('');
  const [entrando, setEntrando] = useState(false);
  const [error, setError] = useState<{ titulo: string; texto: string } | null>(null);

  const completo = codigoCampoCompleto(codigo);

  const entrar = async () => {
    if (!completo || entrando) return;
    setError(null);
    setEntrando(true);
    const r = await onEntrar(codigo);
    if (r.estado === 'ok') {
      // La pantalla que llamó puede haberse desmontado con la recarga: el
      // aviso va por notificación, que vive afuera de ella.
      notifications.show({ color: 'verde', message: textoEntroAlCampo(r.nombre, r.rol), autoClose: 8000 });
      return;
    }
    setEntrando(false);
    setError(textoRechazoCodigo(r.estado === 'rechazado' ? r.motivo : 'error', dentroDeLaApp));
  };

  return (
    <Stack gap="md">
      {error && (
        <Alert icon={<IconAlertCircle size={22} />} title={error.titulo} color="red" variant="light">
          {error.texto}
        </Alert>
      )}

      {/* `one-time-code`: si el código llegó por mensaje, el teclado del
          teléfono lo ofrece arriba. Se muestra "482 913" mientras se escribe.
          Sin ejemplo adentro: un "482 913" gris se leía como un código ya
          cargado. Los números van grandes y centrados, como se dictan. */}
      <TextInput
        label="Código del campo"
        description={`Los ${DIGITOS_CODIGO_CAMPO} números que te pasó el dueño o el administrador del campo.`}
        inputWrapperOrder={['label', 'input', 'description', 'error']}
        size="lg"
        inputMode="numeric"
        autoComplete="one-time-code"
        value={codigo}
        onChange={(e) => {
          setCodigo(formatearCodigoCampo(e.currentTarget.value));
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void entrar();
          }
        }}
        styles={{ input: { fontSize: 28, letterSpacing: '0.12em', textAlign: 'center', fontWeight: 700 } }}
      />

      <Button
        size="lg"
        fullWidth
        rightSection={<IconArrowRight size={20} />}
        disabled={!completo}
        loading={entrando}
        onClick={() => void entrar()}
      >
        Entrar al campo
      </Button>
    </Stack>
  );
}
