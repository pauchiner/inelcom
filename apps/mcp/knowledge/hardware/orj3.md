---
id: orj3
title: ORJ3
type: hardware
status: active
summary: Código de inventario para el ordenador de sobremesa Dell de la familia ORJ.
aliases:
  - ORJ3
tags:
  - hardware
  - ordenador
  - familia-orj
updated: 2026-11-10
review_by: 2027-06-30
owner: SAI
family: ORJ
form_factor: desktop
vendor: Dell
---

# ORJ3

Código de inventario para el ordenador de sobremesa Dell de la familia ORJ.

## Problemas conocidos
 Si el equipo sufre de parpadeos de pantalla tiene que aplicar el siguiente codigo:
``` bash
#!/bin/bash

if [ "$(id -u)" != "0" ] ; then
	echo "Sorry, you are not root."
	exit 2
fi

# Config files
GRUB_LLIUREX=/etc/default/grub.lliurex
GRUB_CMDLINE=/etc/default/grub.d/06-lliurex-cmdline.cfg


# Texts
TEXT_ORIGINAL="quiet splash"
TEXT_FIXING="intel_iommu=igfx_off"
TEXT_REPLACING="$TEXT_ORIGINAL $TEXT_FIXING"



# Search the current GRUB_LLIUREX
echo "Search the current $GRUB_LLIUREX configuration"
cat $GRUB_LLIUREX | grep -i $TEXT_FIXING

if [ $? -eq 1 ]
then
  echo "Fixing $GRUB_LLIUREX ..."
  sudo sed -i "s/$TEXT_ORIGINAL/$TEXT_REPLACING/g" $GRUB_LLIUREX
else
  echo "Already fixed!"
fi

echo .
#read -p "Press enter to continue"

# Search the current GRUB_CMDLINE
echo "Search the current $GRUB_CMDLINE content"
cat $GRUB_CMDLINE | grep -i $TEXT_FIXING

if [ $? -eq 1 ]
then
  echo "Fixing $GRUB_CMDLINE ..."
  sudo sed -i "s/$TEXT_ORIGINAL/$TEXT_REPLACING/g" $GRUB_CMDLINE
else
  echo "Already fixed!"
fi
echo .
#read -p "Press enter to continue"


echo "Display fixed $GRUB_LLIUREX configuration"
cat $GRUB_LLIUREX | grep -i GRUB_CMDLINE_LINUX_DEFAULT
echo .
#read -p "Press enter to continue"

echo "Display fixed $GRUB_LLIUREX configuration"
cat $GRUB_CMDLINE | grep -i GRUB_CMDLINE_LINUX_DEFAULT
echo .
#read -p "Press enter to continue"

echo "Updating grub configuration..."
update-grub2
echo "Done"
```

## Pendiente

- Fabricante y modelo exacto.
- Características y problemas conocidos.
