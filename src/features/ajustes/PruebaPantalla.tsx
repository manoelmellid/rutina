import { useEffect, useState } from 'react';
import { SegmentedControl } from '../../components/SegmentedControl';
import { guardarColores, guardarModoPrueba, leerColores, leerModoPrueba, type ModoPrueba } from '../../lib/pruebaPantalla';
import styles from '../../screens/AjustesScreen.module.css';

const MODOS: { value: ModoPrueba; label: string }[] = [
  { value: 'no', label: 'Normal' },
  { value: 'a', label: 'Prueba A' },
  { value: 'b', label: 'Prueba B' },
];

function medirCss(alto: string): number {
  const sonda = document.createElement('div');
  sonda.style.cssText = `position:fixed;visibility:hidden;height:${alto}`;
  document.body.appendChild(sonda);
  const medida = sonda.offsetHeight;
  sonda.remove();
  return medida;
}

function medidas(): string {
  const barra = document.querySelector('nav')?.getBoundingClientRect();
  return [
    `instalada ${window.matchMedia('(display-mode: standalone)').matches ? 'sí' : 'no'}`,
    `pantalla ${window.screen.height}`,
    `ventana ${window.innerHeight}`,
    `visible ${Math.round(window.visualViewport?.height ?? 0)}`,
    `lvh ${medirCss('100lvh')}`,
    `dvh ${medirCss('100dvh')}`,
    `arriba ${medirCss('env(safe-area-inset-top)')}`,
    `abajo ${medirCss('env(safe-area-inset-bottom)')}`,
    `app ${document.documentElement.style.getPropertyValue('--app-height')}`,
    `pestañas acaban ${barra ? Math.round(barra.bottom) : '-'}`,
  ].join(' · ');
}

/** PRUEBA TEMPORAL, ver `lib/pruebaPantalla.ts`. */
export function PruebaPantalla() {
  const [abierta, setAbierta] = useState(false);
  const [modo, setModo] = useState(leerModoPrueba);
  const [texto, setTexto] = useState('');
  const [colores, setColores] = useState(leerColores);

  // iOS puede volver a medir un instante después del toque: las cifras se releen solas.
  useEffect(() => {
    if (!abierta) return;
    const reloj = window.setInterval(() => setTexto(medidas()), 500);
    return () => window.clearInterval(reloj);
  }, [abierta]);

  function cambiar(nuevo: ModoPrueba) {
    guardarModoPrueba(nuevo);
    setModo(nuevo);
    setTexto(medidas());
  }

  return (
    <>
      <div className={styles.group}>
        <button
          type="button"
          className={styles.row}
          onClick={() => {
            setAbierta((v) => !v);
            setTexto(medidas());
          }}
        >
          Prueba de pantalla (temporal)
        </button>
      </div>
      {abierta && (
        <>
          <div className={styles.stackedRow}>
            <SegmentedControl<ModoPrueba> options={MODOS} value={modo} onChange={cambiar} />
          </div>
          <div className={styles.stackedRow}>
            <SegmentedControl<'si' | 'no'>
              options={[
                { value: 'no', label: 'Sin colores' },
                { value: 'si', label: 'Con colores' },
              ]}
              value={colores ? 'si' : 'no'}
              onChange={(valor) => {
                guardarColores(valor === 'si');
                setColores(valor === 'si');
              }}
            />
          </div>
          {colores && (
            <p className={styles.hint}>
              Naranja: cabecera. Verde: contenido. Azul: barra de pestañas. Celeste: pestañas.
              Amarillo o rosa: fondo que la app no cubre.
            </p>
          )}
          <p className={styles.hint}>
            Elige una, cierra la app del todo, vuelve a abrirla y entra aquí a mirar las medidas.
          </p>
          <p className={styles.hint}>{texto}</p>
        </>
      )}
    </>
  );
}
