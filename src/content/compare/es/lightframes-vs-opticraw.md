---
key: lightframes-vs-opticraw
slug: lightframes-vs-opticraw
title: "Lightframes frente a OpticRaw"
description: "Lightframes u OpticRaw para aplicar presets .xmp online: RAW en el navegador, LUTs .cube, pegar por lotes, borrar objetos y collage. Precio y subidas."
h1: "Lightframes u OpticRaw"
lead: "OpticRaw encaja si quieres un revelado gratis en el navegador que importa presets .xmp y LUTs .cube, incluidos los perfiles de look incrustados, y pega un look en toda la sesión, con una app gratis de Mac y Windows que funciona sin conexión. Lightframes encaja si quieres una licencia MIT publicada, borrar objetos y exportar collage y carrusel, con un tope de 8192 px y sin importar .lrtemplate. OpticRaw dice que las fotos no se suben, y no consta un collage, un carrusel, borrar objetos ni una licencia open source."
order: 10
updated: 2026-12-20
faq:
  - q: "¿OpticRaw sube las fotos?"
    a: "Su portada dice que no. El revelado, la edición y la exportación ocurren en la pestaña del navegador, sin cuenta. Lightframes va por la misma regla: sin subir nada."
  - q: "¿OpticRaw importa presets .xmp de Lightroom y LUTs .cube?"
    a: "Sí. La página de presets dice que Importar acepta un .xmp o un LUT .cube, lo guarda en el navegador y que puedes pegar el look en un lote. Los .lrtemplate hay que convertirlos a .xmp antes. Lightframes también importa .xmp y .cube, y no importa .lrtemplate. No decodifica perfiles de look incrustados."
  - q: "¿OpticRaw borra objetos?"
    a: "No consta como borrado de objetos. La portada lista curar y clonar. Rellenar el hueco al quitar un objeto no consta. Lightframes lo hace en el dispositivo."
  - q: "¿OpticRaw es open source y funciona sin conexión?"
    a: "Una licencia open source no consta en las páginas revisadas. La portada dice que puedes instalar el sitio como PWA, y no dice que esa PWA funcione sin conexión. La página de descarga dice que la app de Mac y Windows funciona del todo sin conexión y es gratis."
---

Lightroom y Camera Raw son marcas de Adobe. Lightframes es independiente y no está afiliado ni a Adobe ni a OpticRaw.

## Comparación

| | **Lightframes** | **OpticRaw** |
| --- | --- | --- |
| **RAW** | Sí. LibRaw en WebAssembly abre ARW, CR2, CR3, NEF, NRW, DNG, RAF, ORF, RW2, PEF y SRW. La vista previa es un revelado a mitad de tamaño. La exportación vuelve a revelar el sensor, hasta 8192 px en el lado largo, y si LibRaw no puede, usa el JPEG incrustado. También se abren JPEG, PNG, WebP y HEIC/HEIF. | Sí. LibRaw en WebAssembly. La [portada](https://opticraw.com/) lista ARW, CR3, CR2, NEF, DNG, RAF, RW2, ORF y PEF, y también SRW, NRW, SR2, 3FR y IIQ, más JPEG, PNG, WebP y HEIC. La exportación es JPEG o PNG. Un tope en píxeles no consta. La página habla de resolución completa. |
| **Importar presets .xmp** | Sí, en la pestaña Presets, también sobre una selección de la tira. Se mapean exposición, contraste, altas luces, sombras, blancos, negros, temperatura y matiz, intensidad, saturación, textura, claridad, eliminar niebla, curvas, HSL, gradación o split toning, enfoque, reducción de ruido, viñeta y grano. No entran perfiles, objetivos, calibración, máscaras ni los `.lrtemplate` antiguos. | Sí. La [página de presets](https://opticraw.com/use-xmp-presets-online) mapea balance de blancos, exposición, contraste, altas luces, sombras, blancos, negros, intensidad, saturación, curvas, HSL, gradación, grano, viñeta y mezclas de blanco y negro. Decodifica perfiles de look con tablas de color 3D. El `.lrtemplate` hay que pasarlo a `.xmp` antes. La cantidad va de 0 a 150 %. |
| **LUT .cube por lotes** | Sí. Importa un `.cube` como preset, pon la intensidad de 0 a 100 % y aplícalo a la selección de la tira. | Un `.cube` se importa como preset en esa misma página, que también dice que puedes pegar el look en un lote. La portada documenta copiar ajustes y luego pegarlos en todas. |
| **Borrar objetos** | Sí, en el dispositivo. El modelo MI-GAN se descarga de Hugging Face la primera vez. La foto no se sube con esa descarga. | No consta. La portada lista curar y clonar, y Seleccionar sujeto y Seleccionar cielo en el dispositivo. Rellenar un objeto borrado no consta. |
| **Collage / carrusel** | Sí. Un collage de hasta 9 fotos y un carrusel continuo de Instagram de 2 a 10 diapositivas cortadas de una sola tira. | No consta. |
| **Subidas** | Sin subir nada. Las fotos se quedan en el navegador. Los ajustes y los presets se guardan en IndexedDB en ese equipo. Las visitas usan Vercel Web Analytics sin cookies. La primera descarga de borrar objetos muestra tu IP a Hugging Face, como cualquier descarga. | Sin subidas. La portada dice que las fotos se quedan en el equipo, sin cuenta y sin servidor. |
| **Código abierto / licencia** | [MIT](https://github.com/joancomadran/lightframes). Código en GitHub. | No consta. |
| **Precio** | Gratis. Sin cuenta. Creator, una clave opcional de pago único en desarrollo, añade ampliar con IA a 4× e IA en lotes. | Gratis. La portada pone 0,00 $ y dice que no hay marca de agua, ni cuenta, ni funciones pro cerradas, ni prueba. La [descarga](https://opticraw.com/download) dice que la app de escritorio es gratis, sin suscripción. |
| **Sin conexión / PWA** | PWA instalable. La edición sigue sin conexión cuando la app ya se ha cargado. | La portada dice que puedes instalarlo como PWA. Que esa PWA funcione sin conexión no consta. La app de Mac y Windows se describe como del todo sin conexión. |
| **Plataformas** | Chrome, Edge, Brave, Firefox y Safari actuales, Chromebook incluido. La interfaz del editor está en inglés. El sitio está en inglés y en español. | Chrome, Edge, Firefox y Safari en el escritorio, más una PWA. Apps nativas para macOS (Apple silicon e Intel) y Windows 10 y 11 de 64 bits. Linux no consta. |

## Cuándo conviene OpticRaw

OpticRaw conviene cuando el preset depende de un perfil de look incrustado. Su [página de presets](https://opticraw.com/use-xmp-presets-online) dice que esas tablas de color 3D se decodifican. Lightframes se salta los perfiles de cámara, así que un pack basado en un perfil no va a coincidir.

También encaja mejor si quieres una app nativa que guarda el proyecto en el disco y trabaja sin conexión. La [página de descarga](https://opticraw.com/download) dice que esa app es gratis en macOS y Windows, y que las herramientas coinciden con el navegador. Lightframes no publica un instalador de escritorio. Su lado largo de exportación se queda en 8192 px. OpticRaw no indica un tope de píxeles.

## Cuándo conviene Lightframes

Lightframes conviene cuando la sesión tiene que [borrar un objeto](/es/herramientas/borrar-objetos-foto), montar un [collage](/es/herramientas/collage-fotos) o cortar un [carrusel continuo](/es/herramientas/carrusel-instagram), o cuando quieres el código MIT. Esos tres trabajos no constan en las páginas de OpticRaw revisadas el 6 de diciembre de 2026. Abre el [editor](/es/editor), importa el `.xmp` o el `.cube` y aplícalo a la selección. Sin subir nada.

Para una biblioteca RAW de escritorio con licencia GPL publicada, mira [Lightframes o darktable](/es/comparar/lightframes-vs-darktable). El repaso más amplio está en [alternativas gratis a Lightroom](/es/blog/alternativas-gratis-a-lightroom).
