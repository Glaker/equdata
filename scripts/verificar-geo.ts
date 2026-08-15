// Ejercita la lógica pura de src/geo.ts sobre polígonos ficticios.
// No levanta la UI, no toca Supabase y no necesita Leaflet.
//
// Lo importante que se verifica acá es la SUPERFICIE: es el único número de
// esta feature que el usuario no puede chequear a ojo. Un polígono mal dibujado
// se ve mal en el mapa y se corrige; unas hectáreas mal calculadas se creen.
import {
  UBICACION_POR_DEFECTO,
  aGeoJSON,
  aLeaflet,
  centroDe,
  colorSugerido,
  esPoligonoValido,
  hectareasDe,
  hexDeColor,
  limitesDe,
  limitesDeVarios,
  type PoligonoPotrero,
  type PuntoLeaflet,
} from '../src/geo';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra = '') {
  if (condicion) {
    console.log(`  ok   ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre} ${extra}`);
  }
}

/** Compara con tolerancia relativa: la esfera no da el número exacto del plano. */
function cerca(obtenido: number, esperado: number, toleranciaRelativa: number) {
  return Math.abs(obtenido - esperado) <= esperado * toleranciaRelativa;
}

/** Rectángulo con esquina suroeste en (lat, lng) y lados en grados. */
function rectangulo(lat: number, lng: number, dLat: number, dLng: number): PoligonoPotrero {
  return {
    type: 'Polygon',
    coordinates: [[
      [lng, lat],
      [lng + dLng, lat],
      [lng + dLng, lat + dLat],
      [lng, lat + dLat],
      [lng, lat],
    ]],
  };
}

const LAT_25_DE_MAYO = UBICACION_POR_DEFECTO[0];
const LNG_25_DE_MAYO = UBICACION_POR_DEFECTO[1];

// ---------------------------------------------------------------------------
console.log('\nSuperficie — contra la medida calculada aparte');
// ---------------------------------------------------------------------------
// El esperado NO sale de correr esta misma función (eso no probaría nada): sale
// de la aproximación plana, que a esta escala y latitud es válida. Un grado de
// latitud son ~110.946 m en el paralelo -35; uno de longitud, ~111.320 m por el
// coseno de la latitud. Con lados de un kilómetro la curvatura es despreciable,
// así que las dos cuentas tienen que coincidir dentro del 0,5%.
{
  const metrosPorGradoLat = 110946;
  const metrosPorGradoLng = 111320 * Math.cos((LAT_25_DE_MAYO * Math.PI) / 180);

  const dLat = 0.01;
  const dLng = 0.01;
  const esperadoHa =
    (dLat * metrosPorGradoLat * (dLng * metrosPorGradoLng)) / 10_000;

  const obtenido = hectareasDe(rectangulo(LAT_25_DE_MAYO, LNG_25_DE_MAYO, dLat, dLng));

  chequear(
    'un rectángulo de 0,01° de lado en 25 de Mayo da ~101 ha',
    cerca(obtenido, esperadoHa, 0.005),
    `(obtenido ${obtenido} ha, esperado ~${esperadoHa.toFixed(1)} ha)`,
  );
}

{
  // Un potrero chico y realista: 500 m × 400 m = 20 ha.
  const dLat = 500 / 110946;
  const dLng = 400 / (111320 * Math.cos((LAT_25_DE_MAYO * Math.PI) / 180));
  const obtenido = hectareasDe(rectangulo(LAT_25_DE_MAYO, LNG_25_DE_MAYO, dLat, dLng));

  chequear(
    'un potrero de 500 m × 400 m da 20 ha',
    cerca(obtenido, 20, 0.01),
    `(obtenido ${obtenido} ha)`,
  );
}

{
  // Un triángulo es la mitad del rectángulo que lo contiene.
  const dLat = 0.01;
  const dLng = 0.01;
  const areaRectangulo = hectareasDe(
    rectangulo(LAT_25_DE_MAYO, LNG_25_DE_MAYO, dLat, dLng),
  );
  const triangulo: PoligonoPotrero = {
    type: 'Polygon',
    coordinates: [[
      [LNG_25_DE_MAYO, LAT_25_DE_MAYO],
      [LNG_25_DE_MAYO + dLng, LAT_25_DE_MAYO],
      [LNG_25_DE_MAYO, LAT_25_DE_MAYO + dLat],
      [LNG_25_DE_MAYO, LAT_25_DE_MAYO],
    ]],
  };

  chequear(
    'un triángulo mide la mitad del rectángulo que lo contiene',
    cerca(hectareasDe(triangulo), areaRectangulo / 2, 0.01),
    `(triángulo ${hectareasDe(triangulo)} ha, rectángulo ${areaRectangulo} ha)`,
  );
}

// ---------------------------------------------------------------------------
console.log('\nSuperficie — casos borde');
// ---------------------------------------------------------------------------
{
  // EL CASO IMPORTANTE: nadie le puede pedir al usuario que dibuje en un
  // sentido determinado. El área esférica sale con signo según el sentido del
  // trazo, así que sin el valor absoluto la mitad de los potreros del país
  // quedarían con hectáreas negativas.
  const horario = rectangulo(LAT_25_DE_MAYO, LNG_25_DE_MAYO, 0.01, 0.01);
  const antihorario: PoligonoPotrero = {
    type: 'Polygon',
    coordinates: [[...horario.coordinates[0]].reverse()],
  };

  chequear(
    'dibujar el potrero al revés da la MISMA superficie, no una negativa',
    hectareasDe(antihorario) === hectareasDe(horario) && hectareasDe(antihorario) > 0,
    `(horario ${hectareasDe(horario)} ha, antihorario ${hectareasDe(antihorario)} ha)`,
  );
}

{
  const dosPuntos: PoligonoPotrero = {
    type: 'Polygon',
    coordinates: [[[LNG_25_DE_MAYO, LAT_25_DE_MAYO], [LNG_25_DE_MAYO + 0.01, LAT_25_DE_MAYO]]],
  };
  chequear('una línea (dos puntos) mide 0 ha, no rompe', hectareasDe(dosPuntos) === 0);

  const vacio: PoligonoPotrero = { type: 'Polygon', coordinates: [[]] };
  chequear('un anillo vacío mide 0 ha, no rompe', hectareasDe(vacio) === 0);
}

{
  // El hemisferio no cambia nada: latitud negativa es lo normal acá, pero el
  // día que alguien pruebe la app con un campo del norte tiene que andar igual.
  const sur = hectareasDe(rectangulo(-35, -60, 0.01, 0.01));
  const norte = hectareasDe(rectangulo(35, -60, 0.01, 0.01));
  chequear(
    'un potrero en el hemisferio norte mide lo mismo que su espejo del sur',
    cerca(norte, sur, 0.001),
    `(sur ${sur} ha, norte ${norte} ha)`,
  );
}

// ---------------------------------------------------------------------------
console.log('\nConversión entre GeoJSON [lng, lat] y Leaflet [lat, lng]');
// ---------------------------------------------------------------------------
{
  // Si esta conversión se invierte, el potrero no tira ningún error: se dibuja
  // en el lugar equivocado del planeta. Por eso el chequeo es explícito sobre
  // coordenadas asimétricas, donde confundir lat con lng se nota.
  const geo: PoligonoPotrero = {
    type: 'Polygon',
    coordinates: [[[-60.17, -35.43], [-60.16, -35.43], [-60.16, -35.42], [-60.17, -35.43]]],
  };
  const puntos = aLeaflet(geo);

  chequear(
    'aLeaflet da [lat, lng] — la latitud primero',
    puntos[0][0] === -35.43 && puntos[0][1] === -60.17,
    `(obtenido [${puntos[0]}])`,
  );

  const vuelta = aGeoJSON(puntos);
  chequear(
    'ida y vuelta no mueve el polígono de lugar',
    JSON.stringify(vuelta.coordinates[0]) === JSON.stringify(geo.coordinates[0]),
    `(obtenido ${JSON.stringify(vuelta.coordinates[0])})`,
  );
}

{
  // Leaflet entrega los vértices SIN repetir el de cierre. Si aGeoJSON no lo
  // cierra, el GeoJSON es inválido y el área pierde el último triángulo.
  const abierto: PuntoLeaflet[] = [[-35.43, -60.17], [-35.43, -60.16], [-35.42, -60.16]];
  const cerrado = aGeoJSON(abierto);
  const anillo = cerrado.coordinates[0];

  chequear(
    'aGeoJSON cierra el anillo que Leaflet entrega abierto',
    anillo.length === 4 &&
      anillo[0][0] === anillo[3][0] &&
      anillo[0][1] === anillo[3][1],
    `(quedó con ${anillo.length} posiciones)`,
  );

  // Y si ya venía cerrado, no lo cierra dos veces.
  const yaCerrado = aGeoJSON([...abierto, abierto[0]]);
  chequear(
    'un anillo que ya venía cerrado no se cierra dos veces',
    yaCerrado.coordinates[0].length === 4,
    `(quedó con ${yaCerrado.coordinates[0].length} posiciones)`,
  );
}

// ---------------------------------------------------------------------------
console.log('\nValidación de lo que viene de la base');
// ---------------------------------------------------------------------------
{
  const valido = rectangulo(LAT_25_DE_MAYO, LNG_25_DE_MAYO, 0.01, 0.01);
  chequear('un polígono bien formado pasa', esPoligonoValido(valido));

  chequear('null no pasa', !esPoligonoValido(null));
  chequear('undefined no pasa', !esPoligonoValido(undefined));
  chequear('un string no pasa', !esPoligonoValido('Polygon'));
  chequear('un objeto vacío no pasa', !esPoligonoValido({}));
  chequear(
    'un LineString no pasa aunque tenga coordenadas',
    !esPoligonoValido({ type: 'LineString', coordinates: [[-60, -35], [-61, -36]] }),
  );
  chequear(
    'un anillo de 3 posiciones no pasa (no encierra superficie)',
    !esPoligonoValido({
      type: 'Polygon',
      coordinates: [[[-60, -35], [-61, -36], [-60, -35]]],
    }),
  );
  chequear(
    'una latitud imposible (95°) no pasa',
    !esPoligonoValido({
      type: 'Polygon',
      coordinates: [[[-60, 95], [-61, 95], [-61, 94], [-60, 95]]],
    }),
  );
  chequear(
    'un NaN adentro no pasa',
    !esPoligonoValido({
      type: 'Polygon',
      coordinates: [[[-60, NaN], [-61, -36], [-61, -35], [-60, NaN]]],
    }),
  );
}

// ---------------------------------------------------------------------------
console.log('\nEncuadre del mapa');
// ---------------------------------------------------------------------------
{
  const p = rectangulo(-35.43, -60.17, 0.01, 0.01);
  const l = limitesDe(p)!;

  chequear(
    'los límites de un rectángulo son sus propias esquinas',
    cerca(Math.abs(l.suroeste[0]), 35.43, 0.0001) &&
      cerca(Math.abs(l.noreste[0]), 35.42, 0.0001),
    `(suroeste ${l.suroeste}, noreste ${l.noreste})`,
  );
}

{
  // Dos potreros separados: el encuadre tiene que abarcar a los dos, que es lo
  // que hace que al entrar se vea el campo entero y no sólo el primero.
  const oeste = rectangulo(-35.43, -60.20, 0.01, 0.01);
  const este = rectangulo(-35.40, -60.10, 0.01, 0.01);
  const l = limitesDeVarios([oeste, este])!;

  chequear(
    'el encuadre de varios potreros abarca a todos',
    l.suroeste[0] <= -35.43 && l.suroeste[1] <= -60.20 &&
      l.noreste[0] >= -35.39 && l.noreste[1] >= -60.09,
    `(suroeste ${l.suroeste}, noreste ${l.noreste})`,
  );

  chequear('sin potreros dibujados no hay encuadre (cae al GPS)', limitesDeVarios([]) === null);
}

{
  // El centro se usa para colgar el nombre del potrero. Si contara el vértice
  // de cierre —que repite el primero— la etiqueta quedaría corrida hacia esa
  // esquina en vez de en el medio.
  const p = rectangulo(-35.44, -60.18, 0.02, 0.02);
  const c = centroDe(p)!;

  chequear(
    'el centro de un rectángulo cae en el medio, no corrido al vértice de cierre',
    cerca(Math.abs(c[0]), 35.43, 0.0001) && cerca(Math.abs(c[1]), 60.17, 0.0001),
    `(obtenido [${c}])`,
  );
}

// ---------------------------------------------------------------------------
console.log('\nPaleta de colores');
// ---------------------------------------------------------------------------
{
  chequear('un color conocido devuelve su hex', hexDeColor('verde') === '#40C057');
  chequear(
    'un color desconocido cae al primero de la paleta, no a undefined',
    hexDeColor('fucsia-flúor') === '#FFD43B',
  );
  chequear('un color nulo cae al primero de la paleta', hexDeColor(null) === '#FFD43B');
  chequear(
    'el color sugerido da la vuelta a la paleta en vez de romper',
    colorSugerido(0) === 'amarillo' && colorSugerido(8) === 'amarillo' && colorSugerido(9) === 'verde',
  );
}

// ---------------------------------------------------------------------------
console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} FALLAS\n`);
process.exit(fallos === 0 ? 0 : 1);
