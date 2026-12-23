import { useId, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { uiMessage, useAsyncAction, useTranslation } from '@lyftr/shared'
import { client } from '../../lib/lyftr'
import { Alert, AppText, Button, EmptyState, ErrorState, Muted, Sheet } from '../ui'
import { Users } from '../ui/icons'
import { friendName, useFriends } from './useFriends'

interface Props { programId: number; open: boolean; onClose: () => void }

export function ShareProgramSheet({ programId, open, onClose }: Props) {
  const { t } = useTranslation()
  const titleId = useId()
  const { data, error, reload } = useFriends()
  const [sent, setSent] = useState<number[]>([])
  const [sending, setSending] = useState<number | null>(null)
  const share = useAsyncAction(async (friend: number) => {
    setSending(friend)
    await client.friendAPI.shareProgram(programId, friend)
    setSent((s) => [...s, friend])
  }, t('friends.share.failed'))
  const close = () => { setSent([]); share.reset(); onClose() }

  return (
    <Sheet open={open} onClose={close} haptic="selection" labelledBy={titleId}>
      <View className="gap-4 px-6">
        <View className="gap-1">
          <AppText nativeID={titleId} variant="heading">{t('friends.share.title')}</AppText>
          <Muted className="text-xs">{t('friends.share.hint')}</Muted>
        </View>
        {share.error ? <Alert variant="error" size="compact">{share.error}</Alert> : null}
        {!data ? (
          error ? <ErrorState title={t('friends.loadFailed')} message={uiMessage({ key: 'errors.unknown', cause: error })} onRetry={() => { void reload() }} /> : null
        ) : data.friends.length === 0 ? (
          <EmptyState compact icon={Users} title={t('friends.ranking.empty')} subtitle={t('friends.ranking.emptyHint')} action={<Button title={t('friends.add.open')} onPress={() => { close(); router.push('/friends/add') }} />} />
        ) : (
          <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
            {data.friends.map((f) => {
              const name = friendName(t, f.name)
              const done = sent.includes(f.id)
              return (
                <View key={f.id} className="flex-row items-center gap-3 border-b border-surface-border py-2">
                  <AppText variant="bodySemibold" numberOfLines={1} className="min-w-0 flex-1">{name}</AppText>
                  <Button
                    size="sm"
                    variant={done ? 'ghost' : 'primary'}
                    title={done ? t('friends.share.sent') : t('friends.share.send')}
                    accessibilityLabel={done ? undefined : t('friends.share.sendLabel', { name })}
                    disabled={done || share.busy}
                    loading={share.busy && sending === f.id}
                    onPress={() => { void share.run(f.id) }}
                  />
                </View>
              )
            })}
          </ScrollView>
        )}
      </View>
    </Sheet>
  )
}
