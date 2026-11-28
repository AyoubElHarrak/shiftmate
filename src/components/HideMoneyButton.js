// src/components/HideMoneyButton.js
//
// Botón del ojo: oculta o enseña los importes en toda la app (se recuerda).
// Útil para enseñar el calendario o el resumen a alguien sin que vea lo que
// cobras.

import React, { useContext } from 'react'
import { IconButton } from 'react-native-paper'
import { AppContext } from '../context/AppContext'
import { useT } from '../i18n'

export default function HideMoneyButton() {
  const { hideMoney, toggleHideMoney } = useContext(AppContext)
  const t = useT()
  return (
    <IconButton
      icon={hideMoney ? 'eye-off-outline' : 'eye-outline'}
      mode="contained-tonal"
      selected={hideMoney}
      testID="hide-money"
      accessibilityLabel={hideMoney ? t('Mostrar importes') : t('Ocultar importes')}
      onPress={toggleHideMoney}
    />
  )
}
