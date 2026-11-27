// El mapa satelital donde se dibujan los potreros.
//
// ---------------------------------------------------------------------------
// POR QUÉ ESTE ARCHIVO SE CARGA CON lazy()
// ---------------------------------------------------------------------------
// Leaflet + Geoman pesan bastante entre los dos. Metidos en el bundle principal
// se los descarga hasta el que nunca entra a Potreros, y la app se usa a campo
// con mala señal. `PotrerosView` lo monta con `lazy()` + `Suspense`, igual que
// los gráficos y jspdf. NO importar este archivo de forma directa desde ningún
// lado: alcanza un import estático para que el chunk vuelva al bundle principal
// y el diferido deje de servir para nada.
//
// ---------------------------------------------------------------------------
// POR QUÉ NO SE BLOQUEA LA PANTALLA MIENTRAS SE DIBUJA
// ---------------------------------------------------------------------------
// La idea original era congelar el mapa al marcar, para que no se corriera. No
// hace falta y sería contraproducente: acá se dibuja TOCANDO cada esquina del
// alambrado, no arrastrando el dedo, así que entre toque y toque el mapa se
// puede mover y hacer zoom libremente. Y eso es imprescindible, no un lujo: un
// potrero de 800 metros no entra en la pantalla de un celular, así que con la
// vista congelada habría que alejar tanto el zoom que ya no se ve dónde está el
// alambre. Lo que sí se congela es el arrastre del mapa mientras se agarra un
// vértice para corregirlo — de eso se encarga Geoman solo, y es el único
// momento en que el movimiento del mapa molesta de verdad.
import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Polygon, TileLayer, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import '@geoman-io/leaflet-geoman-free';
import 'leaflet/dist/leaflet.css';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';
import styles from './MapaPotreros.module.css';
import {
  UBICACION_POR_DEFECTO,
  ZOOM_MAXIMO_ENCUADRE,
  ZOOM_POR_DEFECTO,
  ZOOM_UBICACION,
  aGeoJSON,
  aLeaflet,
  esPoligonoValido,
  hectareasDe,
  hexDeColor,
  limitesDeVarios,
  type PoligonoPotrero,
} from '../geo';
import type { Potrero } from '../types';

/** Modo del mapa. `ver` es el estado normal; los otros dos son transitorios. */
export type ModoMapa = 'ver' | 'dibujar' | 'editar';

interface Props {
  potreros: Potrero[];
  modo: ModoMapa;
  /** Cuál se está editando. Sólo se mira cuando `modo === 'editar'`. */
  potreroEditandoId?: string | null;
  /** Un potrero nuevo terminado de dibujar. */
  onDibujado: (geometria: PoligonoPotrero, hectareas: number) => void;
  /** Se movieron los vértices de uno que ya existía. */
  onEditado: (id: string, geometria: PoligonoPotrero, hectareas: number) => void;
  /** Tocaron un potrero del mapa (sólo en modo `ver`). */
  onSeleccionar?: (potrero: Potrero) => void;
  alto: number;
}

/** Un potrero con su geometría ya validada — el resto del archivo asume esto. */
interface PotreroDibujable {
  potrero: Potrero;
  poligono: PoligonoPotrero;
}

// ---------------------------------------------------------------------------
// Encuadre inicial
// ---------------------------------------------------------------------------

/**
 * Decide dónde abre el mapa la primera vez, en este orden:
 *
 *   1. Los potreros ya dibujados — si el campo ya tiene forma, se muestra.
 *   2. El GPS del dispositivo, si el usuario acepta el permiso. Es lo que
 *      resuelve el arranque en frío del que está parado en su campo.
 *   3. 25 de Mayo, de donde es la mayoría de los usuarios.
 *
 * El permiso de ubicación se pide UNA sola vez y sólo cuando no hay nada
 * dibujado. Pedirlo al entrar siempre —incluso con el campo ya mapeado— es
 * cómo se entrena a la gente a negar el permiso por reflejo.
 */
function Encuadre({ dibujables }: { dibujables: PotreroDibujable[] }) {
  const map = useMap();
  /** Ya se encuadró sobre los potreros dibujados: el encuadre bueno, definitivo. */
  const encuadroConPotreros = useRef(false);
  /** El permiso de ubicación ya se pidió: una sola vez por visita, pase lo que pase. */
  const pidioUbicacion = useRef(false);

  useEffect(() => {
    // Ya se encuadró sobre los potreros: no volver a moverle la vista al
    // usuario. Cuando dibuja uno nuevo la lista cambia y este efecto corre de
    // nuevo — sin este guard, el mapa daría un salto cada vez que se agrega un
    // potrero, justo cuando el usuario está mirando otra parte del campo.
    if (encuadroConPotreros.current) return;

    const limites = limitesDeVarios(dibujables.map((d) => d.poligono));
    if (limites) {
      encuadroConPotreros.current = true;
      map.fitBounds([limites.suroeste, limites.noreste], {
        padding: [40, 40],
        // Con un solo potrero chico, `fitBounds` se acercaría hasta el zoom
        // máximo y se perdería toda referencia de dónde está el campo.
        maxZoom: ZOOM_MAXIMO_ENCUADRE,
        // Sin animación: esto es la vista INICIAL, no un movimiento que el
        // usuario pidió. Un vuelo desde 25 de Mayo hasta el campo es tiempo
        // mirando pasar la pampa.
        animate: false,
      });
      return;
    }

    // OJO — acá está el bug que hubo que arreglar: los potreros llegan de
    // Supabase un instante DESPUÉS del primer render, así que la primera vez
    // esta lista está vacía siempre. Marcar el encuadre como hecho en este
    // punto (que es lo que se hacía antes) dejaba el mapa clavado en 25 de Mayo
    // para siempre, aunque el campo estuviera entero dibujado. Por eso son dos
    // banderas y no una: el GPS se pide una sola vez, pero el encuadre sobre
    // los potreros sigue habilitado hasta que los potreros existan de verdad.
    if (pidioUbicacion.current || !navigator.geolocation) return;
    pidioUbicacion.current = true;

    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        // Los potreros pueden haber llegado mientras el GPS pensaba. Tienen
        // prioridad: son el campo, no dónde está parado el que mira.
        if (encuadroConPotreros.current) return;
        map.setView(
          [posicion.coords.latitude, posicion.coords.longitude],
          ZOOM_UBICACION,
        );
      },
      // Silencio a propósito: que el navegador no tenga GPS, que el usuario
      // diga que no, o que esté bajo un techo de chapa no son errores que
      // merezcan un cartel rojo. El respaldo ya está en pantalla.
      () => {},
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  }, [dibujables, map]);

  return null;
}

/**
 * Leaflet mide el contenedor al montarse. Si en ese momento todavía no tiene su
 * tamaño final —porque el `Suspense` recién resolvió, porque una card se
 * expandió— el mapa queda dibujado a un tamaño equivocado y se ve un mosaico
 * gris a medio cargar. `invalidateSize` lo obliga a medir de nuevo.
 */
function AjustarAlContenedor() {
  const map = useMap();

  useEffect(() => {
    const invalidar = () => map.invalidateSize();
    const observador = new ResizeObserver(invalidar);
    observador.observe(map.getContainer());

    // Un tick después del montaje, para el caso del contenedor que todavía no
    // llegó a su alto final cuando el ResizeObserver se enganchó.
    const id = window.setTimeout(invalidar, 200);

    return () => {
      observador.disconnect();
      window.clearTimeout(id);
    };
  }, [map]);

  return null;
}

// ---------------------------------------------------------------------------
// Dibujo
// ---------------------------------------------------------------------------

/**
 * Activa el modo dibujo de Geoman y avisa cuando el polígono está cerrado.
 *
 * La capa que crea Geoman se descarta apenas se lee: el potrero se dibuja desde
 * el estado de React una vez guardado. Si se dejara, quedarían dos polígonos
 * encimados —el de Geoman y el de React— y borrar uno dejaría el otro flotando.
 */
function ControlDibujo({
  activo,
  onDibujado,
}: {
  activo: boolean;
  onDibujado: (geometria: PoligonoPotrero, hectareas: number) => void;
}) {
  const map = useMap();

  // El callback llega nuevo en cada render de la vista. Si el efecto dependiera
  // de él, cada render volvería a correr el cleanup —que llama `disableDraw`—
  // y le borraría el trazo a medio hacer al usuario. Guardándolo en un ref, el
  // efecto se engancha UNA vez por entrada al modo dibujo y siempre invoca la
  // versión más reciente.
  const alDibujar = useRef(onDibujado);
  useEffect(() => {
    alDibujar.current = onDibujado;
  }, [onDibujado]);

  useEffect(() => {
    if (!activo) return;

    map.pm.setLang('es');
    map.pm.enableDraw('Polygon', {
      // Sin autotrazado ni snapping a otras capas: en un campo real los
      // potreros comparten alambrado, y el imán tironeando los vértices hacia
      // el potrero de al lado molesta más de lo que ayuda.
      snappable: false,
      // El vértice se ve grande porque se lo agarra con el dedo, no con el
      // mouse, y muchas veces con guante.
      templineStyle: { color: '#c08a4a', weight: 3 },
      hintlineStyle: { color: '#c08a4a', weight: 3, dashArray: '6,6' },
      pathOptions: { color: '#c08a4a', weight: 3, fillOpacity: 0.25 },
    });

    const alCrear = (evento: { layer: L.Layer }) => {
      const capa = evento.layer as L.Polygon;
      const anillos = capa.getLatLngs() as L.LatLng[][];
      const puntos = (anillos[0] ?? []).map(
        (p) => [p.lat, p.lng] as [number, number],
      );

      // Geoman ya no deja cerrar con menos de 3 vértices, pero la capa podría
      // venir de otro lado el día que esto crezca.
      capa.remove();
      if (puntos.length < 3) return;

      const geometria = aGeoJSON(puntos);
      alDibujar.current(geometria, hectareasDe(geometria));
    };

    map.on('pm:create', alCrear);

    return () => {
      map.off('pm:create', alCrear);
      map.pm.disableDraw();
    };
  }, [activo, map]);

  return null;
}

// ---------------------------------------------------------------------------
// El mapa
// ---------------------------------------------------------------------------

function MapaPotreros({
  potreros,
  modo,
  potreroEditandoId,
  onDibujado,
  onEditado,
  onSeleccionar,
  alto,
}: Props) {
  // Los que tienen forma dibujable. El filtro no es paranoia: `geometria` es
  // una columna `jsonb` y el CHECK de la base sólo mira el `type`, así que una
  // fila editada a mano desde el dashboard puede traer cualquier cosa. Sin este
  // guard, un dato feo rompe el render del mapa y con él la vista entera.
  const dibujables = useMemo<PotreroDibujable[]>(
    () =>
      potreros
        .filter((p) => esPoligonoValido(p.geometria))
        .map((p) => ({ potrero: p, poligono: p.geometria as PoligonoPotrero })),
    [potreros],
  );

  return (
    <MapContainer
      center={UBICACION_POR_DEFECTO}
      zoom={ZOOM_POR_DEFECTO}
      // El zoom con la rueda queda apagado a propósito: la tarjeta del mapa
      // vive en medio de una página que se scrollea, y con la rueda activa
      // bajar por la página encima del mapa se convierte en un zoom accidental.
      // Los botones + / − y el pellizco en el celular siguen andando.
      scrollWheelZoom={false}
      style={{ height: alto, width: '100%', borderRadius: 8, zIndex: 0 }}
    >
      <TileLayer
        // Satelital de Esri: no pide API key ni tarjeta, sólo atribución (que
        // va abajo a la derecha y es OBLIGATORIA — no sacarla).
        //
        // Es un servicio que Esri marcó como legacy y algún día podría
        // discontinuar. Si el mapa aparece en gris, empezar por acá: cambiar
        // esta URL por otra capa satelital es todo lo que hay que tocar.
        url="https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        attribution="Imágenes &copy; Esri, Maxar, Earthstar Geographics"
        maxZoom={19}
      />

      <AjustarAlContenedor />
      <Encuadre dibujables={dibujables} />
      <ControlDibujo activo={modo === 'dibujar'} onDibujado={onDibujado} />

      {dibujables.map(({ potrero, poligono }) => (
        <PoligonoPotreroDibujado
          key={potrero.id}
          potrero={potrero}
          poligono={poligono}
          editable={modo === 'editar' && potreroEditandoId === potrero.id}
          // Mientras se dibuja o se edita, tocar otro potrero no navega a
          // ningún lado: el toque es parte del trazo.
          onClick={modo === 'ver' && onSeleccionar ? () => onSeleccionar(potrero) : undefined}
          onEditado={onEditado}
        />
      ))}
    </MapContainer>
  );
}

/** Un potrero pintado en el mapa, con su nombre encima. */
function PoligonoPotreroDibujado({
  potrero,
  poligono,
  editable,
  onClick,
  onEditado,
}: {
  potrero: Potrero;
  poligono: PoligonoPotrero;
  editable: boolean;
  onClick?: () => void;
  onEditado: (id: string, geometria: PoligonoPotrero, hectareas: number) => void;
}) {
  const [capa, setCapa] = useState<L.Polygon | null>(null);
  const color = hexDeColor(potrero.color);
  const puntos = useMemo(() => aLeaflet(poligono), [poligono]);

  // Por lo mismo que en ControlDibujo: sin el ref, cada render desengancharía
  // la edición en curso mientras el usuario tiene un vértice agarrado.
  const alEditar = useRef(onEditado);
  useEffect(() => {
    alEditar.current = onEditado;
  }, [onEditado]);

  useEffect(() => {
    if (!capa) return;

    if (!editable) {
      capa.pm.disable();
      return;
    }

    capa.pm.enable({ allowSelfIntersection: false });

    // `pm:update` avisa una sola vez al terminar de mover, no en cada píxel del
    // arrastre — un guardado por vértice movido sería una escritura por cuadro
    // de animación contra Supabase.
    const alActualizar = () => {
      const anillos = capa.getLatLngs() as L.LatLng[][];
      const nuevos = (anillos[0] ?? []).map((p) => [p.lat, p.lng] as [number, number]);
      if (nuevos.length < 3) return;

      const geometria = aGeoJSON(nuevos);
      alEditar.current(potrero.id, geometria, hectareasDe(geometria));
    };

    capa.on('pm:update', alActualizar);

    return () => {
      capa.off('pm:update', alActualizar);
      capa.pm.disable();
    };
  }, [capa, editable, potrero.id]);

  return (
    <Polygon
      ref={setCapa}
      positions={puntos}
      pathOptions={{
        color,
        weight: editable ? 4 : 3,
        // Relleno translúcido: tapar la foto satelital con color sólido borra
        // justamente la referencia que el usuario usa para ubicarse.
        fillOpacity: editable ? 0.4 : 0.25,
      }}
      eventHandlers={onClick ? { click: onClick } : undefined}
    >
      <Tooltip permanent direction="center" className={styles.etiqueta}>
        {potrero.nombre}
      </Tooltip>
    </Polygon>
  );
}

export default MapaPotreros;
