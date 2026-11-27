import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  ActionIcon,
  Box,
  Button,
  FileButton,
  Group,
  Modal,
  Paper,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import {
  IconArrowBackUp,
  IconCamera,
  IconPencil,
  IconPhotoOff,
  IconTrash,
} from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import {
  COLORES_CROQUIS,
  COLOR_POR_DEFECTO,
  GROSORES,
  GROSOR_POR_DEFECTO,
  LIENZO,
  lejosDelUltimo,
  normalizar,
  trazoAPath,
} from '../croquis';
import type { Croquis, Punto, Trazo } from '../croquis';
import { useCroquis } from '../hooks/useCroquis';

/**
 * Plantilla de reseña que trae la app, para cuando no hay foto del animal.
 *
 * Vive en `public/` y no en `src/assets/` por el mismo motivo que el logo:
 * desde ahí no pasa por el bundler, así que si el archivo todavía no está el
 * build sigue compilando y la pantalla cae al lienzo en blanco en vez de
 * romperse.
 */
const PLANTILLA = '/plantilla-croquis.png';

/**
 * Silueta de caballo que se dibuja cuando NO hay plantilla ni foto.
 *
 * Antes ese caso caía en una hoja en blanco, que servía para dibujar pero no
 * para lo que hace falta acá: marcar sobre un animal. Es el trazo del ícono de
 * tabler, escalado a todo el lienzo y en gris claro para que las marcas del
 * veterinario resalten por encima.
 *
 * Es un RESPALDO, no la versión final: en cuanto exista
 * `public/plantilla-croquis.png` con una reseña de verdad, esa manda.
 */
const SILUETA = [
  'M7 10l-.85 8.507a1.357 1.357 0 0 0 1.35 1.493h.146a2 2 0 0 0 1.857 -1.257l.994'
  + ' -2.486a2 2 0 0 1 1.857 -1.257h1.292a2 2 0 0 1 1.857 1.257l.994 2.486a2 2 0 0 0'
  + ' 1.857 1.257h.146a1.37 1.37 0 0 0 1.364 -1.494l-.864 -9.506h-8c0 -3 -3 -5 -6'
  + ' -5l-3 6l2 2l3 -2',
  'M22 14v-2a3 3 0 0 0 -3 -3',
];

function SiluetaCaballo() {
  return (
    <svg
      viewBox="0 0 24 24"
      // La silueta se estira igual que el resto para que los trazos guardados
      // caigan siempre en el mismo punto del animal.
      preserveAspectRatio="none"
      style={{ display: 'block', width: '100%', aspectRatio: '4 / 3' }}
      aria-hidden
    >
      {SILUETA.map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke="var(--mantine-color-gray-4)"
          strokeWidth={0.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

interface Props {
  campoId: string;
  caballoId: string;
  /** Ya pasado por `croquisDe()`: acá nunca llega algo inválido. */
  inicial: Croquis;
  /** Los animales dados de baja se miran, no se dibujan. */
  puedeEditar: boolean;
  onGuardado: () => void;
}

interface SuperficieProps {
  fondo: string | null;
  /**
   * El fondo es la plantilla de la app y no una foto del animal.
   *
   * Cambia cómo se dibuja: la plantilla se aclara para que quede como
   * referencia y las marcas resalten, mientras que una foto va a plena
   * intensidad — el veterinario necesita VER al animal para marcarlo.
   */
  esPlantilla: boolean;
  trazos: Trazo[];
  onFondoRoto: () => void;
  /** Sin esto la superficie es sólo para mirar y el dedo la atraviesa. */
  dibujo?: {
    onBajar: (p: Punto, capturar: () => void) => void;
    onMover: (p: Punto) => void;
    onSoltar: () => void;
  };
}

/**
 * La imagen con los trazos encima. Se usa DOS veces —la vista chica de la
 * ficha y la grande del modal— y es la misma pieza a propósito: si fueran dos
 * implementaciones, el croquis se vería distinto según dónde lo mirás.
 */
function Superficie({ fondo, esPlantilla, trazos, onFondoRoto, dibujo }: SuperficieProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  const puntoDe = (e: ReactPointerEvent<SVGSVGElement>): Punto | null => {
    const caja = svgRef.current?.getBoundingClientRect();
    if (!caja || caja.width === 0 || caja.height === 0) return null;
    // Normalizado 0..1 sobre la caja dibujada, NO en píxeles: es lo que hace
    // que el mismo croquis caiga en el mismo lugar del animal en la vista
    // chica de la ficha, en el modal grande y en otro dispositivo.
    return normalizar(
      (e.clientX - caja.left) / caja.width,
      (e.clientY - caja.top) / caja.height,
    );
  };

  return (
    <Box
      style={{
        position: 'relative',
        borderRadius: 8,
        overflow: 'hidden',
        backgroundColor: '#fff',
      }}
    >
      {fondo ? (
        <img
          src={fondo}
          alt=""
          onError={onFondoRoto}
          style={{
            display: 'block',
            width: '100%',
            height: 'auto',
            // La plantilla se aclara a gris. Su contorno es negro y grueso, y
            // el color de dibujo por defecto es el petróleo oscuro de la app: en
            // negro contra negro no se distingue una marca del dibujo del
            // propio caballo. Aclarada queda como lo que es —una referencia— y
            // lo que se lee arriba son las marcas.
            //
            // Una FOTO no se toca: ahí el fondo es el dato, no la guía.
            opacity: esPlantilla ? 0.45 : 1,
          }}
        />
      ) : (
        // Sin foto y sin plantilla: la silueta de respaldo. Marcar sobre un
        // caballo dibujado es lo que hace útil a la reseña; una hoja en blanco
        // deja al veterinario dibujando el animal antes de poder señalar nada.
        <SiluetaCaballo />
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${LIENZO} ${LIENZO}`}
        // `none`: el SVG se estira exactamente sobre la imagen, así los puntos
        // normalizados caen donde corresponde sea cual sea la proporción.
        preserveAspectRatio="none"
        onPointerDown={dibujo && ((e) => {
          const p = puntoDe(e);
          if (p) dibujo.onBajar(p, () => e.currentTarget.setPointerCapture(e.pointerId));
        })}
        onPointerMove={dibujo && ((e) => {
          const p = puntoDe(e);
          if (p) dibujo.onMover(p);
        })}
        onPointerUp={dibujo?.onSoltar}
        onPointerCancel={dibujo?.onSoltar}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          // Sin `touchAction: none` el dedo mueve la página en vez de dibujar.
          // Sólo se bloquea cuando efectivamente se está dibujando: fuera del
          // modal, el scroll tiene que pasar de largo por encima del croquis.
          touchAction: dibujo ? 'none' : 'auto',
          pointerEvents: dibujo ? 'auto' : 'none',
          cursor: dibujo ? 'crosshair' : 'default',
        }}
      >
        {trazos.map((t, i) => (
          <path
            key={i}
            d={trazoAPath(t)}
            stroke={t.color}
            strokeWidth={t.grosor}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>
    </Box>
  );
}

/**
 * Reseña gráfica del caballo.
 *
 * En la ficha se ve CHICA, en la columna derecha, junto al resumen: ahí es un
 * dato de identificación que se mira, no algo que se edita. Al tocar "Dibujar"
 * se abre en un modal grande y centrado, porque marcar un remolino con el dedo
 * dentro de una columna de 300px es imposible — y en el celular va a pantalla
 * completa por lo mismo.
 *
 * Se dibuja en SVG y no en canvas: los trazos se guardan como datos (ver
 * `croquis.ts`) y el SVG los redibuja nítidos en cualquier tamaño, mientras
 * que un canvas fija la resolución de una vez y después el mismo croquis se ve
 * pixelado en una pantalla grande.
 */
function CroquisCaballo({ campoId, caballoId, inicial, puedeEditar, onGuardado }: Props) {
  const { guardar, subirFoto, urlDeFoto, borrarFoto, guardando, subiendo } = useCroquis();
  const enCelular = useMediaQuery('(max-width: 48em)');

  const [trazos, setTrazos] = useState<Trazo[]>(inicial.trazos);
  const [rutaFoto, setRutaFoto] = useState<string | null>(inicial.fotoUrl);
  const [sucio, setSucio] = useState(false);
  const [dibujando, setDibujando] = useState(false);

  const [color, setColor] = useState<string>(COLOR_POR_DEFECTO);
  const [grosor, setGrosor] = useState<number>(GROSOR_POR_DEFECTO);

  // El trazo que se está haciendo ahora mismo. Va en su propio estado y no
  // dentro de `trazos` para que "deshacer" no pueda borrar medio trazo a
  // medio hacer.
  const [enCurso, setEnCurso] = useState<Trazo | null>(null);

  const [urlFondo, setUrlFondo] = useState<string | null>(null);
  const [plantillaRota, setPlantillaRota] = useState(false);

  // El bucket es privado: la foto se muestra con una URL firmada que hay que
  // pedir y que vence. Sin `setUrlFondo(null)` sincrónico acá adentro —eso
  // encadena renders—; el caso "no hay foto" se resuelve abajo ignorando
  // `urlFondo` cuando no hay ruta.
  useEffect(() => {
    if (!rutaFoto) return;
    let vigente = true;
    void urlDeFoto(rutaFoto).then((url) => { if (vigente) setUrlFondo(url); });
    return () => { vigente = false; };
  }, [rutaFoto, urlDeFoto]);

  const deshacer = () => { setTrazos((p) => p.slice(0, -1)); setSucio(true); };
  const borrarTodo = () => { setTrazos([]); setSucio(true); };

  /**
   * Escribe el croquis entero (foto + trazos) en la base.
   *
   * Recibe la foto y los trazos por parámetro en vez de leerlos del estado: la
   * llaman handlers que acaban de hacer `setRutaFoto(...)`, y el estado de
   * React todavía no se actualizó en ese punto. Leyéndolo de afuera, subir una
   * foto guardaba la ruta ANTERIOR.
   */
  const persistir = async (
    fotoUrl: string | null,
    losTrazos: Trazo[],
  ): Promise<boolean> => {
    const error = await guardar(caballoId, { version: 1, fotoUrl, trazos: losTrazos });
    if (error) {
      notifications.show({ title: 'No se pudo guardar', message: error, color: 'red' });
      return false;
    }
    onGuardado();
    return true;
  };

  /**
   * Cerrar el modal GUARDA lo que haya pendiente, en vez de dejarlo en el aire.
   *
   * Antes, "Cerrar" no descartaba ni guardaba: los trazos quedaban en el estado
   * del componente —se seguían viendo en la tarjeta, así que parecían
   * guardados— pero nunca llegaban a la base, y se perdían al salir de la
   * ficha. Un botón que no cancela y no confirma es la peor de las tres
   * opciones, porque lo que se ve en pantalla miente.
   *
   * Vale también para la X, el fondo y la tecla Escape: todos pasan por el
   * `onClose` del Modal, que es este mismo handler.
   */
  const cerrarDibujo = async () => {
    if (sucio && await persistir(rutaFoto, trazos)) {
      setSucio(false);
      notifications.show({ title: 'Croquis guardado', message: '', color: 'verde' });
    }
    setDibujando(false);
  };

  /**
   * La foto se guarda SOLA al subirla, sin pasar por ningún botón.
   *
   * Antes el único guardado vivía dentro del modal de dibujo, pero "Subir
   * foto" está en la tarjeta de la ficha: quien subía una foto desde ahí leía
   * "acordate de guardar el croquis" y no tenía dónde hacerlo sin abrir el
   * modal. Además una foto no es un borrador —no hay nada que ajustar antes de
   * confirmarla, como sí pasa con los trazos—, así que pedir una confirmación
   * aparte era pedir un paso que no decide nada.
   *
   * Se guardan también los trazos que haya en pantalla: es lo que se está
   * viendo, y escribir la foto nueva junto a los trazos viejos de la base
   * dejaría la ficha mostrando una cosa y la base otra.
   */
  const handleFoto = async (archivo: File | null) => {
    if (!archivo) return;
    const r = await subirFoto(campoId, caballoId, archivo);
    if ('error' in r) {
      notifications.show({ title: 'No se pudo subir la foto', message: r.error, color: 'red' });
      return;
    }
    setRutaFoto(r.ruta);
    if (!await persistir(r.ruta, trazos)) {
      // La foto quedó en el bucket pero la base no la referencia. Se avisa en
      // vez de dejarlo pasar: al recargar la ficha, la foto no va a estar.
      notifications.show({
        title: 'Foto subida pero no guardada',
        message: 'Volvé a intentar; si sigue fallando, avisale a soporte.',
        color: 'red',
      });
      return;
    }
    setSucio(false);
    notifications.show({ title: 'Foto cargada y guardada', message: '', color: 'verde' });
  };

  /**
   * Quitar la foto también se guarda solo, y el ORDEN importa: primero la base,
   * después el archivo.
   *
   * Al revés, si el archivo se borra y el guardado falla, la columna queda
   * apuntando a una foto que ya no existe y la ficha muestra un fondo roto sin
   * forma de arreglarlo desde la app.
   */
  const handleQuitarFoto = async () => {
    const ruta = rutaFoto;
    setRutaFoto(null);
    if (!await persistir(null, trazos)) {
      setRutaFoto(ruta);  // no se pudo: se deja como estaba
      return;
    }
    setSucio(false);
    if (ruta) await borrarFoto(ruta);
    notifications.show({ title: 'Volviste a la plantilla', message: '', color: 'verde' });
  };

  // `urlFondo` sólo cuenta si TODAVÍA hay una foto puesta: si no, la firma de
  // la foto recién quitada seguiría dibujándose hasta el próximo render.
  const fondo = (rutaFoto ? urlFondo : null) ?? (plantillaRota ? null : PLANTILLA);
  const visibles = enCurso ? [...trazos, enCurso] : trazos;

  return (
    <>
      <Paper withBorder p="md" radius="md">
        <Superficie
          fondo={fondo}
          esPlantilla={!rutaFoto}
          trazos={visibles}
          onFondoRoto={() => { if (!rutaFoto) setPlantillaRota(true); }}
        />

        {puedeEditar && (
          <Group gap="xs" mt="sm" grow>
            <FileButton onChange={handleFoto} accept="image/png,image/jpeg,image/webp">
              {(props) => (
                <Button
                  {...props}
                  variant="default"
                  // Padding chico: a la mitad de una tarjeta de celular, con
                  // el padding normal "Cambiar foto" se cortaba en "Cambiar fo".
                  px="xs"
                  leftSection={<IconCamera size={18} />}
                  // También mientras GUARDA: subir y guardar son un solo gesto
                  // desde acá, y un botón que vuelve a estar disponible en el
                  // medio invita a tocarlo dos veces.
                  loading={subiendo || guardando}
                >
                  {rutaFoto ? 'Cambiar foto' : 'Subir foto'}
                </Button>
              )}
            </FileButton>
            <Button
              variant="default"
              px="xs"
              leftSection={<IconPencil size={18} />}
              onClick={() => setDibujando(true)}
            >
              Dibujar
            </Button>
          </Group>
        )}

        {!puedeEditar && trazos.length === 0 && (
          <Text size="sm" c="dimmed" ta="center" mt="sm">Sin croquis cargado.</Text>
        )}
      </Paper>

      {/* El dibujo va en un modal grande y centrado. En la columna de la ficha
          el croquis mide ~300px: marcar un remolino ahí con el dedo es
          imposible. En el celular va a pantalla completa por lo mismo. */}
      <Modal
        opened={dibujando}
        onClose={() => void cerrarDibujo()}
        title="Dibujar croquis"
        size="xl"
        fullScreen={enCelular}
        centered
      >
        <Stack gap="sm">
          <Group gap="sm" wrap="wrap">
            <Group gap={6} wrap="nowrap">
              {COLORES_CROQUIS.map((c) => (
                <Tooltip key={c.valor} label={c.nombre} withArrow>
                  <ActionIcon
                    size="xl"
                    radius="xl"
                    aria-label={`Color ${c.nombre}`}
                    aria-pressed={color === c.valor}
                    onClick={() => setColor(c.valor)}
                    style={{
                      backgroundColor: c.valor,
                      // El elegido se marca con un anillo y no bajándole el
                      // contraste al resto, que los volvería ilegibles.
                      outline: color === c.valor
                        ? '3px solid var(--mantine-color-suela-5)'
                        : 'none',
                      outlineOffset: 2,
                    }}
                  />
                </Tooltip>
              ))}
            </Group>

            <Group gap={6} wrap="nowrap">
              {GROSORES.map((g) => (
                <Button
                  key={g.valor}
                  variant={grosor === g.valor ? 'filled' : 'default'}
                  onClick={() => setGrosor(g.valor)}
                >
                  {g.nombre}
                </Button>
              ))}
            </Group>

            <Group gap={6} wrap="nowrap" ml="auto">
              <Button
                variant="default"
                leftSection={<IconArrowBackUp size={16} />}
                onClick={deshacer}
                disabled={trazos.length === 0}
              >
                Deshacer
              </Button>
              <Button
                variant="default"
                color="red"
                leftSection={<IconTrash size={16} />}
                onClick={borrarTodo}
                disabled={trazos.length === 0}
              >
                Borrar todo
              </Button>
            </Group>
          </Group>

          <Box style={{ border: '1px solid var(--mantine-color-gray-3)', borderRadius: 8 }}>
            <Superficie
              fondo={fondo}
              esPlantilla={!rutaFoto}
              trazos={visibles}
              onFondoRoto={() => { if (!rutaFoto) setPlantillaRota(true); }}
              dibujo={{
                onBajar: (p, capturar) => {
                  // Capturar el puntero: sin esto, soltar el dedo fuera del
                  // dibujo deja el trazo abierto y la marca siguiente sale
                  // pegada a la anterior.
                  capturar();
                  setEnCurso({ color, grosor, puntos: [p] });
                },
                onMover: (p) => {
                  setEnCurso((t) => (t && lejosDelUltimo(t, p)
                    ? { ...t, puntos: [...t.puntos, p] }
                    : t));
                },
                onSoltar: () => {
                  setEnCurso((t) => {
                    if (t) { setTrazos((prev) => [...prev, t]); setSucio(true); }
                    return null;
                  });
                },
              }}
            />
          </Box>

          <Group justify="space-between" wrap="wrap" gap="sm">
            <Text size="sm" c="dimmed">
              {trazos.length === 0
                ? 'Marcá sobre el dibujo con el dedo o el mouse.'
                : `${trazos.length} ${trazos.length === 1 ? 'marca' : 'marcas'}.`}
            </Text>
            <Group gap="xs" wrap="nowrap">
              {rutaFoto && (
                <Button
                  variant="subtle"
                  leftSection={<IconPhotoOff size={16} />}
                  loading={guardando}
                  onClick={handleQuitarFoto}
                >
                  Volver a la plantilla
                </Button>
              )}
              {/* UN solo botón, y guarda: ya no hay "Guardar croquis" aparte.
                  Hacía exactamente lo mismo que salir —persistir y cerrar—, y
                  tener los dos era lo que hacía dudar de si cerrar perdía el
                  dibujo. Se llama "Listo" y no "Guardar" porque también se sale
                  por la X y por Escape, que guardan igual: el nombre tiene que
                  describir el momento, no el único camino que lleva a él. */}
              <Button loading={guardando} onClick={() => void cerrarDibujo()}>
                Listo
              </Button>
            </Group>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default CroquisCaballo;
