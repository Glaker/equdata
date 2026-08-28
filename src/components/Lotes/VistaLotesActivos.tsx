import {
  ActionIcon, Badge, Button, Center, Group, Loader, Menu, Paper, Stack, Text, Title,
} from '@mantine/core';
import {
  IconChevronRight, IconDotsVertical, IconPencil, IconPlus, IconTrash, IconUsersGroup,
} from '@tabler/icons-react';
import ItemLista, { Lista } from '../ItemLista';
import { ordenarLotes, resumenDeLote, textoResumenLote } from '../../lotes';
import type { Caballo, Lote } from '../../types';

interface Props {
  lotes: Lote[];
  caballos: Caballo[];
  loading: boolean;
  onAbrir: (id: string) => void;
  onNuevo: () => void;
  onEditar: (lote: Lote) => void;
  onBorrar: (lote: Lote) => void;
}

/**
 * La lista de lotes del campo.
 *
 * Cada fila dice cuántos animales tiene Y EN CUÁNTOS POTREROS está repartido.
 * Lo segundo no es adorno: es lo único que hace visible que un lote no es un
 * potrero. Sin ese dato, las dos pantallas se leen igual y nadie entiende para
 * qué están las dos.
 */
function VistaLotesActivos({
  lotes, caballos, loading, onAbrir, onNuevo, onEditar, onBorrar,
}: Props) {
  if (loading) {
    return <Center py="xl"><Loader /></Center>;
  }

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center" wrap="wrap" gap="sm">
        <div>
          <Title order={3}>Lotes</Title>
          <Text size="sm" c="dimmed">
            Grupos de manejo. Un lote puede estar repartido en varios potreros.
          </Text>
        </div>
        <Button leftSection={<IconPlus size={18} />} onClick={onNuevo}>
          Nuevo lote
        </Button>
      </Group>

      {lotes.length === 0 ? (
        /* El vacío explica para qué sirve la pantalla en vez de decir "no hay
           nada": es una sección nueva y nadie llega sabiendo qué es un lote acá
           adentro. Misma regla que el vacío de favoritos en Hacienda. */
        <Paper withBorder radius="md" p="xl">
          <Stack align="center" gap="xs">
            <IconUsersGroup size={40} color="var(--mantine-color-gray-5)" />
            <Text fw={700}>Todavía no hay ningún lote</Text>
            <Text size="sm" c="dimmed" ta="center" maw={480}>
              Un lote es un grupo de manejo —"Potrancas 2026", "Los que entran a
              doma"—. Sirve para no volver a armar el mismo conjunto cada vez que
              hay que trabajarlo: se arma una vez y después se lleva entero a
              Eventos Masivos.
            </Text>
            <Button mt="sm" leftSection={<IconPlus size={18} />} onClick={onNuevo}>
              Crear el primero
            </Button>
          </Stack>
        </Paper>
      ) : (
        <Lista>
          {ordenarLotes(lotes).map((l) => {
            const resumen = resumenDeLote(caballos, l.id);
            return (
              <ItemLista
                key={l.id}
                primario={l.nombre}
                secundario={l.descripcion || undefined}
                badges={
                  <Badge variant="light" color="marino">
                    {textoResumenLote(resumen)}
                  </Badge>
                }
                onClick={() => onAbrir(l.id)}
                // La flecha va en `fin` y el menú en `derecha`: la flecha es
                // información y acompaña al click de la fila; el menú es otra
                // acción y tiene que interceptarlo.
                fin={<IconChevronRight size={18} color="var(--mantine-color-gray-5)" />}
                derecha={
                  <Menu shadow="md" position="bottom-end" withArrow>
                    <Menu.Target>
                      <ActionIcon variant="subtle" color="gray" aria-label={`Acciones de ${l.nombre}`}>
                        <IconDotsVertical size={20} />
                      </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item
                        leftSection={<IconPencil size={18} />}
                        onClick={() => onEditar(l)}
                      >
                        Editar
                      </Menu.Item>
                      <Menu.Item
                        color="red"
                        leftSection={<IconTrash size={18} />}
                        onClick={() => onBorrar(l)}
                      >
                        Borrar lote
                      </Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                }
              />
            );
          })}
        </Lista>
      )}
    </Stack>
  );
}

export default VistaLotesActivos;
