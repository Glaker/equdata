// Ejercita la lógica pura de src/croquis.ts sobre datos ficticios.
// No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-croquis.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  CROQUIS_VACIO,
  DISTANCIA_MINIMA,
  LIENZO,
  croquisDe,
  esCroquisValido,
  estaVacio,
  lejosDelUltimo,
  normalizar,
  trazoAPath,
} from '../src/croquis';
import type { Croquis, Trazo } from '../src/croquis';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

const trazo = (p: Partial<Trazo> = {}): Trazo => ({
  color: '#2C3E50',
  grosor: 9,
  puntos: [{ x: 0.1, y: 0.2 }, { x: 0.3, y: 0.4 }],
  ...p,
});

const croquis = (p: Partial<Croquis> = {}): Croquis => ({
  version: 1,
  fotoUrl: null,
  trazos: [trazo()],
  ...p,
});

console.log('\nNormalizar — la trampa de las coordenadas');
{
  chequear('un punto adentro pasa igual',
    normalizar(0.5, 0.25).x === 0.5 && normalizar(0.5, 0.25).y === 0.25);

  // El dedo se va del borde mientras dibuja: eso NO puede guardar un -0.3,
  // porque al redibujarlo la marca queda fuera del animal.
  chequear('recorta por abajo', normalizar(-0.3, -2).x === 0 && normalizar(-0.3, -2).y === 0);
  chequear('recorta por arriba', normalizar(1.4, 9).x === 1 && normalizar(1.4, 9).y === 1);
  chequear('los bordes exactos se conservan',
    normalizar(0, 1).x === 0 && normalizar(0, 1).y === 1);
}

console.log('\nValidar lo que viene de la base');
{
  chequear('un croquis bien formado pasa', esCroquisValido(croquis()));
  chequear('el vacío pasa', esCroquisValido(CROQUIS_VACIO));
  chequear('con foto pasa', esCroquisValido(croquis({ fotoUrl: 'https://x/y.png' })));

  // La columna es jsonb y el CHECK sólo mira lo grueso: una fila tocada a mano
  // puede traer cualquier cosa, y no puede tumbar la ficha entera.
  chequear('null se rechaza', !esCroquisValido(null));
  chequear('un número se rechaza', !esCroquisValido(42));
  chequear('un array se rechaza', !esCroquisValido([]));
  chequear('sin version se rechaza', !esCroquisValido({ fotoUrl: null, trazos: [] }));
  chequear('otra version se rechaza',
    !esCroquisValido({ version: 2, fotoUrl: null, trazos: [] }));
  chequear('trazos que no son array se rechaza',
    !esCroquisValido({ version: 1, fotoUrl: null, trazos: 'nada' }));
  chequear('un trazo sin puntos array se rechaza',
    !esCroquisValido(croquis({ trazos: [{ color: '#000', grosor: 3, puntos: null }] as never })));
  chequear('un punto con x de texto se rechaza',
    !esCroquisValido(croquis({ trazos: [trazo({ puntos: [{ x: 'a', y: 1 }] as never })] })));
  chequear('un NaN se rechaza',
    !esCroquisValido(croquis({ trazos: [trazo({ puntos: [{ x: NaN, y: 0 }] })] })));
  chequear('grosor 0 se rechaza',
    !esCroquisValido(croquis({ trazos: [trazo({ grosor: 0 })] })));
  chequear('fotoUrl numérica se rechaza',
    !esCroquisValido(croquis({ fotoUrl: 5 as never })));

  // Un trazo SIN puntos es válido: es un trazo que todavía no se dibujó, no
  // un dato corrupto.
  chequear('un trazo con cero puntos es válido',
    esCroquisValido(croquis({ trazos: [trazo({ puntos: [] })] })));
}

console.log('\ncroquisDe — nunca devuelve null');
{
  chequear('basura cae al vacío', croquisDe('cualquier cosa') === CROQUIS_VACIO);
  chequear('undefined cae al vacío', croquisDe(undefined) === CROQUIS_VACIO);
  const bueno = croquis();
  chequear('lo válido pasa tal cual', croquisDe(bueno) === bueno);
}

console.log('\nDibujo — trazo a path de SVG');
{
  const d = trazoAPath(trazo({ puntos: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }));
  chequear('escala al lienzo, no deja 0..1',
    d === `M 0.0 0.0 L ${LIENZO}.0 ${LIENZO}.0`, d);

  // Un toque simple tiene que dejar una marca. Sin este caso, tocar la
  // pantalla una vez para marcar un remolino no dibujaba nada y parecía que
  // la app había ignorado el toque.
  const punto = trazoAPath(trazo({ puntos: [{ x: 0.5, y: 0.5 }] }));
  chequear('un solo punto dibuja igual (remolino)', punto === 'M 500.0 500.0 L 500.0 500.0', punto);
  chequear('sin puntos no dibuja nada', trazoAPath(trazo({ puntos: [] })) === '');

  const tres = trazoAPath(trazo({ puntos: [{ x: 0, y: 0 }, { x: 0.5, y: 0 }, { x: 1, y: 0 }] }));
  chequear('encadena con L', (tres.match(/L/g) ?? []).length === 2, tres);
}

console.log('\nRalentizar el guardado de puntos');
{
  const t = trazo({ puntos: [{ x: 0.5, y: 0.5 }] });

  chequear('un punto pegado al anterior se descarta',
    !lejosDelUltimo(t, { x: 0.5 + DISTANCIA_MINIMA / 2, y: 0.5 }));
  chequear('uno lo bastante lejos entra',
    lejosDelUltimo(t, { x: 0.5 + DISTANCIA_MINIMA * 2, y: 0.5 }));
  chequear('el primer punto de un trazo siempre entra',
    lejosDelUltimo(trazo({ puntos: [] }), { x: 0.1, y: 0.1 }));

  // La distancia es en diagonal, no por eje: dos movimientos chicos en x e y
  // suman lo suficiente y tienen que entrar.
  const diag = DISTANCIA_MINIMA * 0.8;
  chequear('mide en diagonal, no por eje',
    lejosDelUltimo(t, { x: 0.5 + diag, y: 0.5 + diag }));
}

console.log('\nVacío');
{
  chequear('sin trazos ni foto está vacío', estaVacio(CROQUIS_VACIO));
  chequear('con un trazo no está vacío', !estaVacio(croquis()));
  // Con foto y sin trazos NO está vacío: subir la foto ya es haber hecho algo.
  chequear('con foto y sin trazos no está vacío',
    !estaVacio(croquis({ fotoUrl: 'https://x/y.png', trazos: [] })));
}

console.log(fallos === 0 ? '\nTodo OK' : `\n${fallos} fallas`);
if (fallos > 0) process.exit(1);
