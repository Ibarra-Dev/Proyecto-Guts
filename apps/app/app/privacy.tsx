import { ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from '@lyftr/shared'
import { NUTRITION } from '../src/lib/features'
import { AppText, Card, PageHeader, Screen, scrollBleed } from '../src/components/ui'

// What this server does with people's data. It names the services this copy really uses, so a new
// outside service, a new kind of stored data or one more thing a friend sees (FriendStore on the server)
// needs a line here.
const SECTIONS = [
  { title: 'privacy.keep.title', lines: ['privacy.keep.account', 'privacy.keep.logs', 'privacy.keep.settings', 'privacy.keep.technical'] },
  { title: 'privacy.access.title', lines: ['privacy.access.users', 'privacy.access.friends', 'privacy.access.friendsNever', 'privacy.access.programs', 'privacy.access.requests', 'privacy.access.owner'] },
  { title: 'privacy.device.title', lines: ['privacy.device.session', 'privacy.device.offline'] },
  { title: 'privacy.others.title', lines: ['privacy.others.tailscale', 'privacy.others.food', 'privacy.others.exercises', 'privacy.others.scanner', 'privacy.others.none'] },
  { title: 'privacy.remove.title', lines: ['privacy.remove.export', 'privacy.remove.friend', 'privacy.remove.account', 'privacy.remove.backups'] },
  { title: 'privacy.contact.title', lines: ['privacy.contact.changes', 'privacy.contact.ask'] },
] as const

// Only the food diary reaches these two services.
const FOOD_LINES: readonly string[] = ['privacy.others.food', 'privacy.others.scanner']

// Open to everyone, signed in or not: people read it before they make an account.
export default function PrivacyScreen() {
  const { t } = useTranslation()
  const back = { onPress: () => (router.canGoBack() ? router.back() : router.navigate('/')), label: t('common.goBack') }
  return (
    <Screen maxWidth="medium">
      <ScrollView style={scrollBleed} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View className="gap-5 py-4">
          <PageHeader back={back} title={t('privacy.title')} subtitle={t('privacy.subtitle')} />
          <AppText>{t('privacy.summary')}</AppText>
          {SECTIONS.map((s) => (
            <Card key={s.title} className="gap-3">
              <AppText variant="heading" accessibilityRole="header">{t(s.title)}</AppText>
              {s.lines.filter((line) => NUTRITION || !FOOD_LINES.includes(line)).map((line) => <AppText key={line} color="secondary">{t(line)}</AppText>)}
            </Card>
          ))}
        </View>
      </ScrollView>
    </Screen>
  )
}
