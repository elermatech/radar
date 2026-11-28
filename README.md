# Radar: ofertas de economía y macro en Inglaterra

Recoge ofertas, las puntúa según `profile.yaml`, y las muestra en una web estática.

## En Windows (doble clic)
1. `1_Actualizar.bat`: la primera vez instala lo necesario y abre `.env` para tus claves.
2. `2_Abrir_web.bat`: abre la web. Deja la ventana abierta mientras la usas.

## Puesta en marcha manual
1. Instala Python 3.10 o posterior.
2. Pide la clave de Reed: https://www.reed.co.uk/developers/jobseeker
   Adzuna es opcional y está desactivada: su acceso completo requiere tarjeta y un plan.
3. En esta carpeta:

       python -m venv .venv
       source .venv/bin/activate        # Windows: .venv\Scripts\activate
       pip install -r requirements.txt
       cp .env.example .env             # Windows: copy .env.example .env
       # escribe tus claves dentro de .env
       python run.py update
       python run.py serve              # http://localhost:8000

Al principio `site/offers.json` contiene datos FICTICIOS de demostración;
el primer `update` los sustituye.

## Actualización diaria en GitHub (opcional)
1. Antes de subirlo, ejecuta `update` una vez para no publicar la demo.
2. Crea un repositorio y sube la carpeta (`.env` está excluido; no lo subas).
3. Settings > Secrets and variables > Actions: añade REED_API_KEY.
4. Settings > Pages > Source: GitHub Actions.

Con cuenta gratuita, GitHub Pages requiere un repositorio público: el código, tus
criterios, las ofertas y la web serán visibles. Si no quieres eso, úsalo en local.
Guardadas/Solicitadas/Descartadas se almacenan solo en cada navegador.

## Ajustes
- Consultas, ciudades, pesos y penalizaciones: `profile.yaml`.
- Los límites de uso de cada API pueden cambiar: revisa tu cuenta. Con la configuración
  inicial son unas 70 llamadas por fuente y ejecución (consultas x ciudades).
- Antes de publicar la web, revisa las condiciones de Adzuna
  (https://developer.adzuna.com/docs/terms_of_service; piden atribución por anuncio,
  con un tamaño mínimo) y las de Reed.

## Limitaciones de la v0.1
- No probada contra las fuentes reales; los tests usan datos de ejemplo.
- Las APIs pueden devolver descripciones recortadas, lo que baja la puntuación
  de algunas ofertas. Revisa también las de afinidad media.
- La puntuación es por palabras clave: no entiende requisitos ni negaciones.
- Solo Adzuna y Reed buscan por ciudad; los feeds cubren pocas universidades.
