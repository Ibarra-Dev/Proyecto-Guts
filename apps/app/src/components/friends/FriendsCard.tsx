import { View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from '@lyftr/shared'
import { AppText, IconTile, LinkCard } from '../ui'
import { Users } from '../ui/icons'
import { useFriends } from './useFriends'

// Home's way into Friends. With no answer from the server it is still the way in, only without news.
export function FriendsCard() {
  const { t } = useTranslation()
  const { on, data } = useFriends()
  if (!on) return null
  const news = data?.incoming.length ? t('friends.home.requests', { count: data.incoming.length })
    : data?.programs.length ? t('friends.home.programs', { count: data.programs.length })
    : null
  const line = news ?? (data?.friends.length ? t('friends.home.count', { count: data.friends.length }) : t('friends.home.invite'))
  return (
    <LinkCard href="/friends" onPress={() => router.push('/friends')} label={`${t('friends.title')}, ${line}`}>
      <IconTile icon={Users} />
      <View className="min-w-0 flex-1">
        <AppText variant="bodySemibold">{t('friends.title')}</AppText>
        <AppText testID="home-friends-line" variant="caption" color={news ? 'brand' : 'muted'}>{line}</AppText>
      </View>
    </LinkCard>
  )
}
