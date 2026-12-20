---
key: lightframes-vs-rawjock
slug: lightframes-vs-rawjock
title: "Lightframes frente a RawJock"
description: "Lightframes o RawJock (FotoJock) en el navegador: RAW, presets .xmp y .lrtemplate, LUTs .cube, collage y subidas. Lo que publica cada sitio."
h1: "Lightframes o RawJock"
lead: "RawJock (FotoJock) encaja si quieres un editor RAW gratis en el navegador que importa presets .xmp y .lrtemplate, arma un collage de 1 a 16 fotos y dice que exporta a resolución completa. Lightframes encaja si quieres el código MIT, un LUT .cube en toda la selección, borrar objetos y un carrusel continuo de Instagram, con un tope de 8192 px y sin importar .lrtemplate. Los dos dicen que las fotos no se suben."
order: 8
updated: 2026-12-20
faq:
  - q: "¿RawJock sube las fotos?"
    a: "Sus páginas dicen que no. La [página del editor RAW](https://fotojockovic.com/rawjock/raw-photo-editor) dice que los archivos que abres no se suben, y que RawJock solo descarga sus propios archivos y, si los activas, modelos de IA opcionales. Lightframes también deja las fotos en el navegador: sin subir nada."
  - q: "¿RawJock aplica presets .xmp de Lightroom?"
    a: "Sí. La [página de importación](https://fotojockovic.com/rawjock/import-lightroom-presets) dice que lee .xmp y .lrtemplate, traslada una lista larga de ajustes y no aplica perfiles creativos ni tablas de color incrustadas. Lightframes importa solo .xmp, y se salta perfiles, objetivos, máscaras y archivos .lrtemplate."
  - q: "¿Cuál aplica un LUT .cube a un lote?"
    a: "Lightframes importa un .cube como preset y lo aplica a la selección de la tira. RawJock importa .cube, .3dl y CLUT Hald en el panel Looks. Su página del editor RAW dice que los presets de Lightroom importados pueden ir a muchas fotos. Aplicar un .cube a una selección en un paso no consta."
  - q: "¿RawJock es open source?"
    a: "En parte, y solo lo que nombra. La FAQ del editor RAW dice que el decodificador RAW (rawler, LGPL-2.1) y el de HEIC (libheif, LGPL-3.0) son open source, y que el resto es código propio. Una licencia open source del editor no consta. Lightframes es MIT."
---

Lightroom y Camera Raw son marcas de Adobe. Lightframes es independiente y no está afiliado ni a Adobe ni a FotoJock. RawJock es un producto de FotoJock.

## Comparación

| | **Lightframes** | **RawJock** |
| --- | --- | --- |
| **RAW** | Sí. LibRaw en WebAssembly abre ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF y SRW. La vista previa es un revelado a mitad de tamaño. La exportación vuelve a revelar el sensor, hasta 8192 px en el lado largo, y si LibRaw no puede, usa el JPEG incrustado. También se abren JPEG, PNG, WebP y HEIC/HEIF. | Sí. La [página del editor RAW](https://fotojockovic.com/rawjock/raw-photo-editor) habla de unos 850 modelos con el decodificador rawler, más DNG estándar, y dice que el RAW de alta eficiencia de Nikon y los Foveon de Sigma no se decodifican. Dice que la exportación es a resolución completa. |
| **Importar presets .xmp** | Sí, en la pestaña Presets, también sobre una selección de la tira. Se mapean exposición, contraste, altas luces, sombras, blancos, negros, temperatura y matiz, intensidad, saturación, textura, claridad, eliminar niebla, curvas, HSL, gradación o split toning, enfoque, reducción de ruido, viñeta y grano. No entran perfiles, objetivos, calibración, máscaras ni los `.lrtemplate` antiguos. | Sí. `.xmp` y `.lrtemplate`, varios archivos a la vez, con un deslizador de cantidad de 0 a 200 % ([importar](https://fotojockovic.com/rawjock/import-lightroom-presets)). No se aplican perfiles ni tablas de color incrustadas. Sí se mapean máscaras lineales y radiales. No entran máscaras de pincel ni de IA guardadas en el preset. |
| **LUT .cube por lotes** | Sí. Importa un `.cube` como preset, pon la intensidad de 0 a 100 % y aplícalo a la selección de la tira. | Importa `.cube`, `.3dl` y CLUT Hald en el panel Looks, con cantidad. La página del editor RAW dice que los presets de Lightroom importados se aplican a una foto o a muchas. Aplicar un `.cube` a una selección en un paso no consta. |
| **Borrar objetos** | Sí, en el dispositivo. El modelo MI-GAN se descarga de Hugging Face la primera vez. La foto no se sube con esa descarga. | Curar y clonar manchas pequeñas, y un buscador de polvo, están documentados ([máscaras](https://fotojockovic.com/rawjock/docs/masks-and-retouch)). Rellenar el hueco al borrar un objeto no consta. |
| **Collage / carrusel** | Sí. Un collage de hasta 9 fotos y un carrusel continuo de Instagram de 2 a 10 diapositivas cortadas de una sola tira. | Collage de 1 a 16 fotos, en JPEG, PNG, TIFF, WebP, AVIF o JPEG XL ([biblioteca](https://fotojockovic.com/rawjock/docs/library)). Un carrusel que sigue una sola imagen entre diapositivas no consta. |
| **Subidas** | Sin subir nada. Las fotos se quedan en el navegador. Los ajustes y los presets se guardan en IndexedDB en ese equipo. Las visitas usan Vercel Web Analytics sin cookies. La primera descarga de borrar objetos muestra tu IP a Hugging Face, como cualquier descarga. | Sin subidas, como lo dice la [página del editor RAW](https://fotojockovic.com/rawjock/raw-photo-editor): el revelado, la edición y la exportación ocurren en el navegador. Los modelos de IA opcionales se descargan solo si los activas. |
| **Código abierto / licencia** | [MIT](https://github.com/joancomadran/lightframes). Código en GitHub. | La FAQ del editor RAW dice que rawler (LGPL-2.1) y libheif (LGPL-3.0) son open source y se incluyen sin cambios, y que el resto es código propio ([créditos](https://fotojockovic.com/rawjock/credits)). Una licencia open source del editor no consta. |
| **Precio** | Gratis. Sin cuenta. Creator, una clave opcional de pago único en desarrollo, añade ampliar con IA a 4× e IA en lotes. | Gratis. La FAQ del editor RAW dice que no hay versión de pago, ni suscripción, ni cuenta, ni marca de agua. |
| **Sin conexión / PWA** | PWA instalable. La edición sigue sin conexión cuando la app ya se ha cargado. | Sí, después de la primera visita. Chrome o Edge pueden instalarlo como app. Esa página no usa la palabra PWA. |
| **Plataformas** | Chrome, Edge, Brave, Firefox y Safari actuales, Chromebook incluido. La interfaz del editor está en inglés. El sitio está en inglés y en español. | El navegador en Windows, macOS, Linux, ChromeOS, tabletas y teléfonos. Dibuja con WebGPU o WebGL2 en Chrome, Edge, Safari y Firefox actuales, y si no, en el procesador. |

## Cuándo conviene RawJock

RawJock conviene cuando el archivo tiene que salir al tamaño del sensor. Lightframes corta el lado largo en 8192 px. La [página del editor RAW](https://fotojockovic.com/rawjock/raw-photo-editor) dice que la exportación revela el RAW a resolución completa, una foto o una selección, a JPEG, JPEG XL, TIFF, PNG, WebP o AVIF.

También encaja mejor si el pack sigue en `.lrtemplate`, si quieres las máscaras lineales y radiales del preset, o si el trabajo es una biblioteca: valoraciones, palabras clave, álbumes y sidecars XMP, más fusión HDR, panorámicas y un collage de hasta 16 fotos. La misma página dice que el editor funciona sin conexión después de la primera visita.

El 6 de diciembre de 2026, [fotojockovic.com/rawjock](https://fotojockovic.com/rawjock) decía que el editor no estaba disponible por mantenimiento. Las páginas de funciones seguían publicadas. Mira esa página antes de depender de él para una sesión.

## Cuándo conviene Lightframes

Lightframes conviene cuando el look es un `.cube` que quieres en cada foto de la tira, o cuando el trabajo es [borrar objetos](/es/herramientas/borrar-objetos-foto), un [collage](/es/herramientas/collage-fotos) o un [carrusel continuo](/es/herramientas/carrusel-instagram). Abre el [editor](/es/editor), importa el `.xmp` o el `.cube` (se saltan perfiles, objetivos, máscaras y `.lrtemplate`) y exporta. Sin subir nada.

A cambio no hay biblioteca, ni la exportación a resolución completa que RawJock documenta, ni importación `.lrtemplate`, ni las herramientas de HDR y panorámica. Para un catálogo RAW de escritorio, mira [Lightframes o darktable](/es/comparar/lightframes-vs-darktable). El repaso más amplio está en [alternativas gratis a Lightroom](/es/blog/alternativas-gratis-a-lightroom).
