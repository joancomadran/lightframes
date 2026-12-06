---
key: lut
slug: aplicar-lut-foto
title: "Aplicar LUT online a tus fotos gratis (.cube)"
description: "Aplica LUT .cube a tus fotos online y gratis. Importa un LUT 3D como preset, regula su intensidad del 0 al 100 % y exporta en JPEG, PNG o WebP sin subir nada."
h1: "Cómo aplicar un LUT .cube a una foto online"
lead: "Para aplicar un LUT a una foto, ábrela en Lightframes, pulsa Import en la pestaña Presets y elige tu archivo .cube. El LUT se convierte en un preset que puedes aplicar a una o varias fotos, con la intensidad que quieras, todo dentro del navegador."
label: "Aplicar LUT"
summary: "Importa LUT 3D .cube como presets, aplícalos a fotos o RAW con la intensidad que quieras y exporta el resultado."
order: 4
keywords:
  - "aplicar lut a foto"
  - "aplicar lut online"
  - "lut cube para fotos"
  - "abrir archivo cube online"
  - "usar luts en fotos gratis"
  - "lut 3d foto"
  - "aplicar lut online gratis"
  - "editor de fotos con luts"
steps:
  - name: "Abre tu foto"
    text: "Abre un JPEG, PNG o RAW de cámara en el editor con Open o Folder."
  - name: "Importa el archivo .cube"
    text: "Ve a la pestaña Presets, pulsa Import y elige un LUT 3D .cube. Aparecerá en My presets con el nombre de su TITLE o del archivo."
  - name: "Aplícalo y regula la intensidad"
    text: "Pulsa el preset del LUT y mueve Intensity, bajo Applied, entre 0 y 100 % para mezclarlo con la foto."
  - name: "Corrige la entrada"
    text: "Ajusta Exposure, el balance de blancos y el resto de controles. Se aplican antes del LUT, así que corriges lo que le llega."
  - name: "Exporta"
    text: "Pulsa Export y elige JPEG, PNG o WebP. Para usar el mismo LUT en otras fotos, selecciónalas y aplica el preset o pega el grupo Look (LUT)."
answer: "Sí. Puedes aplicar un LUT .cube por lotes online y gratis, sin subir la foto. Lightframes lee el LUT en el navegador, lo aplica a una foto o a toda la selección y descarga un archivo o un ZIP. El editor es gratis y de código abierto (MIT)."
facts:
  - label: "En el navegador"
    value: "Sí. El archivo .cube se lee y se aplica en esta pestaña."
  - label: "Subida"
    value: "Sin subir nada. La foto y el LUT se quedan en tu dispositivo."
  - label: "Lotes y ZIP"
    value: "Sí. Aplica el preset del LUT a la selección de la tira y exporta. Varios archivos se descargan en un ZIP. No hay un número máximo fijo."
  - label: "Formatos"
    value: "Fotos: JPEG, PNG, WebP, HEIC, HEIF y RAW de cámara (ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF, SRW). LUT: solo .cube 3D, con LUT_3D_SIZE de 2 a 128. Exportación: JPEG, PNG o WebP."
  - label: "Límites"
    value: "Un LUT por foto. El lado largo de la exportación llega hasta 8192 px. La calidad de JPEG y WebP va de 50 a 100, 92 por defecto. El primer HEIC en Chrome o Firefox descarga un decodificador de este sitio."
  - label: "Precio"
    value: "Gratis"
  - label: "Código abierto"
    value: "MIT"
faq:
  - q: "¿Puedo aplicar un LUT por lotes online y gratis sin subir la foto?"
    a: "Sí. Puedes aplicar un LUT .cube por lotes online y gratis, sin subir la foto. Lightframes lee el LUT en el navegador, lo aplica a una foto o a toda la selección y descarga un archivo o un ZIP. El editor es gratis y de código abierto (MIT)."
  - q: "¿Qué formatos y límites tiene aplicar un LUT .cube?"
    a: "Las fotos pueden ser JPEG, PNG, WebP, HEIC, HEIF o RAW de cámara (ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF, SRW). Solo se aceptan archivos .cube 3D, con LUT_3D_SIZE de 2 a 128. Un LUT por foto. La exportación es JPEG, PNG o WebP, hasta 8192 px en el lado largo, y varios archivos se descargan en un ZIP. Sin subir nada."
  - q: "¿Qué formatos de LUT acepta?"
    a: "LUT 3D en formato de texto .cube, con LUT_3D_SIZE de 2 a 128 y líneas DOMAIN_MIN / DOMAIN_MAX opcionales. Los .cube 1D y otros formatos de LUT no son compatibles."
  - q: "¿En qué momento de la edición se aplica el LUT?"
    a: "Al final, después de todos los ajustes, incluidas las máscaras locales. Así la exposición, el balance de blancos y el color hacen de entrada del LUT, como en una gradación de color normal."
  - q: "¿Puedo suavizar el LUT?"
    a: "Sí. El control Intensity de la pestaña Presets mezcla entre sin LUT (0 %) y el LUT completo (100 %)."
  - q: "¿Aplicar un LUT borra mis ajustes?"
    a: "Sustituye los controles de tono y color por los del preset, que en un .cube importado son neutros; el recorte, el giro, los retoques y el fondo se mantienen. Aplica primero el LUT y ajusta después, o pulsa Remove para recuperar tu edición anterior."
  - q: "¿Funciona con fotos RAW?"
    a: "Sí. El RAW se revela primero y el LUT se aplica a la imagen revelada, tanto en la vista previa como en la exportación a resolución completa."
  - q: "¿Se suben mi LUT o mis fotos a algún sitio?"
    a: "No. El archivo .cube se lee y se aplica en tu navegador, y el LUT se guarda en el almacenamiento local como parte del preset."
updated: 2026-12-06
---

## Qué significa aplicar un LUT en Lightframes

Un LUT (tabla de consulta, *look-up table*) es un archivo que asigna a cada color de entrada un color de salida, y aplicarlo da a una foto una gradación de color completa de un solo paso. Lightframes lee LUT 3D en el formato `.cube`, el mismo de muchos packs de emulación de película y estilos cinematográficos, y te deja aplicarlos a fotografías, también a archivos RAW. Es útil si ya tienes LUT comprados, si haces vídeo y quieres fotos con el mismo color, o si buscas una gradación coherente en toda una serie. El editor es gratuito, de código abierto y funciona en el navegador. Si quieres el formato en sí — qué significan `LUT_3D_SIZE` y la tabla RGB, y en qué se diferencia un `.cube` de un preset de Lightroom — lee [qué es un LUT .cube y cómo usarlo en fotos](/es/blog/que-es-un-lut-cube). Para un look de película hecho con la curva de tonos, la gradación de color y el grano, con o sin un `.cube`, mira [efecto analógico en fotos](/es/blog/efecto-analogico-fotos).

La interfaz del editor está en inglés; los nombres de botones de esta guía son los que verás en pantalla.

## Cómo funciona y por qué todo se queda en tu equipo

El archivo `.cube` lo lee y lo aplica el propio editor en tu navegador, y no se sube ni el LUT ni tus fotos. Al importar un LUT:

1. Lightframes lee el archivo de texto, comprueba que es un LUT 3D y que el número de muestras coincide con `LUT_3D_SIZE`, y reescala los valores si el archivo usa un `DOMAIN_MIN` / `DOMAIN_MAX` propio.
2. Lo guarda como preset en el almacenamiento IndexedDB del navegador, con espacio de sobra para LUT grandes: un cubo de 65 puntos tiene más de 270.000 muestras de color.
3. Al aplicarlo, cada píxel se busca en el cubo con interpolación trilineal. Esto ocurre **después** del resto de ajustes y máscaras, y el control Intensity mezcla el resultado con la imagen sin gradar.

La edición es no destructiva: el LUT queda guardado como ajuste de la foto y el archivo original no cambia.

## Archivos LUT compatibles

| Característica | Compatible |
| --- | --- |
| Tipo de archivo | `.cube` (texto plano) |
| Dimensiones | Solo 3D (`LUT_3D_SIZE`) |
| Tamaño del cubo | De 2 a 128 puntos por eje |
| Dominio | `DOMAIN_MIN` / `DOMAIN_MAX`, normalizado automáticamente |
| Nombre | Se lee de `TITLE "…"`; si no, el del archivo |
| Comentarios | Se ignoran las líneas que empiezan por `#` o `//` |
| No compatible | LUT 1D (`LUT_1D_SIZE`), `.3dl`, `.look`, `.csp` y otros formatos |

Las fotos pueden ser JPEG, PNG o cualquier RAW compatible, y se exportan en JPEG, PNG o WebP.

## Prueba un LUT .cube gratuito en tu foto

No hace falta tener un pack de LUTs propio para probar una gradación en Lightframes. **Coastal Mist** (en español, *Bruma costera*) es un `.cube` 3D del [pack gratis de presets y LUTs](/es/presets-luts-gratis), publicado bajo CC0; puedes bajar solo el LUT y usarlo en cualquier foto.

1. **Descarga el LUT.** Guarda [coastal-mist.cube](/downloads/free-presets-pack/coastal-mist/coastal-mist.cube) (33×33×33, [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)).
2. **Abre una foto** en el [editor](/es/editor) con **Open** o **Folder**: JPEG, PNG o un [archivo RAW](/es/herramientas/editor-fotos-raw).
3. **Impórtalo.** En la pestaña **Presets**, pulsa **Import** y elige `coastal-mist.cube`. Aparecerá en **My presets** como *Coastal Mist* (nombre del `TITLE` del archivo).
4. **Aplícalo y regula la intensidad.** Pulsa el preset y mueve **Intensity** (bajo **Applied**) entre 0 y 100 %. Coastal Mist aclara sombras con un tono frío; en un JPEG sRGB normal, suele bastar con 60–80 % antes de retocar la exposición.
5. **Compara y exporta.** Pulsa **\\** para ver el antes y el después. Cuando te convenza, **Export** y elige JPEG, PNG o WebP.

El mismo pack incluye otros siete looks en `.xmp` y `.cube`; cada `.cube` se importa igual. Para un retrato cálido con Rosa desvanecido y los otros looks del pack, mira [look tipo Kodak Portra con presets gratis](/es/blog/look-kodak-portra-presets-gratis). Para la descarga completa y la licencia, mira [presets y LUTs gratis](/es/presets-luts-gratis). En esta página solo hablamos de aplicar un `.cube` 3D; los `.xmp` usan el mismo botón **Import**, con las limitaciones de compatibilidad que explica la página de [presets para fotos](/es/herramientas/presets-fotos). Si tu biblioteca son sobre todo presets `.xmp` de Lightroom o Camera Raw y no LUTs, mira [cómo usar presets XMP sin Lightroom](/es/presets-xmp-sin-lightroom): pasos de importación y qué ajustes del revelado se conservan.

## Cómo combinar el LUT con tus propios ajustes

Como el LUT va al final del proceso, los controles funcionan como ajustes de entrada:

- **Primero exposición y balance de blancos.** La mayoría de LUT creativos esperan una imagen bien expuesta y neutra.
- **Guarda el estilo combinado.** Cuando los ajustes y el LUT funcionen bien juntos, escribe un nombre en *Save current edits as…* y guárdalo: el nuevo preset incluye tus ajustes y el LUT.
- **Aplícalo a muchas fotos.** Selecciónalas en la tira de miniaturas y pulsa el preset, o copia la edición y pega solo el grupo **Look (LUT)**. Más en [editar fotos por lotes](/es/herramientas/editar-fotos-por-lotes).
- **Gestiónalos como cualquier preset.** Bórralos con ×, descárgalos en JSON o haz copia de todos con Backup. Más en [presets para fotos](/es/herramientas/presets-fotos).

## Consejos para que quede bien

- Usa LUT pensados para imágenes estándar (Rec.709 / sRGB). Los LUT para convertir vídeo grabado en perfil *log* esperan una imagen plana y en una foto normal dan un contraste exagerado.
- Empieza al 100 % para ver qué hace el LUT y luego bájalo; muchos estilos quedan mejor entre el 50 y el 80 %.
- Si el LUT quema las luces, baja Highlights o Whites antes de reducir la intensidad.
- Revisa los tonos de piel con la comparación antes/después (`\`) cuando uses gradaciones fuertes tipo teal and orange.

## Limitaciones

- Solo acepta `.cube` 3D. Si tu LUT viene en otro formato, conviértelo antes.
- Un LUT por foto: aplicar otro preset con LUT sustituye al anterior, no se suman.
- El LUT se aplica sobre los valores de 8 bits ya revelados, no sobre los datos lineales del RAW.
- No exporta archivos `.cube`; los presets con LUT se exportan en el JSON de Lightframes, que incluye los datos del LUT.
- Aplicar un preset de LUT importado pone los controles de tono y color en neutro, así que aplícalo antes de afinar, no después.

Tienes más información sobre el editor en las [preguntas frecuentes](/es/preguntas-frecuentes).
