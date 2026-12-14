# Precarga docente

La precarga docente registra, por coordinación y convocatoria, los docentes y las horas de sus actividades. Parte de una convocatoria activa ya creada en **Convocatoria de carga**. Sin tipos de vinculación en esa convocatoria, esta pantalla no tiene pestañas donde cargar docentes.

La pantalla vive en `/rvd/precarga-docente`. El código está en `src/app/features/configuration/professor-preload/`. El API está en `LoadController` (`/configuration/load`) y la lógica en `CargaServiceImpl`. La carga de cada docente queda en `RVDIES.CARGADOCENTE` y sus actividades en `RVDIES.DETALLECARGADOCENTE`.

En Vortal corresponde a la funcionalidad padre **02**. El menú y el guard de rutas usan ese código. El backend exige un JWT válido y autoriza cada verbo contra el catálogo de funcionalidades (`METHOD:URL`). La persona del token es la que delimita las coordinaciones.

Las reglas de topes de horas al guardar actividades están en `docs/restricciones-de-horas.md`. Las de la convocatoria, la relación entre periodos y los periodos de extensión están en `docs/manual/convocatoria-de-carga.md`.

## Pantalla

Al entrar solo se cargan los periodos universitarios. La tabla queda vacía hasta filtrar.

1. Elegir el periodo. Eso pide las convocatorias activas de ese periodo (`CONV_ESTADO = 1`). Cambiar el periodo limpia la convocatoria elegida.
2. Elegir la convocatoria.
3. Pulsar **Filtrar**. Recién ahí se piden las coordinaciones.

**Filtrar** exige periodo y convocatoria. Si la convocatoria no pertenece a ese periodo, el backend responde 404.

El listado trae las coordinaciones activas de `RVDIES.PERSONACOORDINACION` de la persona autenticada, cruzadas con la convocatoria indicada. Quien no tenga coordinación activa no ve filas. La tabla muestra unidad, facultad (área de la coordinación padre), departamento, si es académica y el periodo. Solo se puede marcar una fila: la última selección reemplaza la anterior.

**Iniciar carga** abre el detalle de la coordinación marcada: resumen, totales y las pestañas de tipos de vinculación. **Volver al listado** deja marcada esa coordinación y vuelve a pedir el listado.

## Qué guarda una carga docente

Cada docente de la convocatoria es una fila de `RVDIES.CARGADOCENTE`.

| Dato | Origen | Regla |
|---|---|---|
| Persona | `PEGE_ID` | Obligatoria en el alta de la pantalla. |
| Tipo de vinculación de la convocatoria | `TIVC_ID` | Obligatorio. Es el tipo asociado a la convocatoria, no el del catálogo suelto. |
| Categoría | `CACA_ID` o categoría de escalafón | Una sola. Catedrático o escalafón, nunca las dos y nunca ninguna. |
| Coordinación | `COOR_ID` | La coordinación desde la que se registra. |
| Fechas, semanas, horas y valores | columnas de contrato | En planta no se envían. En salario y cátedra salen del formulario. |
| Once meses | `CADO_ONCEMESES` | `1` cuando las semanas son 48 o más. Si no, queda nulo. |
| Estado de flujo | `ESTA_ID` | Al crear, el estado de `RVDIES.ESTADOS` con orden `1` (Registrado). |
| Marca de registro | `CADO_ESTADO` | El alta la deja en `0`. El flujo usable es `ESTA_ID`, no esta marca. |
| Vigente | `CADO_VIGENTE` | El alta la deja en `1`. |

En la misma operación se inserta `RVDIES.ESTADOCARGA`: estado anterior nulo y estado nuevo el de orden 1.

Una persona solo puede tener una carga en la convocatoria. Si ya existe, el alta responde 409:

- Misma vinculación y misma coordinación: ya está registrado ahí.
- Misma vinculación y otra coordinación: hay que usar **Vincular docente compartido**.
- Otra vinculación: no se permite una segunda vinculación en la misma convocatoria.

## Tipos de vinculación

Al abrir la coordinación, en periodo 2 primero corre la herencia de once meses. Después se pide `GET /list-linkage-types-with-professors`. Cada pestaña es un tipo asociado a la convocatoria (`TIPOVINCULACIONCONVOCATORIA` + catálogo). El badge `verificados/total` cuenta docentes cuyo estado ya no es el de orden 1, sobre los docentes visibles en esa coordinación.

En cada pestaña solo aparecen docentes cuya carga nació en esta coordinación, o que ya tienen actividades (`DETALLECARGADOCENTE`) de esta coordinación. Un docente de otra coordinación de la misma vinculación no se lista hasta vincularlo y asignarle horas aquí.

La pestaña de planta es la que tiene `TIVI_ESPLANTA = 1`. Ahí no hay formulario de contrato: el alta solo envía persona, tipo de vinculación, categoría y coordinación. La búsqueda usa docentes de carrera: existen en `COMITES.ESCALAFON` y en `TALENTOV3.TRABAJADORLABOR` con fecha final nula.

En el resto de vinculaciones la búsqueda excluye la carrera. Exige escalafón y el año del periodo. Con `RVD.PUNTOSVIGENCIA` calcula el valor del punto y la asignación (puntos del escalafón por valor del punto). Si ese año no tiene vigencia, responde 404. Hace falta nombre o documento; si ambos van vacíos, la búsqueda devuelve lista vacía.

## Contrato según la forma de pago

La forma de pago sale de `TIVI_FORMAPAGO` del tipo de vinculación.

**Salario.** El valor se calcula con fecha inicio, fecha fin y asignación salarial. Si la asignación no viene, se arma con puntos por valor del punto. Las fechas van en `yyyy-MM-dd` y la fin tiene que ser posterior a la inicio. El formulario muestra semanas, vacaciones, puntos, valor del punto, asignación, categoría y los tres valores del contrato. Esos valores los calcula el backend (`GET /contract-value`); la pantalla no los edita a mano.

**Cátedra.** No usa la asignación ni los puntos del docente. Pide horas, semanas y valor hora de la categoría (valor del punto por puntos de la categoría). En el alta solo viajan fechas, semanas, horas y valor hora, además de la persona y la categoría. El valor del contrato de cátedra se cierra cuando ya están cargadas las actividades: las horas del contrato no son el máximo semanal del tipo.

**Planta.** No se calcula contrato en el alta.

`CADO_ONCEMESES` se marca en el alta cuando las semanas enviadas son 48 o más (11 meses, `11 * 52 / 12` redondeado). Menos de 48 semanas, o semanas vacías, dejan el indicador nulo. Esa marca es la que después permite heredar al docente en el segundo periodo.

## Docente compartido

Si el docente ya está en la misma vinculación y en otra coordinación, no se crea otra `CARGADOCENTE`. **Vincular docente compartido** abre el modal de actividades sobre la carga que ya existe y deja asignar horas de esta coordinación mientras quede cupo bajo el máximo del tipo.

Esas horas quedan en `DETALLECARGADOCENTE` con el `COOR_ID` de quien las asigna. La carga sigue perteneciendo a la coordinación de origen.

**Desvincular** borra solo los detalles de esta coordinación. La carga y las actividades de las demás coordinaciones permanecen. **Eliminar** solo está disponible cuando la carga es de esta coordinación: borra la carga y todos sus detalles. Si otra coordinación ya le asignó actividades, el backend responde 409 y no borra nada.

Una coordinación no puede borrar ni editar actividades cuyo `COOR_ID` sea de otra coordinación en la que la persona no esté activa. Si la persona no tiene ninguna `PERSONACOORDINACION` activa, esa comprobación no corre.

## Herencia de once meses

Solo corre al abrir una coordinación cuyo periodo universitario termina en `-2`. En el primer periodo no hay llamada. Tiene que terminar antes de listar o agregar docentes. Un 200 también significa que no había nada que copiar.

La copia usa `CONV_IDRELACION` de la convocatoria destino. Las condiciones están en el manual de convocatoria de carga. En resumen: la relación tiene que existir antes de abrir la coordinación y antes de agregar docentes a mano; si la coordinación ya tiene cualquier docente en el destino, no vuelve a copiar; cada docente origen debe tener el mismo `TIVI_ID` en el destino y categoría de catedrático. La copia no trae actividades.

## Actividades

**Gestionar actividades** solo permite escribir mientras el estado de la carga sigue en orden 1. En cualquier otro estado el modal abre en **Ver actividades**.

El árbol sale de `RVDIES.TIPOACTIVIDADES` (padres con `TIAC_IDPADRE` nulo y sus hijos). `RVDIES.RESTRICCIONACTIVIDADES` del tipo de vinculación oculta esos nodos. Un padre que se queda sin hijos también se oculta. Una raíz que nació sin hijos se conserva como título.

Cada detalle guardado exige tipo de actividad, horas y coordinación. Programa y grupo se validan si vienen. La descripción admite hasta 250 caracteres. `extras` es obligatorio y admite hasta 30. `data` guarda el JSON del detalle; en una materia compartida incluye `idsClaseSemanal`.

Al guardar, el backend rechaza la carga si ya no está en Registrado. También rechaza el guardado si la suma de horas nuevas y ya registradas supera el máximo del tipo de vinculación. El cruce de horario se valida contra las clases semanales del grupo y las materias ya registradas en la misma carga. La pantalla consulta ese cruce antes, con `GET /check-schedule-conflict`.

Si el detalle trae grupo y esta carga es la primera de ese grupo en la convocatoria (o ya era la titular), el backend escribe `tipoDocente = TITULAR` dentro de `DECD_DATA`. Un `tipoDocente` enviado por la pantalla se ignora.

Los programas que se pueden elegir son los de `RVDIES.PROGRAMACOORDINACION` para la coordinación y `ACADEMICO.UNIDADPROGRAMA` de la unidad regional. Si el programa tiene restricción activa (`REPR_ESTADO = 1`), solo lo ve la persona de esa carga.

Las materias de un pensum excluyen las de `RVDIES.MATERIAPARTICULAR` cuyo tipo no sea `MATERIACOMPARTIDA`. Las compartidas sí se listan y traen `docentesPorGrupo`. Una materia es electiva cuando su código está en `ACADEMICO.BANCODEMATERIAS`; sus componentes salen de `MATERIACOMPONENTEBANCO`. Los grupos son los del periodo de la convocatoria y los de sus periodos de extensión.

Los proyectos que se pueden asignar son los de la persona de la carga.

El botón de agregar actividad se oculta cuando las horas ya asignadas alcanzan el máximo del tipo. Igualar el máximo es válido. Superarlo no. El detalle de cómo se acumulan los máximos del árbol está en `docs/restricciones-de-horas.md`.

## Cambio de estado

Los estados siguientes salen de `RVDIES.ESTADOSIGUIENTE` para el perfil **Director** y la persona autenticada. Si no tiene ese perfil activo, la lista llega vacía. Solo la coordinación dueña de la carga puede pedir el cambio, y solo mientras el estado actual es el de orden 1. Si la persona tiene coordinaciones y esta no es la de la carga, responde 403.

La pantalla ofrece el cambio cuando las horas de la carga están dentro del rango del tipo (entre el mínimo y el máximo, o iguales al máximo si no hay rango). Hay una excepción en pantalla: cátedra de once meses en el segundo periodo puede ofrecer el cambio sin horas de actividad ni valor de contrato.

El backend, en todo cambio de estado, exige el mínimo de horas del tipo de vinculación. Si las horas asignadas están por debajo, responde 400 con el mínimo, lo asignado y lo que falta. Un tipo sin mínimo numérico no aplica esta regla. Los mínimos de cada actividad del árbol los revisa la pantalla antes de enviar el cambio.

El estado enviado tiene que ser el actual de la carga. El destino tiene que ser una transición permitida. El historial nuevo guarda el estado anterior, el nuevo, la persona y la fecha. `ESTA_ID` de la carga queda en el destino. A partir de ahí la carga deja de ser editable: no se agregan, modifican ni eliminan actividades ni se borra el docente.

## Totales

El resumen de la coordinación pide `GET /total-coordination` con la coordinación y la convocatoria. Cuenta las cargas cuyo tipo de vinculación pertenece a esa convocatoria y deja fuera las marcadas como novedad. Devuelve cantidad de docentes, prestaciones, contratos, total y las horas en árbol según el padre de `TIPOACTIVIDADES`. Las horas de un nodo suman su subárbol. `totalHoras` es la suma de las raíces. Si no hay cargas, los totales van en cero.

## Novedades

La fila ofrece **Diligenciar novedades** y solo lo habilita si el estado de carga de la fila es exactamente `AVAL DESARROLLO`. El listado de esta pantalla (`GET /configuration/load/list`) no trae ese estado: arma la coordinación con unidad, convocatoria y periodo. Con la respuesta actual el botón permanece deshabilitado. La página guarda la intención de abrir novedades y la plantilla no muestra una vista distinta del listado.

## API que usa la pantalla

| Método y ruta | Uso |
|---|---|
| `GET /configuration/load/list-university-period` | Periodos del filtro. |
| `GET /configuration/load/list-active-calls` | Convocatorias activas del periodo. |
| `GET /configuration/load/list` | Coordinaciones de la persona. Exige convocatoria y periodo. |
| `GET /configuration/load/list-linkage-types-with-professors` | Pestañas y docentes de la convocatoria. |
| `POST /configuration/load/inherit-once-meses-professors` | Herencia en periodo 2, antes de listar. |
| `GET /configuration/load/search-professor` | Búsqueda de cátedra u ocasional. Exige año. |
| `GET /configuration/load/search-career-professor` | Búsqueda de planta. Exige año. |
| `GET /configuration/load/contract-hours` | Mínimo y máximo del tipo. |
| `GET /configuration/load/contract-value` | Valor del contrato según la forma de pago. |
| `POST /configuration/load/add-professor` | Alta de la carga. 409 si ya existe en la convocatoria. |
| `GET /configuration/load/list-activity-types` | Árbol de actividades del tipo de vinculación. |
| `GET /configuration/load/list-activity-restrictions` | Actividades ocultas para ese tipo. |
| `GET /configuration/load/list-detail-professor-load` | Horas ya guardadas. |
| `POST /configuration/load/save-detail-professor-load` | Alta de detalles. |
| `DELETE /configuration/load/delete-detail-professor-load` | Borra un detalle. |
| `POST /configuration/load/delete-detail-professor-load-bulk` | Borra varios. Si falta uno, no borra ninguno. |
| `DELETE /configuration/load/delete-professor-load` | Borra la carga y sus detalles. |
| `DELETE /configuration/load/unlink-shared-professor` | Borra solo las actividades de esta coordinación. |
| `GET /configuration/load/list-program` | Programas visibles para la carga. |
| `GET /configuration/load/list-pensum` | Pensum del programa. |
| `GET /configuration/load/list-subject` | Materias del pensum. |
| `GET /configuration/load/list-subject-components` | Componentes de una electiva. |
| `GET /configuration/load/list-subject-group` | Grupos del periodo y de las extensiones. |
| `GET /configuration/load/list-group-schedule` | Horario del grupo. |
| `GET /configuration/load/check-schedule-conflict` | Cruce con la carga actual. |
| `GET /configuration/load/list-professor-projects` | Proyectos de la persona. |
| `GET /configuration/load/total-coordination` | Totales de la coordinación. |
| `GET /configuration/load/next-states` | Estados siguientes para el perfil Director. |
| `POST /configuration/load/change-professor-load-state` | Cambia el estado si cumple el mínimo de horas. |

## Consideraciones al operar

- Filtre por periodo y convocatoria antes de iniciar la carga. La persona solo ve las coordinaciones en las que está activa.
- La convocatoria tiene que estar activa y tener los tipos de vinculación. Un docente no puede quedar en dos vinculaciones de la misma convocatoria.
- En periodo 2, deje guardada la relación con el periodo 1 y los mismos tipos de vinculación antes de abrir la coordinación. Si ya hay docentes, la herencia de once meses no corre.
- Marque 48 semanas o más en el primer periodo si ese docente de cátedra debe heredarse. La marca no copia las actividades.
- Use **Vincular docente compartido** cuando el 409 indique que ya está en la misma vinculación en otra coordinación. Eliminar esa carga desde aquí no procede: desvincule las horas de esta coordinación.
- Complete el rango de horas del tipo antes de cambiar el estado. El backend exige el mínimo en todo cambio, también en la cátedra de once meses del segundo periodo, aunque la pantalla ofrezca el cambio sin horas.
- El cambio de estado lo hace el perfil Director y solo la coordinación dueña, mientras la carga sigue en Registrado. Después de salir de ese estado no se editan actividades ni se elimina el docente.
- Asigne los grupos con el periodo de extensión ya configurado en la convocatoria. Sin esa extensión, esos grupos no aparecen.
- El primer detalle de un grupo en la convocatoria queda como titular. Los siguientes docentes del mismo grupo no reemplazan esa marca.
