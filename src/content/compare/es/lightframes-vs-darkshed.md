---
key: lightframes-vs-darkshed
slug: lightframes-vs-darkshed
title: "Lightframes frente a DarkShed"
description: "Lightframes o DarkShed como alternativa gratis a Lightroom: un editor en la web sin subir nada, o una app MIT que ejecutas tú, con importación .xmp y .cube."
h1: "Lightframes o DarkShed"
lead: "DarkShed encaja si quieres un editor MIT gratis que ejecutas tú, con importación de .xmp, .lrtemplate y .cube, máscaras y un ZIP por lotes, en tu ordenador o en un teléfono de la misma red. Lightframes encaja si quieres abrir un sitio sin descargar nada, borrar un objeto y exportar un collage o un carrusel continuo. DarkShed dice que las fotos no se suben ni a tu propio servidor, y no consta borrar objetos ni un collage."
order: 12
updated: 2026-12-20
faq:
  - q: "¿DarkShed sube las fotos?"
    a: "Su portada dice que no. El revelado RAW y el render ocurren en el dispositivo, y las fotos no se suben, ni siquiera a tu propio servidor. Lightframes es un sitio alojado con la misma regla para la foto: sin subir nada."
  - q: "¿DarkShed importa presets de Lightroom y LUTs .cube?"
    a: "Sí. La portada dice que importa presets .xmp, .lrtemplate y .zip, y LUTs .cube, y que puedes exportar tu propio preset como .xmp. Lightframes importa .xmp y .cube, y no importa .lrtemplate."
  - q: "¿DarkShed es un editor online que se abre sin instalar?"
    a: "No como web pública. La portada dice que lo descargas para Mac, Windows o Linux, lo arrancas y el navegador abre el editor. Un teléfono en la misma red usa la dirección que muestra. Docker es otra forma de ejecutarlo."
  - q: "¿DarkShed borra objetos o hace un collage?"
    a: "No consta. Sí lista el parche de curación. Borrar objetos, un collage y un carrusel no constan. Lightframes hace las tres cosas en el navegador."
---

Lightroom y Camera Raw son marcas de Adobe. Lightframes es independiente y no está afiliado ni a Adobe ni a DarkShed.

## Comparación

| | **Lightframes** | **DarkShed** |
| --- | --- | --- |
| **RAW** | Sí. LibRaw en WebAssembly abre ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF y SRW. La vista previa es un revelado a mitad de tamaño. La exportación vuelve a revelar el sensor, hasta 8192 px en el lado largo, y si LibRaw no puede, usa el JPEG incrustado. También se abren JPEG, PNG, WebP y HEIC/HEIF. | Sí. LibRaw en WebAssembly. La [portada](https://hertn.github.io/darkshed/) nombra RAF de Fujifilm, DNG, CR2/CR3, NEF, ARW y más, más JPEG, PNG y HEIC, con un perfil que imita el JPEG de la cámara. Un tope en píxeles no consta. La exportación incluye TIFF de 16 bits. |
| **Importar presets .xmp** | Sí, en la pestaña Presets, también sobre una selección de la tira. Se mapean exposición, contraste, altas luces, sombras, blancos, negros, temperatura y matiz, intensidad, saturación, textura, claridad, eliminar niebla, curvas, HSL, gradación o split toning, enfoque, reducción de ruido, viñeta y grano. No entran perfiles, objetivos, calibración, máscaras ni los `.lrtemplate` antiguos. | Sí. Importa presets `.xmp`, `.lrtemplate` y `.zip`. Qué ajustes de revelado se trasladan no consta en la portada. Puedes exportar tu propio preset como `.xmp`. |
| **LUT .cube por lotes** | Sí. Importa un `.cube` como preset, pon la intensidad de 0 a 100 % y aplícalo a la selección de la tira. | Importar LUTs `.cube` consta. Exportar un lote en ZIP consta. Aplicar un `.cube` a una selección no consta en la portada. |
| **Borrar objetos** | Sí, en el dispositivo. El modelo MI-GAN se descarga de Hugging Face la primera vez. La foto no se sube con esa descarga. | No consta. Sí lista el parche de curación. |
| **Collage / carrusel** | Sí. Un collage de hasta 9 fotos y un carrusel continuo de Instagram de 2 a 10 diapositivas cortadas de una sola tira. | No consta. |
| **Subidas** | Sin subir nada. Las fotos se quedan en el navegador. Los ajustes y los presets se guardan en IndexedDB en ese equipo. Las visitas usan Vercel Web Analytics sin cookies. La primera descarga de borrar objetos muestra tu IP a Hugging Face, como cualquier descarga. | Sin subidas. La portada dice que las fotos no se suben, ni siquiera a tu propio servidor. |
| **Código abierto / licencia** | [MIT](https://github.com/joancomadran/lightframes). Código en GitHub. | MIT, dicho en la portada. La página marca la app como beta. |
| **Precio** | Gratis. Sin cuenta. Creator, una clave opcional de pago único en desarrollo, añade ampliar con IA a 4× e IA en lotes. | Gratis. Sin cuenta y sin anuncios. El enlace de Ko-fi es opcional. Un plan de pago no consta. |
| **Sin conexión / PWA** | PWA instalable. La edición sigue sin conexión cuando la app ya se ha cargado. | Lo arrancas en tu ordenador, o con Docker, así que el editor no es un sitio alojado. La portada no usa las palabras sin conexión ni PWA. En iPhone o iPad dice que añadas la dirección local a la pantalla de inicio. |
| **Plataformas** | Chrome, Edge, Brave, Firefox y Safari actuales, Chromebook incluido. La interfaz del editor está en inglés. El sitio está en inglés y en español. | Descarga para Mac (Apple silicon o Intel), Windows o Linux. Docker está documentado. Una disposición táctil para iPhone y iPad, desde la dirección que muestra la app de escritorio. |

## Cuándo conviene DarkShed

DarkShed conviene cuando el pack es `.lrtemplate` o un `.zip`, y cuando quieres el editor en tu propia máquina con el texto MIT en la [portada](https://hertn.github.io/darkshed/). Lightframes no importa archivos `.lrtemplate`. DarkShed también lista máscaras (lineal, radial, pincel y rango), un vectorscopio, valoraciones y marcas, y exportación a JPEG, PNG, WebP o TIFF de 16 bits, una foto o un ZIP. Un tope de píxeles no consta. Lightframes se queda en 8192 px.

Es la opción práctica cuando los presets tienen que sincronizarse entre un ordenador y un teléfono sin cuenta de un proveedor: ejecutas la app y un teléfono de la misma red abre la dirección que imprime. Eso es un paso de instalación. No es un enlace que abres en un Chromebook prestado.

## Cuándo conviene Lightframes

Lightframes conviene cuando no quieres descargar ni arrancar un servidor. Abre el [editor](/es/editor), importa el `.xmp` o el `.cube` y aplícalo a la selección. En la misma sesión [borras objetos](/es/herramientas/borrar-objetos-foto), montas un [collage](/es/herramientas/collage-fotos) y cortas un [carrusel continuo](/es/herramientas/carrusel-instagram). DarkShed no indica esas tres cosas. Sin subir nada.

Para una biblioteca instalada con licencia GPL y sin un servidor propio, mira [Lightframes o darktable](/es/comparar/lightframes-vs-darktable). El repaso más amplio está en [alternativas gratis a Lightroom](/es/blog/alternativas-gratis-a-lightroom).
