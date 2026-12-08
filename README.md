# Rutina

App personal para iPhone para organizar el día a día: qué se come, qué hay que comprar y qué toca en
el gimnasio. Es una web instalable (PWA): se añade a la pantalla de inicio desde Safari, funciona sin
conexión y **todos los datos se quedan en el teléfono**. No hay servidor ni cuentas.

## Qué hace

La app tiene dos modos, que se eligen en Ajustes.

**Modo sencillo** (el de serie): Hoy, Comidas, Calendario y Platos.

**Modo completo**: Hoy, Comidas, Compra y Gym, con despensa.

| Sección | Para qué |
|---|---|
| **Hoy** | Comida y cena del día, próximos días y, en modo completo, resumen de compra y gym |
| **Comidas** | Planificar comida y cena por semanas, generar una propuesta, o marcar Tupper / Fuera |
| **Calendario** | Varias semanas de un vistazo, en horizontal |
| **Platos** | Recetas con ingredientes, elaboración, tipo y categorías |
| **Compra** | Lista que sale sola del plan de los próximos días, descontando la despensa |
| **Despensa** | Lo que hay en casa, qué está abierto y qué caduca pronto |
| **Gym** | Abre una rutina en `.md`, muestra la sesión del día y guarda pesos y repeticiones |
| **Ajustes** | Modo, generador, categorías y exportar o importar los datos |

Los datos solo están en el teléfono, así que conviene **exportarlos de vez en cuando** desde Ajustes.

## Instalar en el iPhone

1. Abrir la web en Safari.
2. Compartir → **Añadir a pantalla de inicio**.

## Desarrollo

Vite, React 19, TypeScript, React Router, CSS Modules, `idb` (IndexedDB), `marked` y `DOMPurify`
(rutinas de gym) y `vite-plugin-pwa`.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

```bash
npm run lint
```

Cada push a `main` se publica automáticamente en Vercel.

### GIFs de los ejercicios

Para copiar a `public/gym/` las imágenes que usa una rutina:

```bash
npm run gym:gifs -- ruta/al/archivo.md
```

Los GIFs son © [Gym visual](https://gymvisual.com) y están aquí solo para uso personal.

## Estructura de archivos

```
.
├── index.html                 Página base y ajustes de iOS
├── vite.config.ts             Compilación, manifest y funcionamiento sin conexión
├── vercel.json                Que recargar cualquier ruta no dé error
├── package.json
├── tsconfig*.json · .oxlintrc.json
├── .claude/launch.json        Servidor de desarrollo
├── public/
│   ├── icons/                 Icono de la app
│   └── gym/                   GIFs de los ejercicios
├── scripts/
│   └── gym-gifs.mjs           Copia los GIFs que usa una rutina
└── src/
    ├── main.tsx               Arranque
    ├── App.tsx                Rutas
    ├── index.css
    ├── styles/
    │   ├── tokens.css         Colores, medidas y modo oscuro
    │   └── global.css
    ├── screens/               Una por pantalla
    │   ├── HoyScreen.tsx
    │   ├── ComidasScreen.tsx
    │   ├── MesScreen.tsx              Calendario en horizontal
    │   ├── PlatosScreen.tsx
    │   ├── RestriccionesScreen.tsx    Sin hacer todavía
    │   ├── CompraScreen.tsx
    │   ├── DespensaScreen.tsx
    │   ├── IngredientesScreen.tsx
    │   ├── GymScreen.tsx
    │   ├── FinanzasScreen.tsx         Oculta, sin hacer todavía
    │   └── AjustesScreen.tsx
    ├── features/              Piezas propias de cada sección
    │   ├── comidas/
    │   │   ├── DayCard.tsx                  Tarjeta de un día
    │   │   ├── WeekNav.tsx                  Cambiar de semana
    │   │   ├── AsignarComidaPanel.tsx       Elegir plato, Tupper o Fuera
    │   │   ├── PropuestaGeneradorPanel.tsx  Revisar lo generado
    │   │   ├── PlatoDetail.tsx              Ficha de un plato
    │   │   └── CategoriaPicker.tsx
    │   ├── compra/
    │   │   ├── CompraItemRow.tsx
    │   │   └── IngredienteDetail.tsx
    │   ├── gym/
    │   │   ├── RegistroSesion.tsx           Sesión del día y guardado
    │   │   ├── TarjetaEjercicio.tsx
    │   │   ├── FichaEjercicio.tsx           Series, peso y descanso
    │   │   └── MenuGym.tsx
    │   └── ajustes/
    │       └── CategoriasManager.tsx
    ├── components/            Piezas comunes
    │   ├── Layout.tsx · TopBar.tsx · TabBar.tsx
    │   ├── ConfirmDialog.tsx · SegmentedControl.tsx · Stepper.tsx · Switch.tsx
    │   ├── MarkdownView.tsx · Placeholder.tsx · ModoProvider.tsx
    │   └── icons.tsx
    └── lib/                   Lógica sin pantalla
        ├── db.ts                  Base de datos del teléfono
        ├── migrations.ts          Poner al día datos antiguos
        ├── backup.ts              Exportar e importar
        ├── generador.ts           Propuesta de comidas y cenas
        ├── compra.ts              Cálculo de la lista de la compra
        ├── consumo.ts             Restar de la despensa lo cocinado
        ├── despensa.ts            Lotes y caducidad
        ├── units.ts               Gramos, mililitros y unidades
        ├── gymSesiones.ts         Separar la rutina por días
        ├── gymEjercicios.ts       Leer cada ejercicio
        ├── gymRegistro.ts         Entrenos guardados y exportación
        ├── markdown.ts            Mostrar `.md` de forma segura
        ├── compartir.ts           Menú de compartir
        ├── week.ts                Fechas y semanas
        ├── nombres.ts             Avisar de nombres repetidos
        ├── modo.ts · layoutContext.ts
        ├── useSubViewHistory.ts   Que deslizar atrás vuelva un paso
        ├── centrarCampo.ts        Teclado sin tirones
        └── appHeight.ts           Alto de pantalla en iOS
```

Casi todos los `.tsx` tienen al lado un `.module.css` con sus estilos.
