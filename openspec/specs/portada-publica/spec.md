# portada-publica Specification

## Purpose

La portada presenta el anuario público de graduación de la Sede Regional Chorotega de la UNA mediante su identidad institucional y fotografías de graduación.

## Requirements

### Requirement: Encabezado de Graduados
El encabezado SHALL mostrar una variante PNG transparente del logo UNA con birrete.
#### Scenario: Visualización móvil
- **WHEN** la portada se abre a 360 px de ancho
- **THEN** las letras y la borla son visibles y el encabezado cabe sin desplazamiento horizontal.

### Requirement: Hero con fotografías locales
La portada SHALL recorrer las cinco fotos del proyecto bajo una capa translúcida con título fijo.
#### Scenario: Ciclo completo
- **WHEN** finaliza el intervalo de la quinta fotografía
- **THEN** se vuelve a la primera con el mismo encuadre y sin mover título .

### Requirement: Rotación automática discreta
La portada SHALL alternar fotografías automáticamente sin controles visibles ni contador.
#### Scenario: Movimiento reducido
- **WHEN** se solicita movimiento reducido
- **THEN** la primera fotografía permanece fija.
