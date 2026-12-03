---
key: parallax
slug: efecto-foto-3d
title: "Efecto Foto 3D Online Gratis (Parallax)"
description: "Convierte una foto en un clip con paralaje 3D en el navegador. Ratón, inclinación o un bucle suave, y exporta un MP4 para Instagram. Sin subir nada."
h1: "Efecto foto 3D online, gratis en el navegador"
lead: "Lightframes estima la profundidad de la foto que estás editando y la mueve con el ratón, la inclinación del móvil o un bucle suave. Exporta un MP4 corto y continuo para Instagram. Es gratis, se ejecuta en tu dispositivo y no se sube nada."
label: "Foto 3D"
summary: "Dale paralaje de profundidad a la foto editada y exporta un bucle corto para Instagram."
order: 11
keywords:
  - "efecto foto 3d online gratis"
  - "efecto parallax foto"
  - "foto 3d desde 2d"
  - "vídeo parallax instagram"
  - "profundidad foto sin subir"
steps:
  - name: "Abre una foto"
    text: "En el editor, abre un JPEG, PNG, WebP, HEIC o RAW de cámara, o empieza con una foto de ejemplo. Si quieres, edítala antes: la vista 3D usa esos ajustes."
  - name: "Pasa a 3D"
    text: "Elige 3D en el cambio de modo de arriba. La foto actual se renderiza en tu dispositivo y el modelo de profundidad se descarga de Lightframes la primera vez."
  - name: "Elige cómo se mueve"
    text: "Ratón sigue el puntero. Inclinación sigue el móvil; en el iPhone, pulsa Permitir movimiento. Bucle reproduce un balanceo automático cuando no lo estás guiando."
  - name: "Ajusta la exportación"
    text: "Elige la amplitud, un recorrido (horizontal, círculo o zoom), una duración de 3 a 6 segundos y un formato: 1:1, 4:5 o 9:16."
  - name: "Exporta el bucle"
    text: "Exporta MP4 para el clip a tamaño completo, o GIF para una vista pequeña del mismo bucle. El archivo se descarga en tu dispositivo. La foto original no se modifica."
faq:
  - q: "¿Se suben mis fotos para crear el efecto 3D?"
    a: "No. La profundidad se calcula en tu navegador con WebGPU. La foto no sale del dispositivo. El modelo de profundidad se descarga de Lightframes la primera vez que usas el modo, y solo se pide el archivo del modelo. Sin subir nada."
  - q: "¿Qué puede mover el paralaje?"
    a: "Tres opciones. Ratón sigue el puntero sobre la foto. Inclinación sigue el giroscopio; el iPhone pide permiso cuando pulsas Permitir movimiento. Bucle hace un balanceo lento y automático. Puedes cambiar de una a otra sin exportar."
  - q: "¿Qué contiene el bucle exportado?"
    a: "Un clip continuo de 3 a 6 segundos. El recorrido es horizontal, un círculo o un zoom, y un control de amplitud marca cuánto se mueve. Los formatos son 1:1 (1080×1080), 4:5 (1080×1350) y 9:16 (1080×1920). El MP4 es el archivo a tamaño completo. El GIF es una vista más pequeña del mismo movimiento."
  - q: "¿En qué navegadores funciona?"
    a: "La vista necesita WebGPU en un contexto seguro (https, o localhost). Las versiones actuales de Chrome, Edge y Safari lo admiten; Firefox, en algunos escritorios. Sin WebGPU, o en una página http normal, el editor muestra un aviso y el resto de herramientas sigue funcionando. Las GPUs sin shaders de 16 bits usan un modelo de profundidad más pequeño que también sirve Lightframes."
  - q: "¿De quién es el modelo de profundidad?"
    a: "El código del efecto es img-auto-parallax, de Anthony Fu, licencia MIT. El modelo principal es Depth Anything V2 Small, Apache-2.0. La alternativa es FastDepth, MIT. Los avisos están en la página Sobre y en el archivo NOTICE de los modelos que acompaña a Lightframes."
updated: 2026-12-02
---

## Qué hace el modo 3D

El modo usa la foto que tienes abierta en el editor, con los ajustes ya aplicados. Estima un mapa de profundidad en tu dispositivo y desplaza más lo que está cerca que lo que está lejos. Eso es el paralaje. Lo ves en directo antes de exportar.

Sin subir nada. El navegador lee el archivo de tu disco, ejecuta el modelo en local y escribe el vídeo en tu dispositivo. El archivo original no se sobrescribe.

Los modelos se sirven desde este sitio (`/models/`), no desde una CDN de terceros. Se descargan la primera vez que abres el modo con una foto, y no forman parte de la primera descarga de la página.

## Movimiento y exportación

**Ratón** sigue el puntero. **Inclinación** sigue el teléfono. En el iPhone el navegador pide acceso al movimiento, y el botón del panel lo solicita con un toque. **Bucle** mantiene un balanceo suave cuando no estás guiando la foto.

La exportación es un bucle aparte y continuo. **Horizontal** va de un lado a otro. **Círculo** orbita. **Zoom** se acerca y vuelve al mismo encuadre, para que el clip pueda repetirse. La **amplitud** marca la cantidad. La **duración** va de 3 a 6 segundos. El formato recorta la foto a una proporción de Instagram: cuadrado, vertical 4:5 o historia 9:16.

**Exportar MP4** escribe un archivo H.264 cuando el navegador puede codificarlo. **Exportar GIF** escribe una vista corta y más pequeña del mismo recorrido. Usa el MP4 cuando quieras el formato completo.

## Qué no hace

- No sube la foto ni envía el mapa de profundidad a ningún sitio.
- No funciona sin WebGPU ni fuera de una página segura. El resto del editor se abre, edita y exporta igual.
- Se aplica a la foto en pantalla, no a toda la tira de una sola vez.
- El GIF es una vista previa, no un sustituto del MP4.

Más respuestas sobre privacidad, uso sin conexión y navegadores están en las [preguntas frecuentes](/es/preguntas-frecuentes).
