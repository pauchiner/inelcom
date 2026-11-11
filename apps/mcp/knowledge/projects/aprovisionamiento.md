---
id: aprovisionamiento
title: APROVISIONAMIENTO
type: project
status: active
summary: Proyecto para aprovisionar equipos duales con intune.
aliases:
  - INTUNE
  - APROVISIONAMIENTO
tags:
  - proyecto
  - windows
  - lliurex
  - intune
updated: 2026-11-10
review_by: 2027-06-30
owner: SAI
---

# APROVISIONAMIENTO

Aprovisionamiento de equipos Windows destinados a su gestión mediante Intune.

## Objetivo
- Realizar el aprovisionamiento de equipos Windows mediante los paquetes disponibles en el servidor SILO.
- Garantizar que los equipos se restablecen correctamente y se incorporan al entorno de gestión de Intune.
- Minimizar incidencias durante el proceso y asegurar que los centros educativos disponen de equipos configurados y listos para su uso.
- Establecer las advertencias y requisitos previos necesarios, incluyendo la pérdida de datos y la obligatoriedad de conexión por cable.

## Equipos retirados
A tener en cuenta sobre la gestión de equipos retirados, no encontrados y averiados:
Equipos a retirar: Los equipos identificados para retirada se eliminan del alcance del proyecto, tal y como se ha realizado hasta ahora.
Equipos no encontrados: Estos equipos se mantienen en el listado, identificados explícitamente con el estado «no encontrado». No se deben
dedicar horas de intervención a localizarlos. No obstante, el técnico informará al centro de que existen X dispositivos que en el inventario previo
figuraban como no encontrados y que, si el centro los tiene localizados en ese momento, se procederá a su aprovisionamiento.
Equipos averiados: Estos equipos se mantienen igualmente en el listado, identificados con el estado «averiado». Si durante la intervención se
comprueba que alguno de estos equipos está operativo o ha sido reparado, se procederá a su aprovisionamiento.
Registro de la actuación: En todos los casos —tanto para equipos no encontrados como para averiados— deberá dejarse un comentario explícito
indicando la actuación realizada o, en su caso, el motivo por el que no se ha actuado sobre cada dispositivo en concreto.

### Aspectos previos a tener en cuenta
Este proceso SOLO SE PUEDE HACER CON CONEXIÓN CABLEADA, NO CON WIFI.
Debe realizarse una comprobación previa del equipo y, en caso de verificarse que no dispone de Windows, no será necesario efectuar ninguna
actuación adicional, ya que permanecerá con LliureX.
Se van a usar siempre las imágenes (se perderán datos en Windows y Lliurex). En caso de que tengan datos de Lliurex y no se puedan perder,
lanzar paquete en sistema operativo Windows 11 sin reinstalar con la imagen (esto pierde datos de Windows). Si fallara el paquete o si es Windows
10 se necesitará utilizar la imagen, deberán guardar los datos de Lliurex también.
Se puede acceder por samba al servidor de SILO con el usuario silo.
Desde Windows: \\172.27.109.20
Desde LliureX: smb://silo@172.27.109.20


### Configuración de la BIOS
- BIOS protegida por contraseña de codigo de articulo
- Secure Boot desactivado
- Boot Order: Opción 1 Lliurex, Opción 2 Windows.
- Desactivar Network PXE
- Proteger arranque mediante USB.

### Aspectos a tener en cuenta
Para los PRG2 hay que actualizar la BIOS desde Windows 10 -> quedar en versión 1.44.).
