---
key: lightframes-vs-spectrum
slug: lightframes-vs-spectrum
title: "Lightframes frente a Spectrum"
description: "Lightframes o Spectrum para RAW en el navegador: presets .xmp y .lrtemplate, LUTs .cube y una app de iPhone gratis. Borrar objetos y collage, según su web."
h1: "Lightframes o Spectrum"
lead: "Spectrum encaja si quieres un editor RAW gratis en el navegador que importa presets .xmp y .lrtemplate y LUTs .cube, exporta la foto completa por teselas y además tiene una app gratis para iPhone y iPad. Lightframes encaja si quieres el código MIT, borrar objetos y un collage con un carrusel continuo, con un tope de 8192 px y sin importar .lrtemplate. Spectrum dice que las fotos no se suben, y no consta el borrado de objetos, un collage ni una licencia open source del editor."
order: 9
updated: 2026-12-20
faq:
  - q: "¿Spectrum sube los RAW?"
    a: "No, según su [página del editor RAW](https://spectrum-editor.app/raw-editor). Los revela el navegador, y Spectrum dice que no tiene un servidor que reciba fotos. Lightframes va por la misma regla: sin subir nada."
  - q: "¿Spectrum abre presets .xmp y .lrtemplate de Lightroom?"
    a: "Sí. La [página de presets](https://spectrum-editor.app/lightroom-presets) lista .xmp, .lrtemplate y paquetes de hasta 256 MB en .zip o .rar. El enfoque, los perfiles de objetivo, los perfiles de cámara y las máscaras del preset no se trasladan. Lightframes lee solo .xmp, no .lrtemplate."
  - q: "¿Spectrum aplica un LUT .cube a muchas fotos?"
    a: "Importa uno o varios .cube como looks. La portada dice que puedes editar y exportar una foto o muchas a la vez, y la página de presets dice que puedes copiar una edición a otras fotos. Un control que aplique un .cube a una selección no consta en la página de LUT. Lightframes aplica un .cube importado a la selección de la tira."
  - q: "¿La app de Spectrum para iPhone es gratis?"
    a: "La página del editor RAW dice que en iPhone y iPad Spectrum es una app gratis en la App Store, con el mismo editor. También dice que el editor del navegador no tiene versión de pago, ni cuenta, ni publicidad."
---

Lightroom y Camera Raw son marcas de Adobe. Lightframes es independiente y no está afiliado ni a Adobe ni a Spectrum. Spectrum es un producto de Alien-dev.

## Comparación

| | **Lightframes** | **Spectrum** |
| --- | --- | --- |
| **RAW** | Sí. LibRaw en WebAssembly abre ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF y SRW. La vista previa es un revelado a mitad de tamaño. La exportación vuelve a revelar el sensor, hasta 8192 px en el lado largo, y si LibRaw no puede, usa el JPEG incrustado. También se abren JPEG, PNG, WebP y HEIC/HEIF. | Sí. LibRaw en WebAssembly. La [página del editor RAW](https://spectrum-editor.app/raw-editor) nombra CR3, CR2, NEF, ARW, RAF, DNG, ORF, RW2, PEF, X3F y los demás formatos que admite LibRaw. La edición usa una copia a mitad de tamaño. La exportación revela la foto completa por teselas. Un tope en píxeles no consta. |
| **Importar presets .xmp** | Sí, en la pestaña Presets, también sobre una selección de la tira. Se mapean exposición, contraste, altas luces, sombras, blancos, negros, temperatura y matiz, intensidad, saturación, textura, claridad, eliminar niebla, curvas, HSL, gradación o split toning, enfoque, reducción de ruido, viñeta y grano. No entran perfiles, objetivos, calibración, máscaras ni los `.lrtemplate` antiguos. | Sí. `.xmp`, `.lrtemplate` y paquetes `.zip` o `.rar` ([presets](https://spectrum-editor.app/lightroom-presets)). Entran exposición, balance de blancos, presencia, HSL, curvas, gradación, grano y viñeta. No entran enfoque, correcciones de objetivo, perfiles de cámara ni máscaras. |
| **LUT .cube por lotes** | Sí. Importa un `.cube` como preset, pon la intensidad de 0 a 100 % y aplícalo a la selección de la tira. | Importa uno o varios LUT `.cube` 3D (de 2 a 65 puntos por lado) como looks, con un deslizador de fuerza ([LUTs](https://spectrum-editor.app/luts)). Copiar una edición a otras fotos está documentado. Aplicar un `.cube` a una selección no consta en esa página. |
| **Borrar objetos** | Sí, en el dispositivo. El modelo MI-GAN se descarga de Hugging Face la primera vez. La foto no se sube con esa descarga. | No consta. La página del editor RAW describe máscaras de degradado, círculo y luminosidad. No describe borrar objetos. |
| **Collage / carrusel** | Sí. Un collage de hasta 9 fotos y un carrusel continuo de Instagram de 2 a 10 diapositivas cortadas de una sola tira. | No consta. |
| **Subidas** | Sin subir nada. Las fotos se quedan en el navegador. Los ajustes y los presets se guardan en IndexedDB en ese equipo. Las visitas usan Vercel Web Analytics sin cookies. La primera descarga de borrar objetos muestra tu IP a Hugging Face, como cualquier descarga. | Sin subidas. La [portada](https://spectrum-editor.app/) dice que el navegador abre, edita y exporta las fotos y que no se suben. La página About dice que un recuento de visitas solo se envía si aceptas, y que un informe de error anónimo se puede desactivar. |
| **Código abierto / licencia** | [MIT](https://github.com/joancomadran/lightframes). Código en GitHub. | No consta para el editor. La [página About](https://spectrum-editor.app/about) dice que se apoya en bibliotecas open source, entre ellas LibRaw y Skia, y las lista en Ajustes. Una licencia de Spectrum no consta. |
| **Precio** | Gratis. Sin cuenta. Creator, una clave opcional de pago único en desarrollo, añade ampliar con IA a 4× e IA en lotes. | Gratis. La página del editor RAW dice que no hay versión de pago, ni cuenta, ni publicidad, y que la app de iPhone y iPad es gratis. |
| **Sin conexión / PWA** | PWA instalable. La edición sigue sin conexión cuando la app ya se ha cargado. | Sí, después de la primera visita. Chrome, Edge y Android pueden instalarlo como una app. iPhone y iPad usan la app de la App Store. No usa la palabra PWA. |
| **Plataformas** | Chrome, Edge, Brave, Firefox y Safari actuales, Chromebook incluido. La interfaz del editor está en inglés. El sitio está en inglés y en español. | Chrome, Edge, Firefox o Safari, en un ordenador o un teléfono Android. Una app aparte y gratis para iPhone y iPad. También abre HEIC, TIFF y JPEG. |

## Cuándo conviene Spectrum

Spectrum conviene cuando el pack sigue en `.lrtemplate`, o cuando llega en un `.zip` o `.rar` de hasta 256 MB. Lightframes lee un `.xmp` o un `.cube` que eliges. No abre `.lrtemplate` ni un archivo comprimido.

También encaja mejor cuando la exportación tiene que ser la foto completa. La [página del editor RAW](https://spectrum-editor.app/raw-editor) dice que la exportación revela el archivo por teselas, y publica tiempos de cámaras de hasta 102 megapíxeles. Lightframes corta el lado largo en 8192 px. La misma página dice que la app de iPhone y iPad es gratis y usa el mismo editor. Lightframes no tiene app en la App Store.

## Cuándo conviene Lightframes

Lightframes conviene cuando quieres el código en GitHub con licencia MIT, o cuando la sesión tiene que [borrar un objeto](/es/herramientas/borrar-objetos-foto), montar un [collage](/es/herramientas/collage-fotos) o cortar un [carrusel continuo](/es/herramientas/carrusel-instagram). Esas tres cosas no constan en las páginas de Spectrum revisadas el 6 de diciembre de 2026. Abre el [editor](/es/editor) e importa el `.xmp` o el `.cube`. Sin subir nada.

Para una biblioteca RAW de escritorio, mira [Lightframes o darktable](/es/comparar/lightframes-vs-darktable). El repaso más amplio está en [alternativas gratis a Lightroom](/es/blog/alternativas-gratis-a-lightroom).
