import { useId } from 'react'
import { Image, Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from '@lyftr/shared'
import { AppText, Muted, Sheet } from '../ui'
import { ANIMALS, ART, ART_RATIO, FORMS, type Animal } from './art'

const PICTURE_H = 96

interface Props {
  open: boolean
  value: Animal
  onSelect: (animal: Animal) => void
  onClose: () => void
}

/** Every animal as it is born, beside what it grows into. */
export function AnimalSheet({ open, value, onSelect, onClose }: Props) {
  const { t } = useTranslation()
  const titleId = useId()
  return (
    <Sheet open={open} onClose={onClose} haptic="selection" labelledBy={titleId}>
      <View className="gap-4 px-6">
        <View className="items-center gap-1">
          <AppText nativeID={titleId} variant="heading">{t('character.choose.title')}</AppText>
          <Muted className="text-xs">{t('character.choose.hint')}</Muted>
        </View>
        <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
          <View className="flex-row flex-wrap justify-between gap-y-3">
            {ANIMALS.map((a) => (
              <Pressable
                key={a}
                testID={`animal-${a}`}
                accessibilityRole="button"
                accessibilityState={{ selected: a === value }}
                accessibilityLabel={t(`character.animal.${a}`)}
                onPress={() => { onClose(); if (a !== value) onSelect(a) }}
                style={{ width: '48.5%' }}
                className={`items-center gap-2 rounded-2xl border-2 bg-surface-muted p-3 active:opacity-70 ${a === value ? 'border-primary' : 'border-transparent'}`}
              >
                <View className="flex-row justify-center">
                  {[0, FORMS - 1].map((i) => (
                    <Image key={i} source={ART[a][i].rest} resizeMode="contain" style={{ height: PICTURE_H, width: PICTURE_H * ART_RATIO, marginHorizontal: -8 }} />
                  ))}
                </View>
                <AppText variant="bodySemibold" className="capitalize">{t(`character.animal.${a}`)}</AppText>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>
    </Sheet>
  )
}
