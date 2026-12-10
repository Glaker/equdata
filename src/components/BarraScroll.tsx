import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useMediaQuery } from '@mantine/hooks';
import clases from './BarraScroll.module.css';

/** Alto mínimo de la barra: en una página muy larga, más chica no se agarra. */
const ALTO_MINIMO = 40;

/**
 * Barra de scroll de la PÁGINA que flota sobre el contenido (pedido de Gero,
 * 10/12/2026). La nativa de Windows/Linux es una columna gris de 15px al lado
 * de todo: le come ancho a la planilla y corta el header, que dejaba de llegar
 * al borde de la ventana.
 *
 * La página sigue scrolleando la VENTANA, igual que antes: esto sólo dibuja.
 * No se metió el contenido en un ScrollArea a propósito: las barras `sticky`
 * de Hacienda y Masivos se pegan a la ventana con `top: ALTO_HEADER`, y
 * adentro de otro contenedor de scroll dejarían de pegarse. La rueda, el
 * teclado y el touchpad siguen siendo los del navegador.
 *
 * Sólo con mouse (`pointer: fine`): en el celular la barra del sistema ya
 * flota y no ocupa lugar, así que ahí no se reemplaza nada.
 *
 * Es decorativa para los lectores de pantalla (`aria-hidden`): el scroll de
 * verdad lo siguen dando el teclado y el navegador.
 */
export default function BarraScroll() {
  const conMouse = useMediaQuery('(pointer: fine)', true, { getInitialValueInEffect: false });
  const carrilRef = useRef<HTMLDivElement>(null);
  const barraRef = useRef<HTMLDivElement>(null);
  const arrastre = useRef<{ inicioY: number; inicioScroll: number; factor: number } | null>(null);

  useEffect(() => {
    if (!conMouse) return;
    const carril = carrilRef.current;
    const barra = barraRef.current;
    if (!carril || !barra) return;
    const doc = document.documentElement;
    let cuadro = 0;

    // Se escribe el estilo directo y no por estado: es un cálculo por cuadro
    // mientras se scrollea, y un render de React por cada uno no aporta nada.
    const pintar = () => {
      const total = doc.scrollHeight;
      const visible = window.innerHeight;
      const recorrido = total - visible;
      carril.toggleAttribute('data-oculta', recorrido <= 1);
      if (recorrido <= 1) return;
      const alto = carril.clientHeight;
      const altoBarra = Math.min(alto, Math.max(ALTO_MINIMO, (alto * visible) / total));
      const y = (Math.min(window.scrollY, recorrido) / recorrido) * (alto - altoBarra);
      barra.style.height = `${altoBarra}px`;
      barra.style.transform = `translateY(${y}px)`;
    };
    const programar = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(pintar);
    };

    pintar();
    window.addEventListener('scroll', programar, { passive: true });
    window.addEventListener('resize', programar);
    // El largo de la página cambia sin scroll ni resize: cuando llegan los
    // datos, al abrir "Más filtros", al cambiar de vista.
    const observador = new ResizeObserver(programar);
    observador.observe(document.body);
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener('scroll', programar);
      window.removeEventListener('resize', programar);
      observador.disconnect();
    };
  }, [conMouse]);

  if (!conMouse) return null;

  const alPresionar = (e: ReactPointerEvent<HTMLDivElement>) => {
    const carril = carrilRef.current;
    const barra = barraRef.current;
    if (e.button !== 0 || !carril || !barra) return;
    // Sin esto el arrastre selecciona el texto de la página.
    e.preventDefault();

    const rect = barra.getBoundingClientRect();
    if (e.clientY < rect.top || e.clientY > rect.bottom) {
      // Click en el carril, fuera de la barra: una pantalla para ese lado,
      // como la barra nativa.
      const sentido = e.clientY < rect.top ? -1 : 1;
      window.scrollBy({ top: sentido * window.innerHeight * 0.9 });
      return;
    }

    const recorrido = document.documentElement.scrollHeight - window.innerHeight;
    const libre = Math.max(1, carril.clientHeight - rect.height);
    arrastre.current = { inicioY: e.clientY, inicioScroll: window.scrollY, factor: recorrido / libre };
    carril.setPointerCapture(e.pointerId);
    carril.setAttribute('data-arrastrando', '');
  };

  const alMover = (e: ReactPointerEvent<HTMLDivElement>) => {
    const a = arrastre.current;
    if (!a) return;
    window.scrollTo(0, a.inicioScroll + (e.clientY - a.inicioY) * a.factor);
  };

  const alSoltar = () => {
    arrastre.current = null;
    carrilRef.current?.removeAttribute('data-arrastrando');
  };

  return (
    <div
      ref={carrilRef}
      className={clases.carril}
      aria-hidden
      onPointerDown={alPresionar}
      onPointerMove={alMover}
      onPointerUp={alSoltar}
      onLostPointerCapture={alSoltar}
    >
      <div ref={barraRef} className={clases.barra} />
    </div>
  );
}
