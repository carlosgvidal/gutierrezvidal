# FUGA — integración en gutierrezvidal.com
Prototipo 0.1. Base verificada: carlosgvidal/gutierrezvidal, rama main, commit 269d2d33d93b1a0c8d02078605fddfd4a0979e2e.

- El archivo FUGA-prueba.html (entregado aparte) es autónomo; abrirlo en Chrome, Firefox, Safari o Edge actualizado para jugar sin servidor.
- Los archivos de este ZIP reproducen exactamente las altas y modificaciones previstas para la raíz del repositorio. No sobrescribir cambios posteriores: revisar la rama primero.
- Aplicar FUGA-integracion.patch a partir de la raíz en un árbol limpio, con git apply --check FUGA-integracion.patch y después git apply FUGA-integracion.patch. Alternativamente, copiar los archivos contenidos en sus rutas relativas exactas.
- Ejecutar npm test (pruebas existentes más 60 niveles y 90 variantes de FUGA).
- Comprobar en un servidor estático local /lab/fuga.html y /sistema.html; publicar los cambios en main mediante GitHub Pages. No ejecutar el generador histórico npm run build, que reescribe páginas actuales de la raíz.
- El menú Sistema → FUGA y la colección de Sistema enlazan lab/fuga.html. No se modifica ninguna página de Polis, Limes o Berlín 77.

Controles: tocar cualquier celda de una flecha. La punta debe tener una trayectoria libre hasta el borde. Pista, deshacer, reiniciar, fondo oscuro, tamaño grande y reducción de animaciones. Navegación por teclado con Tab y Enter/espacio, y lista de flechas para quien prefiera controles textuales. Sin anuncios, cuentas o cronómetro.

Estado de pruebas: lógica y sintaxis automatizadas correctas. La prueba manual en un navegador no ha podido ejecutarse en el entorno local. Publicación pendiente por permisos de escritura insuficientes en el conector de GitHub.
