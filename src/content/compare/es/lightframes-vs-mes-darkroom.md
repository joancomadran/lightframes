---
key: lightframes-vs-mes-darkroom
slug: lightframes-vs-mes-darkroom
title: "Lightframes frente a MES Darkroom"
description: "Lightframes o MES Darkroom como alternativa gratis a Lightroom online: una biblioteca que lee sidecars .xmp, o presets, LUTs .cube, collage y sin subir nada."
h1: "Lightframes o MES Darkroom"
lead: "MES Darkroom encaja si quieres una biblioteca de fotos gratis en el navegador: abre una carpeta, valora y pon palabras clave, lee los ajustes de revelado de los sidecars .xmp de Lightroom y exporta por lotes a JPEG, PNG o WebP. Lightframes encaja si el trabajo es un preset .xmp o un .cube que ya tienes, borrar objetos, o un collage y un carrusel, sin catálogo. Darkroom dice que las fotos no se suben, y su página no indica importar .cube, un importador de presets, borrar objetos ni un collage."
order: 11
updated: 2026-12-20
faq:
  - q: "¿MES Darkroom sube las fotos?"
    a: "No. Su página dice que todo ocurre en la pestaña del navegador: las fotos se leen de la carpeta que abres, se procesan con WebGL y se exportan de vuelta al ordenador. Lightframes también deja las fotos en el navegador: sin subir nada."
  - q: "¿MES Darkroom importa un preset .xmp de Lightroom?"
    a: "No consta como un preset que eliges de un archivo. La página dice que, si Lightroom ha escrito un sidecar .xmp junto a cada RAW, Darkroom lee de esos archivos las valoraciones, las etiquetas, las palabras clave y la mayoría de ajustes de revelado. Los perfiles y las máscaras no se copian. Lightframes importa un .xmp de preset que eliges, y no lee un sidecar solo."
  - q: "¿MES Darkroom aplica LUTs .cube o borra objetos?"
    a: "Importar .cube no consta. Sí lista puntos de curación. Borrar objetos no consta. La página apunta a MES Photo Editor, otra herramienta, para capas y quitar el fondo con IA. Lightframes importa .cube y borra objetos en el mismo editor."
  - q: "¿MES Darkroom es open source?"
    a: "La página de Darkroom no indica una licencia. El repositorio de mes.fm dice que el código es público para poder verlo, que no es open source y que no se concede licencia. Lightframes es MIT."
---

Lightroom y Camera Raw son marcas de Adobe. Lightframes es independiente y no está afiliado a Adobe. MES Darkroom es una app de Math Easy Solutions, y la página de Darkroom dice que no la hace Adobe.

## Comparación

| | **Lightframes** | **MES Darkroom** |
| --- | --- | --- |
| **RAW** | Sí. LibRaw en WebAssembly abre ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF y SRW. La vista previa es un revelado a mitad de tamaño. La exportación vuelve a revelar el sensor, hasta 8192 px en el lado largo, y si LibRaw no puede, usa el JPEG incrustado. También se abren JPEG, PNG, WebP y HEIC/HEIF. | Sí. LibRaw en el navegador, a color lineal de 16 bits. La [página de Darkroom](https://mes.fm/darkroom) nombra Sony, Canon, Nikon, Fujifilm, Olympus / OM System, Panasonic, Pentax, Leica, Hasselblad y DNG, más JPEG, PNG, WebP, TIFF y HEIC. No lista las extensiones una a una. La exportación es JPEG, PNG o WebP, a cualquier tamaño. |
| **Importar presets .xmp** | Sí, en la pestaña Presets, también sobre una selección de la tira. Se mapean exposición, contraste, altas luces, sombras, blancos, negros, temperatura y matiz, intensidad, saturación, textura, claridad, eliminar niebla, curvas, HSL, gradación o split toning, enfoque, reducción de ruido, viñeta y grano. No entran perfiles, objetivos, calibración, máscaras ni los `.lrtemplate` antiguos. | Lectura de sidecar, no un importador de presets. Si guardas los metadatos en archivos desde Lightroom Classic, se leen valoraciones, etiquetas, palabras clave y la mayoría de ajustes de revelado del `.xmp` junto a cada RAW. Los perfiles y las máscaras no se copian. Importar un archivo de preset que eliges no consta. `.lrtemplate` no consta. |
| **LUT .cube por lotes** | Sí. Importa un `.cube` como preset, pon la intensidad de 0 a 100 % y aplícalo a la selección de la tira. | No consta. |
| **Borrar objetos** | Sí, en el dispositivo. El modelo MI-GAN se descarga de Hugging Face la primera vez. La foto no se sube con esa descarga. | No consta. Sí lista puntos de curación. Quitar el fondo con IA se describe en MES Photo Editor, que se abre desde Develop, no como herramienta de Darkroom. |
| **Collage / carrusel** | Sí. Un collage de hasta 9 fotos y un carrusel continuo de Instagram de 2 a 10 diapositivas cortadas de una sola tira. | No consta dentro de Darkroom. La FAQ dice que puedes enviar la foto revelada a MES Photo Editor para combinar imágenes. Un carrusel no consta. |
| **Subidas** | Sin subir nada. Las fotos se quedan en el navegador. Los ajustes y los presets se guardan en IndexedDB en ese equipo. Las visitas usan Vercel Web Analytics sin cookies. La primera descarga de borrar objetos muestra tu IP a Hugging Face, como cualquier descarga. | Sin subidas. La página dice que las fotos no salen del ordenador. Los ajustes se quedan en el almacenamiento del navegador, o en un archivo `.mesdr` junto a la foto si lo activas. |
| **Código abierto / licencia** | [MIT](https://github.com/joancomadran/lightframes). Código en GitHub. | No consta en la página de Darkroom. El [repositorio de mes.fm](https://github.com/matheasy/mes.fm) dice que el código es público, no open source, y que no se concede licencia. Todos los derechos reservados. |
| **Precio** | Gratis. Sin cuenta. Creator, una clave opcional de pago único en desarrollo, añade ampliar con IA a 4× e IA en lotes. | Gratis, como dice la página. Un plan de pago no consta. |
| **Sin conexión / PWA** | PWA instalable. La edición sigue sin conexión cuando la app ya se ha cargado. | No consta. La página no menciona el uso sin conexión ni una PWA. |
| **Plataformas** | Chrome, Edge, Brave, Firefox y Safari actuales, Chromebook incluido. La interfaz del editor está en inglés. El sitio está en inglés y en español. | En el navegador. Chrome, Edge, Brave u Opera en un ordenador pueden abrir una carpeta y guardar junto a las fotos. Safari y Firefox pueden abrir una carpeta y editar, y guardan las exportaciones como descargas. |

## Cuándo conviene MES Darkroom

MES Darkroom conviene cuando el trabajo es la carpeta, no un preset. La [página](https://mes.fm/darkroom) describe valoraciones, marcas, etiquetas de color, palabras clave, subcarpetas, y copiar y pegar los ajustes de revelado en cada foto seleccionada. Los ajustes pueden ir en un archivo `.mesdr` pequeño junto a las fotos para llevar la carpeta a otro ordenador. Lightframes no tiene catálogo. La sesión vive en la pestaña del navegador.

También encaja mejor cuando Lightroom ya ha escrito sidecars. Darkroom lee esos ajustes al abrir la carpeta. Lightframes no. Tú importas el archivo de preset. El tamaño de exportación en la página de Darkroom es «cualquier tamaño». Lightframes se queda en 8192 px en el lado largo.

## Cuándo conviene Lightframes

Lightframes conviene cuando tienes un preset `.xmp` o un `.cube` y no hay sidecars, o cuando la sesión tiene que [borrar un objeto](/es/herramientas/borrar-objetos-foto), montar un [collage](/es/herramientas/collage-fotos) o cortar un [carrusel continuo](/es/herramientas/carrusel-instagram). Abre el [editor](/es/editor). Sin subir nada. El código es MIT.

Darkroom no indica esos tres trabajos, y el repositorio del sitio dice que el código no es open source. Para una biblioteca instalada con licencia GPL, mira [Lightframes o darktable](/es/comparar/lightframes-vs-darktable). El repaso más amplio está en [alternativas gratis a Lightroom](/es/blog/alternativas-gratis-a-lightroom).
