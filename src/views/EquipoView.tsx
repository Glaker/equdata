import { useEffect, useState } from 'react';
import {
  Alert,
  Anchor,
  Badge,
  Button,
  CopyButton,
  Group,
  Modal,
  Paper,
  Radio,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconAlertTriangle,
  IconBrandWhatsapp,
  IconCheck,
  IconCopy,
  IconKey,
  IconStethoscope,
  IconTool,
  IconUserPlus,
  IconUserShield,
  IconUsers,
} from '@tabler/icons-react';
import Cargando from '../components/Cargando';
import EncabezadoVista from '../components/EncabezadoVista';
import ModalFormulario from '../components/ModalFormulario';
import TituloTarjeta from '../components/TituloTarjeta';
import ItemLista, { Lista } from '../components/ItemLista';
import { useEquipo } from '../hooks/useEquipo';
import {
  DIGITOS_CODIGO_CAMPO, HORAS_CODIGO_CAMPO, formatearCodigoCampo, linkWhatsAppCodigoCampo, venceCodigoCampo,
} from '../codigoCampo';
import { DESCRIPCION_ROL, LABEL_ROL, fechaArgentina, soloDigitos } from '../formato';
import { telefonoInternacional } from '../telefono';
import { ROLES_MIEMBRO, colorRol } from '../types';
import type { MiembroCampo, RolMiembro } from '../types';

interface Props {
  campoId: string;
  nombreCampo: string;
}

/** Un ícono por rol, siempre al lado de su nombre: el ícono solo no dice nada. */
const ICONO_ROL: Record<RolMiembro, typeof IconTool> = {
  PEON: IconTool,
  VETERINARIO: IconStethoscope,
  ADMINISTRADOR: IconUserShield,
};

/** Cómo se nombra a alguien: nombre y apellido de su "Mi cuenta", si no el
 *  apodo que le puso el campo, si no el email. Nunca en blanco. */
function nombreDe(m: MiembroCampo): string {
  const completo = [m.nombre, m.apellido].filter(Boolean).join(' ').trim();
  return completo || m.apodo?.trim() || m.email;
}

/** "05/12/2026" a partir de un timestamp, en el día de Argentina. */
const diaDe = (iso: string): string => fechaArgentina(iso).split('-').reverse().join('/');

/**
 * Equipo del campo: quiénes trabajan, con qué rol, y cómo se suma a alguien.
 * Portado de la pantalla Equipo de RodeoControl, con UNA diferencia pedida por
 * Gero: sólo el código de 6 números, sin link (migración 023).
 *
 * Es sólo para el dueño y los administradores (el destino es `soloAdmin` en
 * navegacion.ts). Igual no depende de eso: `obtener_miembros_campo` no le
 * devuelve nada a otro rol y `generar_codigo_campo` lo rechaza.
 *
 * El dueño no aparece en la lista: no es un miembro (no tiene fila en
 * `campo_miembros`) y nadie lo puede sacar ni cambiar.
 */
export default function EquipoView({ campoId, nombreCampo }: Props) {
  const {
    miembros, invitaciones, loading, fetchEquipo,
    generarCodigo, anularCodigo, guardarApodo, quitarMiembro,
  } = useEquipo();

  useEffect(() => {
    void fetchEquipo(campoId);
  }, [campoId, fetchEquipo]);

  // --- Invitar ---------------------------------------------------------------
  const [invitarAbierto, { open: abrirInvitar, close: cerrarInvitar }] = useDisclosure();
  /* Arranca SIN rol a propósito (igual que RodeoControl): preseleccionado en
     Peón, un dueño apurado le manda un código de peón a quien iba a ser su
     administrador, y lo descubre cuando el otro no ve la caja. */
  const [rol, setRol] = useState<RolMiembro | ''>('');
  const [generando, setGenerando] = useState(false);
  const [generado, setGenerado] = useState<{ codigo: string; expira: string; rol: RolMiembro } | null>(null);

  const invitar = () => {
    setRol('');
    setGenerado(null);
    abrirInvitar();
  };

  const sacarCodigo = async () => {
    if (!rol || generando) return;
    setGenerando(true);
    const r = await generarCodigo(campoId, rol);
    setGenerando(false);
    if (r.estado === 'ok') setGenerado({ codigo: r.codigo, expira: r.expira, rol });
  };

  // --- Anular un código --------------------------------------------------------
  const [anulando, setAnulando] = useState<string | null>(null);

  // --- Administrar a una persona -------------------------------------------
  const [personaId, setPersonaId] = useState<string | null>(null);
  const persona = miembros.find((m) => m.user_id === personaId) ?? null;
  const [apodo, setApodo] = useState('');
  const [guardandoApodo, setGuardandoApodo] = useState(false);
  const [confirmarSacar, setConfirmarSacar] = useState(false);
  const [sacando, setSacando] = useState(false);

  const abrirPersona = (m: MiembroCampo) => {
    setPersonaId(m.user_id);
    setApodo(m.apodo ?? '');
    setConfirmarSacar(false);
  };
  const cerrarPersona = () => {
    setPersonaId(null);
    setConfirmarSacar(false);
  };

  const origen = typeof window !== 'undefined' ? window.location.origin : '';

  // Sólo la primera carga: las recargas después de una acción no tapan la
  // vista (ver `loading` en useEquipo).
  if (loading) {
    return <Cargando que="el equipo" />;
  }

  return (
    <>
      <Stack gap="md">
        <EncabezadoVista
          titulo="Equipo"
          cifra={miembros.length > 0 ? miembros.length : undefined}
          subtitulo={`Quiénes trabajan en ${nombreCampo || 'el campo'} y qué puede hacer cada uno.`}
          acciones={(
            <Button leftSection={<IconUserPlus size={20} />} onClick={invitar}>
              Invitar a alguien
            </Button>
          )}
        />

        <Paper withBorder radius="md" p="md">
          <Stack gap="sm">
            <TituloTarjeta
              icono={<IconUsers size={20} />}
              texto="Quiénes trabajan en el campo"
              ayuda="Vos no aparecés: sos el dueño o administrás el campo."
            />
            {miembros.length === 0 ? (
              <Stack gap="xs" align="flex-start">
                <Text c="gray.7">
                  Todavía no sumaste a nadie. Invitá a tus peones, al veterinario o a
                  quien te ayude a administrar.
                </Text>
                <Button variant="light" leftSection={<IconUserPlus size={20} />} onClick={invitar}>
                  Invitar a alguien
                </Button>
              </Stack>
            ) : (
              <Lista plana>
                {miembros.map((m) => {
                  const Icono = ICONO_ROL[m.rol];
                  return (
                    <ItemLista
                      key={m.user_id}
                      plano
                      izquierda={(
                        <ThemeIcon size={36} radius="md" variant="light" color={colorRol(m.rol)} aria-hidden>
                          <Icono size={20} />
                        </ThemeIcon>
                      )}
                      primario={nombreDe(m)}
                      badges={<Badge color={colorRol(m.rol)} variant="light">{LABEL_ROL[m.rol]}</Badge>}
                      secundario={`${m.apodo && nombreDe(m) !== m.apodo ? `"${m.apodo}" · ` : ''}En el equipo desde el ${diaDe(m.created_at)}`}
                      derecha={(
                        <Button variant="subtle" onClick={() => abrirPersona(m)}>
                          Administrar
                        </Button>
                      )}
                      onClick={() => abrirPersona(m)}
                    />
                  );
                })}
              </Lista>
            )}
          </Stack>
        </Paper>

        {/* Los códigos que todavía nadie usó. Se ven enteros para volver a
            dictarlos (decisión de RodeoControl del 03/12) y se pueden anular:
            un código dictado al número equivocado se corta acá. */}
        {invitaciones.length > 0 && (
          <Paper withBorder radius="md" p="md">
            <Stack gap="sm">
              <TituloTarjeta
                icono={<IconKey size={20} />}
                texto="Códigos sin usar"
                ayuda={`Cada uno sirve para una sola persona y vence a las ${HORAS_CODIGO_CAMPO} horas.`}
              />
              <Lista plana>
                {invitaciones.map((inv) => (
                  <ItemLista
                    key={inv.id}
                    plano
                    primario={(
                      <Text span inherit ff="monospace" fz="lg">
                        {formatearCodigoCampo(inv.codigo ?? '')}
                      </Text>
                    )}
                    badges={<Badge color={colorRol(inv.rol)} variant="light">{LABEL_ROL[inv.rol]}</Badge>}
                    secundario={`Vence el ${venceCodigoCampo(inv.expires_at)}`}
                    derecha={(
                      <Button
                        variant="subtle"
                        color="red"
                        loading={anulando === inv.id}
                        onClick={async () => {
                          setAnulando(inv.id);
                          await anularCodigo(campoId, inv.id);
                          setAnulando(null);
                        }}
                      >
                        Anular código
                      </Button>
                    )}
                  />
                ))}
              </Lista>
            </Stack>
          </Paper>
        )}
      </Stack>

      {/* --- Invitar a alguien ------------------------------------------------ */}
      <ModalFormulario
        opened={invitarAbierto}
        onClose={cerrarInvitar}
        sucio={false}
        title="Invitar a alguien"
      >
        {generado ? (
          <Stack gap="md">
            <Text c="gray.7">
              Pasale este código a la persona. Lo pone al crear su cuenta (o en
              <b> Mis Establecimientos → Entrar a otro campo</b> si ya tiene una) y
              entra como <b>{LABEL_ROL[generado.rol]}</b>.
            </Text>
            <Paper radius="md" p="lg" bg="petroleo.0" ta="center">
              <Text fz={44} fw={700} ff="monospace" lh={1.1} style={{ letterSpacing: '0.08em' }}>
                {formatearCodigoCampo(generado.codigo)}
              </Text>
              <Text size="sm" c="gray.7" mt="xs">
                Vence el {venceCodigoCampo(generado.expira)} · sirve para una sola persona
              </Text>
            </Paper>
            <Button
              component="a"
              href={linkWhatsAppCodigoCampo(nombreCampo, generado.codigo, generado.rol, origen)}
              target="_blank"
              rel="noopener noreferrer"
              color="verde"
              leftSection={<IconBrandWhatsapp size={20} />}
            >
              Mandar por WhatsApp
            </Button>
            <CopyButton value={generado.codigo}>
              {({ copied, copy }) => (
                <Button
                  variant="light"
                  leftSection={copied ? <IconCheck size={20} /> : <IconCopy size={20} />}
                  onClick={copy}
                >
                  {copied ? 'Código copiado' : 'Copiar el código'}
                </Button>
              )}
            </CopyButton>
            <Button variant="default" onClick={cerrarInvitar}>Listo, cerrar</Button>
          </Stack>
        ) : (
          <Stack gap="md">
            <Radio.Group
              value={rol || null}
              onChange={(v) => setRol(v as RolMiembro)}
              label={<Text fw={700}>¿Qué va a hacer en el campo?</Text>}
            >
              <Stack gap="xs" mt="xs">
                {ROLES_MIEMBRO.map((r) => {
                  const Icono = ICONO_ROL[r];
                  return (
                    <Radio.Card key={r} value={r} radius="md" p="sm" withBorder>
                      <Group gap="sm" wrap="nowrap" align="center">
                        <Radio.Indicator />
                        <ThemeIcon size={32} radius="md" variant="light" color={colorRol(r)} aria-hidden>
                          <Icono size={18} />
                        </ThemeIcon>
                        <div>
                          <Text fw={700}>{LABEL_ROL[r]}</Text>
                          <Text size="sm" c="gray.7">{DESCRIPCION_ROL[r]}</Text>
                        </div>
                      </Group>
                    </Radio.Card>
                  );
                })}
              </Stack>
            </Radio.Group>
            <Button
              size="md"
              leftSection={<IconKey size={20} />}
              disabled={!rol}
              loading={generando}
              onClick={() => void sacarCodigo()}
            >
              {rol ? `Sacar código para ${LABEL_ROL[rol]}` : 'Elegí qué va a hacer'}
            </Button>
            <Text size="sm" c="dimmed">
              Son {DIGITOS_CODIGO_CAMPO} números para dictar por teléfono o mandar por WhatsApp. Duran{' '}
              {HORAS_CODIGO_CAMPO} horas y sirven para una sola persona.
            </Text>
          </Stack>
        )}
      </ModalFormulario>

      {/* --- Administrar a una persona ---------------------------------------- */}
      <Modal
        opened={persona !== null}
        onClose={cerrarPersona}
        title={<Text fw={700} size="lg">{persona ? nombreDe(persona) : ''}</Text>}
      >
        {persona && (
          confirmarSacar ? (
            <Stack gap="md">
              <Alert color="red" variant="light" icon={<IconAlertTriangle size={20} />}
                title={`¿Sacar a ${nombreDe(persona)} del equipo?`}>
                Deja de ver {nombreCampo || 'el campo'} en el acto. Lo que cargó
                queda: el historial no se borra. Si hace falta, lo podés volver a
                invitar con otro código.
              </Alert>
              <Group justify="flex-end">
                <Button variant="default" onClick={() => setConfirmarSacar(false)} disabled={sacando}>
                  Cancelar
                </Button>
                <Button
                  color="red"
                  loading={sacando}
                  onClick={async () => {
                    setSacando(true);
                    const ok = await quitarMiembro(campoId, persona.user_id);
                    setSacando(false);
                    if (ok) cerrarPersona();
                  }}
                >
                  Sí, sacarlo del equipo
                </Button>
              </Group>
            </Stack>
          ) : (
            <Stack gap="md">
              {/* `sm` y no 4px: el mail y el teléfono son dos toques seguidos. */}
              <Stack gap="sm">
                <Group gap="xs">
                  <Badge color={colorRol(persona.rol)} variant="light">{LABEL_ROL[persona.rol]}</Badge>
                  <Text size="sm" c="gray.7">desde el {diaDe(persona.created_at)}</Text>
                </Group>
                <Text size="sm" c="gray.7">{DESCRIPCION_ROL[persona.rol]}</Text>
                <Anchor href={`mailto:${persona.email}`} size="sm">{persona.email}</Anchor>
                {/* El `tel:` lleva el número internacional sin espacios: los
                    guardados antes de la caja de país eran texto libre. */}
                {persona.telefono && (
                  <Anchor href={`tel:${telefonoInternacional(persona.telefono) ?? soloDigitos(persona.telefono)}`} size="sm">
                    {persona.telefono}
                  </Anchor>
                )}
              </Stack>

              <TextInput
                label="Apodo"
                description="Cómo lo conocen en este campo. Lo ven sólo quienes administran."
                inputWrapperOrder={['label', 'input', 'description', 'error']}
                value={apodo}
                onChange={(e) => setApodo(e.currentTarget.value)}
              />
              <Group justify="space-between" wrap="wrap" gap="sm">
                <Button
                  variant="subtle"
                  color="red"
                  onClick={() => setConfirmarSacar(true)}
                >
                  Sacar del equipo
                </Button>
                <Button
                  loading={guardandoApodo}
                  disabled={(persona.apodo ?? '') === apodo.trim()}
                  onClick={async () => {
                    setGuardandoApodo(true);
                    const ok = await guardarApodo(campoId, persona.user_id, apodo);
                    setGuardandoApodo(false);
                    if (ok) cerrarPersona();
                  }}
                >
                  Guardar apodo
                </Button>
              </Group>
              {/* Cambiar el rol no se ofrece, igual que en RodeoControl: se lo
                  saca y se le pasa un código con el rol nuevo. Hacerlo en un
                  toque es cómo un peón termina viendo la caja por un error. */}
              <Text size="sm" c="dimmed">
                Para cambiarle el rol, sacalo del equipo y pasale un código nuevo con
                el rol que corresponde.
              </Text>
            </Stack>
          )
        )}
      </Modal>
    </>
  );
}
