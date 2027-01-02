---
key: privacy
slug: privacidad
title: "Política de privacidad"
description: "Cómo trata Lightframes tus datos: tus fotos se editan en tu navegador y nunca se suben. Qué implican el alojamiento, las fuentes y las descargas de IA."
h1: "Política de privacidad"
updated: 2027-01-02
schemaType: WebPage
---

## Resumen

- **Tus fotos no salen de tu dispositivo.** Lightframes abre, decodifica y edita las imágenes dentro de tu navegador (WebAssembly y Web Workers). No se suben a nuestros servidores ni a los de terceros, y no tenemos acceso ni a tus fotos ni a tus ediciones.
- **No hay cuenta ni inicio de sesión.** El editor gratis no pide un correo. Si eliges el alta opcional de bienvenida, guardamos en Resend el correo que nos das para enviarte el pack de bienvenida, un descuento de Creator y aviso cuando salgan packs nuevos. Puedes darte de baja cuando quieras. Si compras Creator, Polar cobra el pago y usamos el correo de esa compra para enviarte la clave de licencia, como se explica más abajo.
- **El borrado de objetos y la reducción de ruido con IA** descargan sus modelos de IA de Hugging Face la primera vez que los usas; tus fotos no salen de tu dispositivo. Esa descarga, como cualquier otra, muestra tu dirección IP a Hugging Face. La eliminación de fondo, las máscaras de sujeto, la ampliación y el efecto de foto 3D descargan sus modelos desde lightframes.si, no desde otro servidor.
- Como en cualquier web, al visitar Lightframes ciertos datos técnicos (principalmente tu dirección IP) llegan al proveedor de alojamiento. Las visitas se cuentan con Vercel Web Analytics, que no usa cookies y no recibe tus fotos. A continuación te explicamos cada caso.

## Responsable del tratamiento

El responsable del tratamiento de los datos de este sitio web (https://www.lightframes.si) es:

- **Titular:** Joan Comadran, persona física residente en España
- **Contacto:** mensaje directo en X a [@dev_coma](https://x.com/dev_coma)

No se ha designado delegado de protección de datos, al no ser obligatorio en este caso. <!-- TODO legal review: confirmar que no es obligatorio designar DPD. -->

## Qué ocurre con tus fotos y ediciones

Lightframes es un editor de fotos que funciona en el navegador. Cuando abres una foto:

- El archivo se lee y se procesa **localmente**, en tu dispositivo. No se envía a ningún servidor.
- Para que no pierdas el trabajo al recargar la página, el editor guarda una copia de las fotos abiertas, junto con sus nombres, ajustes, valoraciones y marcas, en el almacenamiento **IndexedDB** de tu navegador.
- Tus ajustes preestablecidos (*presets*) también se guardan en IndexedDB, con una copia de seguridad en el **localStorage** del navegador. Algunas preferencias de la interfaz (disposición de la tira de miniaturas, fondo de la vista previa y grupos de ajustes que se pegan) se guardan en localStorage.
- Si activas una **clave de Creator**, se comprueba en tu dispositivo y se guarda en localStorage. No contiene nombre ni correo, y nunca se nos envía ni a nosotros ni a nadie.
- Un ***service worker*** almacena la aplicación en caché para que funcione sin conexión.

Esta información permanece en tu navegador. **Nosotros no la recibimos en ningún momento**, por lo que no la tratamos como datos personales. Puedes borrarla cuando quieras quitando las fotos del editor o eliminando los datos de este sitio desde la configuración de tu navegador. En la Política de cookies encontrarás el detalle de todo lo que se guarda en tu dispositivo.

### Herramientas de inteligencia artificial

Las funciones de IA (eliminación de fondo, máscaras de sujeto, ampliación, reducción de ruido, el efecto de foto 3D y borrado de objetos) también se ejecutan íntegramente en tu dispositivo. Para ello necesitan un archivo de modelo, que se descarga la primera vez que usas cada herramienta y queda guardado en la Cache Storage del navegador:

- **El borrado de objetos** descarga su modelo de IA (MI-GAN) de Hugging Face (huggingface.co) la primera vez que lo usas; tus fotos no salen de tu dispositivo. Esa petición, como cualquier descarga, revela tu dirección IP, el tipo de navegador y la hora a Hugging Face, Inc. Solo se descarga el archivo del modelo. Hugging Face trata esos datos conforme a su propia política de privacidad (https://huggingface.co/privacy).
- **La reducción de ruido con IA** descarga su modelo (SCUNet) de Hugging Face (huggingface.co) la primera vez que haces una vista previa o exportas con ella, en las mismas condiciones que el borrado de objetos. Solo se descarga el archivo del modelo; el ruido se quita en tu dispositivo.
- **La eliminación de fondo, las máscaras de sujeto, la ampliación y el efecto de foto 3D** descargan sus modelos (IS-Net, Real-ESRGAN, Depth Anything V2 Small y FastDepth) desde lightframes.si. Ninguna otra función de IA pide un modelo a un servidor externo. El efecto 3D no sube la foto.

<!-- TODO legal review: valorar alojar el modelo MI-GAN en /models/ para evitar esta petición a un tercero. -->

## Datos que tratamos (directamente o a través de proveedores)

### 1. Alojamiento y registros del servidor

- **Datos:** dirección IP, fecha y hora de la petición, URL solicitada, página de procedencia, navegador y sistema operativo (*user agent*) y código de respuesta.
- **Finalidad:** servir la web, mantener su seguridad y diagnosticar errores.
- **Base jurídica:** nuestro interés legítimo en mantener un sitio web seguro y operativo (art. 6.1.f RGPD).
- **Destinatario:** el proveedor de alojamiento, Vercel Inc. (EE. UU.), como encargado del tratamiento.
- **Conservación:** el plazo durante el que Vercel conserva los registros en nuestro plan, según los plazos de conservación de la propia Vercel. <!-- TODO legal review: confirmar el plazo de conservación de logs de Vercel para el plan contratado. -->

### 2. Estadísticas de visitas (Vercel Web Analytics)

- **Datos:** páginas visitadas, página de procedencia, país aproximado, navegador, sistema operativo y tipo de dispositivo.
- **Finalidad:** conocer, de forma agregada, cuántas personas usan la web y qué páginas resultan útiles.
- **Funcionamiento:** según Vercel, Web Analytics no utiliza cookies, no elabora perfiles entre sitios y cuenta las visitas mediante un identificador efímero derivado de la propia petición, que no se conserva más allá de un periodo breve. Nosotros solo vemos estadísticas agregadas y no podemos identificar a ningún visitante.
- **Eventos personalizados:** el editor también envía nombres de evento anónimos como `editor_opened`, `photo_loaded`, `export_completed`, `preset_applied` y `free_pack_download`, además de eventos anónimos de uso de funciones (`tool_used`, `ai_feature_started`, `ai_feature_completed`) y de error (`photo_load_failed`, `export_failed`, `ai_feature_failed`). Las propiedades son generales y de pocas variantes, como el formato de exportación, el tipo de archivo (por ejemplo «raw», «jpeg» o una extensión como «cr3»), el nombre de una herramienta, una función de IA en el dispositivo o un motivo de fallo breve. Esos eventos nunca incluyen nombres de archivo, contenido de imagen, EXIF, tamaños en bytes, identificadores de usuario o de sesión, ni nada que te identifique.
- **Base jurídica:** nuestro interés legítimo en conocer de forma agregada el uso del sitio (art. 6.1.f RGPD).
- **Destinatario:** Vercel Inc., como encargado del tratamiento.

<!-- TODO legal review: verificar la documentación vigente de Vercel Web Analytics (identificador, conservación, si almacena algo en el dispositivo) y confirmar que no requiere consentimiento conforme al art. 22.2 LSSI-CE. -->

### 3. Fuentes tipográficas

Las tipografías de la web se sirven desde el propio dominio lightframes.si. Para mostrarlas no se hace ninguna petición a Google Fonts ni a ningún otro tercero.

### 4. Si nos escribes

No hay un formulario de contacto general. Si nos envías un mensaje directo en X ([@dev_coma](https://x.com/dev_coma)), usaremos tu nombre de usuario y el contenido del mensaje únicamente para responderte. Ese mensaje también lo trata X Corp. conforme a sus propias condiciones y política de privacidad. La base jurídica es tu propia solicitud y nuestro interés legítimo en atenderla (art. 6.1.f RGPD). Conservaremos la conversación mientras sea necesario para gestionarla y no más, salvo que la ley exija un plazo mayor.

Si abres una incidencia (*issue*) o una conversación en GitHub (https://github.com/joancomadran/lightframes), ese contenido es **público** y lo trata GitHub, Inc. conforme a sus propias condiciones y política de privacidad.

### 5. Compra de Creator

Lightframes Creator es una compra opcional de 29 EUR, en un solo pago. El cobro lo gestiona Polar, que actúa como merchant of record.

- **Qué:** Polar recoge los datos de pago y el correo que escribes al pagar. Después avisa a nuestro servidor, y usamos ese correo solo para enviarte la clave de Creator desde support@lightframes.si a través de Resend. La clave no contiene nombre ni correo.
- **Para qué:** entregar la clave que has pagado y responder si contestas a ese correo.
- **Qué no entra aquí:** fotos, ediciones ni EXIF. Las fotos originales no salen de tu dispositivo. La clave se comprueba en tu navegador y no se nos reenvía al activarla.
- **Quién:** Polar (pago) y Resend (correo). Polar actúa como merchant of record conforme a sus propias condiciones.
- **Base jurídica:** la ejecución de la compra (art. 6.1.b RGPD).
- **Cuánto tiempo:** el necesario para entregar la clave y atender una consulta sobre esa compra, salvo que la ley exija un plazo mayor.
- **Supresión:** mensaje directo en X a [@dev_coma](https://x.com/dev_coma), o responde al correo de la licencia.

Si te apuntaste a la lista de espera anterior de Creator, podemos seguir conservando el correo que nos diste hasta que pidas que lo borremos.

### 6. Correos opcionales de bienvenida

Puedes dejar un correo para recibir un pack de bienvenida gratis, 5 € de descuento en Creator y un aviso cuando salgan packs nuevos. Es opcional.

- **Qué:** el correo que escribes y el hecho de que aceptaste estos mensajes. No recibimos tus fotos, ediciones ni EXIF. Las fotos siguen sin salir de tu dispositivo.
- **Para qué:** enviar la clave del pack de bienvenida, el código de descuento, dos correos breves de seguimiento y el aviso de packs nuevos.
- **Quién:** Resend, como encargado del tratamiento. El correo se guarda en Resend, en el segmento Lightframes welcome.
- **Base jurídica:** tu consentimiento (art. 6.1.a RGPD). El formulario pide ese consentimiento con una casilla.
- **Cuánto tiempo:** hasta que te des de baja o pidas que borremos el correo.
- **Baja:** cada correo de bienvenida incluye un enlace para darte de baja. También puedes enviar un mensaje directo en X a [@dev_coma](https://x.com/dev_coma).

## Donaciones y sitios externos

- **Donaciones.** El botón «Buy me a coffee» enlaza con https://buymeacoffee.com/devcoma. Si haces una donación, el pago lo gestionan Buy Me a Coffee y sus proveedores de pago conforme a sus propias condiciones. Podemos recibir tu nombre o el mensaje que decidas dejar, que solo utilizaremos para gestionar y agradecer la donación. <!-- TODO legal review: confirmar qué datos comparte Buy Me a Coffee con el creador y el plazo de conservación necesario a efectos fiscales. -->
- **Otros enlaces** (GitHub, orígenes de los modelos, etc.) llevan a sitios con sus propias políticas de privacidad, que no controlamos.

## Publicidad

La web **no muestra anuncios**: no hay ninguna red publicitaria activa ni se instalan cookies publicitarias.

<!-- TODO legal review: reescribir esta sección cuando se active una red publicitaria. -->
Si en el futuro activamos un servicio de publicidad (por ejemplo, Google AdSense), actualizaremos previamente esta política y la Política de cookies, y una plataforma de gestión del consentimiento te pedirá permiso antes de utilizar cualquier cookie o tecnología similar que no sea estrictamente necesaria. Podrás rechazarlas o retirar tu consentimiento con la misma facilidad con que lo diste.

## Transferencias internacionales

Algunos de los proveedores citados tienen su sede en Estados Unidos (Vercel, Resend, Polar, Hugging Face y, si nos escribes por ahí, X). Cuando se transfieren datos personales fuera del Espacio Económico Europeo, la transferencia se ampara en la decisión de adecuación de la Comisión Europea relativa al Marco de Privacidad de Datos UE-EE. UU., en el caso de los proveedores adheridos a él, o en las cláusulas contractuales tipo aprobadas por la Comisión.

<!-- TODO legal review: confirmar la adhesión al DPF o las CCT de cada proveedor (Vercel, Hugging Face, X). -->

## Destinatarios

No vendemos, alquilamos ni cedemos tus datos a terceros para sus propios fines. Fuera de los proveedores indicados, solo se comunicarán datos cuando exista una obligación legal (por ejemplo, a requerimiento de un juzgado o de una autoridad pública).

## Tus derechos

Puedes ejercer tus derechos de **acceso, rectificación, supresión, oposición, limitación del tratamiento y portabilidad** enviándonos un mensaje directo en X a [@dev_coma](https://x.com/dev_coma). Indícanos qué derecho quieres ejercer; si fuera necesario, te pediremos información para verificar tu identidad. Te responderemos en el plazo de un mes.

Ten en cuenta que apenas tratamos datos que puedan vincularse contigo: tus fotos, ediciones y *presets* solo están en tu propio dispositivo y puedes borrarlos tú mismo en cualquier momento. Si compraste Creator, usamos el correo de esa compra para enviar la clave, y puedes pedirnos que lo borremos. Si te apuntaste a la lista de espera anterior, podemos seguir conservando ese correo hasta que pidas que lo borremos.

Si consideras que tus datos no se han tratado correctamente, puedes presentar una reclamación ante la Agencia Española de Protección de Datos (https://www.aepd.es) o ante la autoridad de control de tu país.

## Menores de edad

Lightframes no recaba conscientemente datos personales de menores. Conforme a la normativa española, los menores de 14 años no pueden consentir por sí mismos el tratamiento de sus datos.

## Seguridad

La web se sirve exclusivamente mediante HTTPS. Como tus fotos se procesan y guardan en local, su seguridad depende también de tu dispositivo: si compartes el ordenador, recuerda que el editor conserva las fotos abiertas hasta que las quites o borres los datos del sitio.

## Decisiones automatizadas

No tomamos decisiones automatizadas ni elaboramos perfiles que produzcan efectos jurídicos o te afecten de forma significativa.

## Cambios en esta política

Podemos actualizar esta política cuando cambie el funcionamiento de la web (por ejemplo, si alojamos las fuentes en nuestro dominio o activamos la publicidad). La fecha indicada muestra la versión vigente. Si el cambio es relevante, lo indicaremos de forma visible en la web.
