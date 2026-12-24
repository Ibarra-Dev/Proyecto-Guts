import { useState } from 'react'
import { Platform, Share, View } from 'react-native'
import { router } from 'expo-router'
import { APP_NAME, uiMessage, useAsyncAction, useTranslation } from '@lyftr/shared'
import { Alert, AppText, Button, Card, ConfirmSheet, ErrorState, FormField, FormPage, Muted } from '../../src/components/ui'
import { Share as ShareIcon } from '../../src/components/ui/icons'
import { codeLabel, useFriends } from '../../src/components/friends/useFriends'
import { client } from '../../src/lib/lyftr'

// A browser with no share sheet still shows the code, which can be selected and copied.
const canShare = () => Platform.OS !== 'web' || (typeof navigator !== 'undefined' && typeof navigator.share === 'function')

export default function AddFriendScreen() {
  const { t } = useTranslation()
  const { data, error, reload } = useFriends()
  const [theirs, setTheirs] = useState('')
  const [renewing, setRenewing] = useState(false)
  const send = useAsyncAction(async () => {
    await client.friendAPI.request(theirs)
    // The list says what happened: the request waiting, or a friend when they had asked first.
    if (router.canGoBack()) router.back()
    else router.replace('/friends')
  }, t('friends.add.failed'))
  const renew = useAsyncAction(async () => {
    await client.friendAPI.renewCode()
    await reload()
    setRenewing(false)
  }, t('friends.add.renewFailed'))
  const ready = theirs.trim() !== ''
  const submit = () => { if (ready && !send.busy) void send.run() }
  const code = data ? codeLabel(data.code) : ''

  return (
    <FormPage
      title={t('friends.add.title')}
      fallback="/friends"
      error={send.error}
      primary={{ label: t('friends.add.send'), onPress: submit, busy: send.busy, disabled: !ready }}
    >
      <Card>
        <FormField
          label={t('friends.add.theirs')}
          placeholder="ABCD-EFGH"
          value={theirs}
          onChangeText={setTheirs}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          maxLength={40}
          returnKeyType="send"
          onSubmitEditing={submit}
        />
      </Card>
      <Card className="gap-3">
        {data ? (
          <>
            <View className="items-center gap-1">
              <AppText variant="label">{t('friends.add.yours')}</AppText>
              <AppText testID="friend-code" variant="numeric" selectable>{code}</AppText>
              <Muted className="text-center text-xs">{t('friends.add.yoursHint')}</Muted>
            </View>
            {/* Closing the share sheet rejects on the web; there is nothing to say about it. */}
            {canShare() ? <Button variant="secondary" icon={ShareIcon} title={t('friends.add.share')} onPress={() => { Share.share({ message: t('friends.add.message', { app: APP_NAME, code }) }).catch(() => {}) }} /> : null}
            <Button variant="ghost" title={t('friends.add.renew')} onPress={() => { renew.reset(); setRenewing(true) }} />
            {data.me.name ? (
              <Muted className="text-center text-xs">{t('friends.add.name', { name: data.me.name })}</Muted>
            ) : (
              <View className="gap-3">
                <Alert variant="warning" size="compact">{t('friends.add.noName')}</Alert>
                <Button variant="secondary" title={t('friends.add.setName')} onPress={() => router.navigate('/settings/name')} />
              </View>
            )}
          </>
        ) : error ? (
          <ErrorState title={t('friends.loadFailed')} message={uiMessage({ key: 'errors.unknown', cause: error })} onRetry={() => { void reload() }} />
        ) : null}
      </Card>
      <ConfirmSheet
        open={renewing}
        title={t('friends.add.renewTitle')}
        message={t('friends.add.renewMessage')}
        confirmLabel={t('friends.add.renewConfirm')}
        busy={renew.busy}
        error={renew.error}
        onConfirm={() => { void renew.run() }}
        onCancel={() => setRenewing(false)}
      />
    </FormPage>
  )
}
