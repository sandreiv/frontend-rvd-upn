# Convocatoria de carga

La convocatoria de carga (`convocatoria de precarga`) define el periodo en el que una coordinación registra la carga docente. Sin ella no hay tipos de vinculación, docentes ni actividades en **Precarga docente**.

La pantalla vive en `/rvd/convocatoria-precarga`. El código de la interfaz está en `src/app/features/configuration/preload-call/`. El API está en `PreloadCallController` (`/configuration/preload-call`) y la lógica en `ConvocatoriaPrecargaServiceImpl`. La tabla principal es `RVDIES.CONVOCATORIA`.

En Vortal esta pantalla corresponde a la funcionalidad padre **01**. El menú y el guard de rutas usan ese código. El backend exige un JWT válido y autoriza cada verbo contra el catálogo de funcionalidades (`METHOD:URL`).

## Qué guarda una convocatoria

| Dato | Columna / tabla | Regla |
|---|---|---|
| Nombre | `CONV_NOMBRE` | Obligatorio en el formulario. Se recorta antes de guardar. |
| Descripción | `CONV_DESCRIPCION` | Opcional. |
| Periodo universitario | `PEUN_ID` | Obligatorio. Es el periodo académico de la convocatoria. |
| Intersemestral | `CONV_ESINTERSEMESTRAL` | `1` o `0`. Si no llega valor, el backend guarda `0`. |
| Fecha inicio y fecha fin | `CONV_FECHAINICIO`, `CONV_FECHAFIN` | Obligatorias. La fecha fin debe ser posterior a la fecha inicio. |
| Estado | `CONV_ESTADO` | `1` activo, `0` inactivo. El formulario siempre envía `1`. |
| Relación | `CONV_IDRELACION` | Apunta a la convocatoria del primer periodo. Solo se edita desde el modal de enlace. |
| Tipos de vinculación | `RVDIES.TIPOVINCULACIONCONVOCATORIA` | Catálogo asociado a esta convocatoria. |
| Periodos de extensión | `RVDIES.PERIODOEXTENSION` | Otros periodos del mismo año y del mismo número de periodo. |

Cada alta y cada cambio registra `CONV_REGISTRADOPOR` y `CONV_FECHACAMBIO`.

El estado que llega al backend se normaliza así: vacío queda en `1`; `0`, `I` o `INACTIVO` quedan en `0`; cualquier otro texto queda en `1`. La pantalla no ofrece un control para inactivar. Guardar o actualizar deja la convocatoria activa.

## Pantalla

Al entrar se listan todas las convocatorias, de la más reciente a la más antigua. El filtro por periodo universitario se aplica al pulsar **Filtrar** y vuelve a pedir el listado con `idPeriodoUniversidad`. **Limpiar** quita el filtro y vuelve a traer todas.

La tabla muestra nombre, descripción, periodo, fechas, si es intersemestral y el estado. Las acciones de fila son editar, relacionar (cuando aplica) y eliminar. La barra permite agregar, refrescar y eliminar las filas marcadas.

El formulario se abre al lado del listado. Crear parte con el periodo del filtro si hay uno aplicado, estado activo, intersemestral en no, sin relación y sin vinculaciones. Editar pide primero el detalle (`GET /detail/{id}`) para traer vinculaciones y periodos de extensión. Si ese detalle falla, el formulario se llena solo con los datos de la fila y **sin** vinculaciones ni periodos de extensión. Guardar en ese estado intenta quitar las vinculaciones y borra los periodos de extensión que ya existían.

## Formulario

Campos obligatorios: nombre, periodo universitario, fecha inicio y fecha fin. La descripción puede ir vacía.

La fecha fin tiene que ser mayor que la fecha inicio. Si son iguales o la fin es anterior, el control queda inválido y el botón de guardar permanece deshabilitado. El mensaje del rango de fechas lo muestra el selector de fechas.

**Intersemestral** es una marca de la convocatoria (`1` / `0`). Se ve en el listado. Hoy ninguna otra regla de carga docente la consulta: no cambia grupos, horas ni la herencia de once meses.

El formulario conserva `idRelacion` en silencio. Crear deja la relación en nulo. Editar reenvía la relación que ya tenía la convocatoria. El enlace entre periodos no se elige en este formulario.

Al guardar, el modo edición llama `PUT /update/{id}`. El alta llama `POST /save`. El alta rechaza un cuerpo que ya traiga `id` (400). Si el guardado responde bien, se cierra el formulario y se recarga el listado. Si responde mal, el error queda en consola y el formulario sigue abierto.

## Tipos de vinculación

El selector lista los tipos activos del catálogo `RVDIES.TIPOVINCULACION` que todavía no están en la convocatoria. Un mismo tipo no se puede agregar dos veces desde la pantalla.

El nombre visible se arma con la clasificación y la dedicación del docente. Si falta una de las dos, se usa la que exista. Si no hay ninguna, se usa el tipo de contrato. Si el tipo es de planta y el nombre no contiene la palabra «planta», se le agrega `(Planta)`.

La tabla del formulario es informativa. Esos datos salen del catálogo y no se editan aquí:

- **Horas.** Si mínimo y máximo son positivos y el mínimo es menor, se muestra el rango (`8 - 40 h`). Si no, se muestra el único valor positivo. Se agrega el tipo de horas (Semanal o Semestral) cuando el catálogo lo trae. Cero o vacío se omiten.
- **Forma de pago.** Cátedra o salario, según el catálogo.
- **Tipo de contrato.** Contrato o norma.
- **Planta.** `TIVI_ESPLANTA = 1` se muestra como Sí.

Quitar un tipo en el formulario no lo borra hasta guardar. Al actualizar, el backend compara la lista enviada con la que ya está en `TIPOVINCULACIONCONVOCATORIA`:

- Un tipo que sigue en la lista se conserva. Su estado no se vuelve a escribir.
- Un tipo nuevo se inserta.
- Un tipo que se quitó se borra, salvo que ya tenga docentes en `RVDIES.CARGADOCENTE`. En ese caso responde **409**: «No es posible quitar un tipo de vinculación que ya tiene docentes registrados en esta convocatoria.»

La precarga docente solo ofrece los tipos asociados a la convocatoria elegida. El máximo y el mínimo de horas de cada docente salen de ese tipo de vinculación. La forma de pago de la carga también sale de ahí.

Para heredar docentes de once meses, la convocatoria del segundo periodo tiene que incluir el **mismo** `TIVI_ID` que tenía el docente en la convocatoria del primero. Si falta, la herencia responde 404 e indica el tipo que no existe en el destino.

## Periodos de extensión

Un periodo de extensión es otro `PEUN_ID` que se suma al periodo principal de la convocatoria. Sirve para que, al asignar una materia, aparezcan también los grupos de esos periodos.

El selector solo ofrece periodos que cumplan todo esto:

- Ya se eligió el periodo principal de la convocatoria.
- Mismo año (`anio` o `ano`).
- Mismo número de periodo (`periodo`, por ejemplo `1` o `2`).
- Distinto del periodo principal.
- Todavía no está en la lista.

Esa restricción la aplica la pantalla. El backend guarda el `PEUN_ID` que reciba, sin volver a comprobar año ni número de periodo.

Al editar, los periodos de extensión se reemplazan por completo: se borran los de `RVDIES.PERIODOEXTENSION` de esa convocatoria y se insertan los enviados. Quitar uno de la tabla y guardar lo elimina. El identificador `PEEX_ID` cambia en cada guardado; las consultas de grupos usan `PEUN_ID`, no `PEEX_ID`.

En la carga, los grupos de una materia salen de `ACADEMICO.GRUPO` cuyo periodo sea el de la convocatoria **o** cualquiera de sus periodos de extensión (`GrupoRepository.findByMateriaAndConvocatoria`).

## Relación entre el segundo periodo y el primero

La acción **Relacionar convocatoria** aparece cuando el periodo universitario de la fila es `2`, o cuando la convocatoria ya tiene `idRelacion`.

El modal lista las convocatorias cuyo periodo universitario es `1` y cuyo año es el de la convocatoria que se está enlazando. El año se toma de `periodo.anio` o `periodo.ano`. Si no viene, se busca un año de cuatro dígitos en el texto del periodo. Si tampoco está, se usa el año actual del navegador.

El backend, en `PUT /update-relation/{idConvocatoria}`, exige:

- La convocatoria destino existe.
- Si `idRelacion` viene nulo, se borra el vínculo.
- Si viene un id, la relacionada existe y es distinta de la destino.
- La destino pertenece a un periodo universitario cuyo `periodo` es `2`.
- La relacionada pertenece a un periodo cuyo `periodo` es `1`.
- Ambas tienen periodo universitario.

El backend no exige que las dos convocatorias sean del mismo año. Esa coincidencia la pide el listado del modal.

Guardar o borrar la relación **no copia docentes**. Solo escribe `CONV_IDRELACION`. La copia ocurre después, al abrir la coordinación en precarga docente.

El modal también contempla un modo de preasignación, pero esta pantalla siempre abre el enlace de periodo 1.

## Efecto en la precarga docente

**Precarga docente** (`/rvd/precarga-docente`) pide las convocatorias activas del periodo con `GET /configuration/load/list-active-calls`. Solo entran las de `CONV_ESTADO = 1`. Una convocatoria inactiva no se puede elegir para cargar docentes.

Al abrir una coordinación de una convocatoria de segundo periodo, la pantalla llama `POST /configuration/load/inherit-once-meses-professors` **antes** de listar o agregar docentes. La relación tiene que estar guardada antes de ese llamado y antes de registrar docentes a mano.

La herencia hace lo siguiente:

1. Si la coordinación ya tiene cualquier docente en la convocatoria destino, no copia nada y termina.
2. Si la destino no tiene `CONV_IDRELACION`, termina sin copiar.
3. Busca en la convocatoria relacionada, para esa misma coordinación, las cargas con `CADO_ONCEMESES = 1`.
4. Por cada una, resuelve el tipo de vinculación de la destino con el mismo `TIVI_ID`. Si no existe, falla.
5. Exige categoría de catedrático en la carga origen.
6. Si esa persona ya está en la vinculación destino y en la misma coordinación, la omite.
7. Inserta una carga nueva y una fila en `RVDIES.ESTADOCARGA` con el estado de orden 1.

La copia conserva persona, categoría, coordinación, fechas, vigencia, horas, valor hora, puntos, valor punto, semanas y la marca de once meses. La carga nueva queda con `CADO_ESTADO = 0`. No copia filas de `RVDIES.DETALLECARGADOCENTE`: las actividades no pasan al segundo periodo.

Si no hay docentes de once meses, la operación responde bien y no inserta nada.

## Eliminación

Eliminar una fila, o las filas marcadas, pide confirmación. La pantalla llama `POST /configuration/preload-call/delete/{id}` una vez por convocatoria, en paralelo. No usa `POST /delete-bulk`, aunque ese endpoint existe.

Cada borrado, en una sola transacción:

1. Borra los periodos de extensión de la convocatoria.
2. Borra los tipos de vinculación de la convocatoria.
3. Borra la convocatoria.

No comprueba antes si hay docentes. Si algún tipo de vinculación ya tiene filas en `CARGADOCENTE`, la base rechaza el borrado. Lo mismo ocurre si otra convocatoria apunta a esta por `CONV_IDRELACION`. El procedimiento `RVD.PR_RVD_D_CONVOCATORIA` existe en la entidad y esta operación no lo ejecuta.

El borrado masivo de la pantalla no es atómico: cada id es una petición distinta. Si una falla, las anteriores pueden haber quedado eliminadas. Mientras una eliminación está en curso no se puede cerrar el modal.

## API de la pantalla

| Método y ruta | Uso |
|---|---|
| `GET /configuration/preload-call/list` | Listado. `idPeriodoUniversidad` es opcional. |
| `GET /configuration/preload-call/detail/{id}` | Detalle con vinculaciones y periodos de extensión. 404 si no existe. |
| `POST /configuration/preload-call/save` | Alta. Rechaza un `id` en el cuerpo. |
| `PUT /configuration/preload-call/update/{id}` | Actualización de datos, vinculaciones y periodos de extensión. |
| `POST /configuration/preload-call/delete/{id}` | Eliminación de una convocatoria. |
| `POST /configuration/preload-call/delete-bulk` | Eliminación de una lista. La pantalla no lo llama. |
| `GET /configuration/preload-call/list-by-first-period-by-year?year=` | Opciones del modal de enlace. |
| `PUT /configuration/preload-call/update-relation/{idConvocatoria}` | Cuerpo `{ "idRelacion": number \| null }`. |
| `GET /configuration/preload-call/list-university-period` | Periodos del filtro y del formulario. |
| `GET /configuration/preload-call/list-tipo-vinculacion` | Catálogo de tipos de vinculación. |
| `GET /configuration/preload-call/list-clasificacion-docente` | Nombres de la tabla de vinculaciones. |
| `GET /configuration/preload-call/list-dedicacion-docente` | Nombres de la tabla de vinculaciones. |
| `GET /configuration/preload-call/list-tipo-horas` | Semanal y semestral. |

El servicio de la pantalla también declara búsqueda de personas, búsqueda de coordinaciones, alta de tipo de vinculación y borrado masivo. Esta vista no los usa.

## Consideraciones al operar

- Cree la convocatoria y asocie los tipos de vinculación **antes** de registrar docentes. Después no se puede quitar un tipo que ya tenga carga.
- En una convocatoria de periodo 2, enlace la del periodo 1 **antes** de abrir la coordinación y antes de agregar docentes. Si la coordinación ya tiene docentes, la herencia de once meses no vuelve a ejecutarse.
- La convocatoria destino debe incluir cada tipo de vinculación (`TIVI_ID`) de los docentes de once meses del periodo 1.
- Marque los periodos de extensión si los grupos de la materia están en otro periodo del mismo año y del mismo número. Sin ellos, esos grupos no salen al asignar la materia.
- El filtro de la tabla no cambia lo que se puede crear. Solo acota el listado y propone el periodo al abrir un alta.
- Actualizar desde el formulario deja la convocatoria activa y conserva la relación. Para quitar la relación use **Eliminar enlace** en el modal.
- Una convocatoria inactiva deja de aparecer en precarga docente. Esta pantalla, al guardar, la vuelve a dejar activa.
- Si al editar no carga el detalle, cancele y vuelva a abrir. Guardar con el respaldo de la fila puede dejar la convocatoria sin sus vinculaciones y sin sus periodos de extensión.
