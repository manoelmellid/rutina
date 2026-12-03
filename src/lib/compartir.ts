/**
 * Entrega un archivo de texto generado en la app: menú de compartir del sistema (en iOS permite
 * "Guardar en Archivos") y, donde no exista, descarga normal. Llamar directamente desde un toque:
 * `navigator.share` exige el gesto del usuario.
 */
export function compartirTexto(nombre: string, texto: string): void {
  const file = ['text/markdown', 'text/plain']
    .map((type) => new File([texto], nombre, { type }))
    .find((f) => navigator.canShare?.({ files: [f] }));
  if (!file) {
    descargar(nombre, texto);
    return;
  }
  navigator.share({ files: [file] }).catch((e: unknown) => {
    // Cerrar el menú sin elegir nada no es un error.
    if (!(e instanceof DOMException && e.name === 'AbortError')) descargar(nombre, texto);
  });
}

function descargar(nombre: string, texto: string): void {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/markdown' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}
