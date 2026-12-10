import { Button, CopyButton, Group, Modal, Stack, Text } from '@mantine/core';
import { IconCheck, IconCopy, IconMail } from '@tabler/icons-react';
import { EMAIL_SOPORTE, linkMailSoporte } from '../pago';

interface Props {
  opened: boolean;
  onClose: () => void;
  /** Para el mensaje armado: soporte sabe de qué campo le escriben sin preguntar. */
  nombreCampo: string;
  nombreUsuario: string;
}

/**
 * Contacto con soporte (sección SOPORTE del menú, como en RodeoControl).
 *
 * El botón abre el programa de mail con el asunto y un comienzo de mensaje ya
 * escritos: quien escribe desde el campo no tiene que acordarse de decir de
 * qué campo es. La dirección va además a la vista y con "Copiar": en muchas
 * computadoras no hay programa de mail configurado, y ahí el botón no abre
 * nada — sin la dirección escrita, el usuario se queda sin forma de escribir.
 */
function ModalContacto({ opened, onClose, nombreCampo, nombreUsuario }: Props) {
  const datos = [
    nombreUsuario ? `Nombre: ${nombreUsuario}` : null,
    nombreCampo ? `Campo: ${nombreCampo}` : null,
  ].filter((l): l is string => l !== null);
  const mensaje = [
    'Hola, les escribo desde CabalData.',
    '',
    ...datos,
    ...(datos.length ? [''] : []),
    'Mi consulta es:',
    '',
  ].join('\n');

  return (
    <Modal opened={opened} onClose={onClose} title="Contacto" centered>
      <Stack gap="md">
        <Text size="sm">
          Escribinos y te ayudamos. Te respondemos al mismo mail desde el que nos escribas.
        </Text>
        <Stack gap="sm" align="center">
          <Button
            component="a"
            href={linkMailSoporte('Consulta sobre CabalData', mensaje)}
            leftSection={<IconMail size={20} />}
            size="md"
            fullWidth
            onClick={onClose}
          >
            Mandarnos un mail
          </Button>
          <Group gap="xs" justify="center">
            <Text size="sm" fw={500}>{EMAIL_SOPORTE}</Text>
            <CopyButton value={EMAIL_SOPORTE} timeout={2000}>
              {({ copied, copy }) => (
                <Button
                  variant="subtle"
                  color={copied ? 'green' : 'petroleo'}
                  size="sm"
                  leftSection={copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                  onClick={copy}
                >
                  {copied ? 'Copiado' : 'Copiar'}
                </Button>
              )}
            </CopyButton>
          </Group>
        </Stack>
      </Stack>
    </Modal>
  );
}

export default ModalContacto;
