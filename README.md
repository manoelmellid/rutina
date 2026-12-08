# Rutina

Una app para el iPhone que responde a tres preguntas del día a día: **qué comemos, qué hay que comprar
y qué toca en el gimnasio.**

Es una web que se instala como una app. Funciona sin conexión, no pide cuenta y **todos los datos se
quedan en el teléfono**: no hay servidor.

## Qué puedes hacer

**Planificar las comidas**
- Comida y cena de cada día, por semanas, o varias semanas de un vistazo en el calendario.
- Guardar tus platos con ingredientes y elaboración.
- Rellenar los huecos con una propuesta automática que evita repetir lo reciente. Puedes cambiar o
  quitar cualquier plato antes de guardarla.
- Marcar los días de tupper o de comer fuera.

**Hacer la compra** *(modo completo)*
- La lista sale sola de lo que hay planificado para los próximos días.
- Descuenta lo que ya tienes en la despensa y redondea al tamaño del paquete.
- La despensa se va gastando según lo que cocinas y avisa de lo que está a punto de caducar.

**Seguir tu rutina de gimnasio** *(modo completo)*
- Cargas tu rutina en un archivo de texto y cada día ves la sesión que toca.
- Apuntas peso y repeticiones, ves lo que hiciste la última vez y puedes exportarlo todo.

La app arranca en **modo sencillo**, solo con las comidas. El modo completo se activa en Ajustes.

## Instalarla en el iPhone

1. Abrir la web de la app en Safari.
2. Tocar **Compartir** → **Añadir a pantalla de inicio**.

Como los datos solo están en tu teléfono, conviene exportar una copia de vez en cuando desde Ajustes.

## El archivo de la rutina de gimnasio

Es un archivo Markdown (`.md`). Cada título con un día de la semana es una sesión y cada `###` es un
ejercicio:

```markdown
## Lunes — Torso

### Ejercicio 1 · Press de pecho

**3 x 8-10** · **40 kg** · **Descanso 90 s**

**Ejecución**
1. Baja la barra hasta el pecho.

**Notas**
- Codos a 45 grados.
```

## Ponerla en marcha en tu ordenador

Hace falta [Node.js](https://nodejs.org).

```bash
npm install
```

```bash
npm run dev
```

Hecha con React, TypeScript y Vite. Los datos se guardan con IndexedDB.

## Créditos

Es un proyecto personal. Las animaciones de los ejercicios son © [Gym visual](https://gymvisual.com)
y están aquí solo para uso personal.
