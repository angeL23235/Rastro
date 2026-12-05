# Rastro

Generador web de **bitácoras SENA (GFPI-F-147)** para la etapa productiva.

Rastro te ayuda a llenar, validar y descargar tu bitácora en Excel sin pelearte con la plantilla oficial. Puedes hacerlo con un formulario por pasos o con el asistente conversacional **Angel ML**.

## Qué puedes hacer

- Llenar la bitácora en **5 pasos**: datos personales, empresa, actividades, ARL/firmas y revisión
- Conversar con **Angel ML** para completar los mismos datos pregunta por pregunta
- **Importar un Excel anterior** para reutilizar datos fijos o crear la siguiente quincena
- Guardar **borradores** en el navegador y cargar/restaurar copias de seguridad en JSON
- Validar campos (correos, teléfonos, NIT, fechas, verbos en primera persona, etc.)
- Avisar sobre **festivos colombianos**, fines de semana y días hábiles sin cubrir
- Descargar el archivo **`.xlsx`** con el formato GFPI-F-147
- Usar **modo oscuro** (se guarda tu preferencia o sigue la del sistema)

## Requisitos

- [Node.js](https://nodejs.org/) **22** o superior (recomendado)
- npm

## Cómo correrlo en local

```powershell
npm install
npm run dev
```

Abre la URL que muestre Vite (por defecto `http://localhost:5173`).

### Otros comandos

```powershell
npm run build    # TypeScript + build de producción en dist/
npm run preview  # Previsualiza el build de producción
```

## Cómo usarlo

1. Abre la app e inicia una bitácora nueva, o carga un Excel/borrador anterior.
2. Completa tus datos en el formulario o pide ayuda a **Angel ML** (avatar flotante).
3. En actividades, puedes crear una fila por cada día hábil del período.
4. Revisa los pendientes en el último paso.
5. Descarga el Excel y, si quieres, guarda un borrador o una copia JSON.

### Importar Excel

Al subir una bitácora `.xlsx` puedes:

- **Crear siguiente bitácora**: copia datos fijos, avanza a la próxima quincena y deja actividades vacías
- **Editar esta bitácora**: carga también las actividades existentes

## Stack

| Pieza | Tecnología |
| --- | --- |
| UI | React 19 + TypeScript + Vite |
| Estilos | Tailwind CSS v4 |
| Excel | ExcelJS |
| Alertas | SweetAlert2 |
| Iconos | Lucide React |
| Deploy | Netlify (`netlify.toml` → `npm run build` → `dist/`) |

## Estructura del proyecto

```text
src/
  App.tsx                 # Flujo principal y navegación por pasos
  components/             # UI (formulario, chatbot, modales)
  constants/              # Catálogos y defaults
  types/                  # Tipos de la bitácora
  utils/                  # Excel, validación, festivos, tema, storage
public/                   # Assets estáticos (logo, avatares del chatbot)
```

## Datos en el navegador

Rastro guarda en `localStorage`:

- La bitácora en edición
- Los borradores guardados
- La preferencia de tema (claro/oscuro)

No se envían tus datos a un servidor: todo corre en el cliente.

## Licencia

ISC
