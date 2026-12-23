import { Image, Pressable, ScrollView, View } from 'react-native'
import { router, type Href } from 'expo-router'
import { formatNumber, uiMessage, useAsyncAction, useTranslation, type FriendPerson, type SharedProgram } from '@lyftr/shared'
import { Alert, AppText, Button, Card, EmptyState, ErrorState, Loading, Muted, PageHeader, Screen, interactive, linkProps, scrollBleed } from '../../src/components/ui'
import { ChevronRight, UserPlus, Users } from '../../src/components/ui/icons'
import { animalOf, ART, ART_RATIO, formName, stageIndex } from '../../src/components/character/art'
import { friendName, useFriends } from '../../src/components/friends/useFriends'
import { client } from '../../src/lib/lyftr'
import { useTheme } from '../../src/theme/useTheme'

const FACE_H = 64
const addHref = '/friends/add' as Href

function PersonRow({ person, place, me }: { person: FriendPerson; place: number; me: boolean }) {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const animal = animalOf(person.animal)
  const form = stageIndex(person.stage)
  const name = me ? t('friends.you') : friendName(t, person.name)
  const row = (
    <View className="flex-row items-center gap-3 py-2">
      <AppText variant="subheading" color="muted" className="w-6 text-center" style={{ fontVariant: ['tabular-nums'] }}>{place}</AppText>
      <Image source={ART[animal][form].rest} style={{ height: FACE_H, width: FACE_H * ART_RATIO }} resizeMode="contain" />
      <View className="min-w-0 flex-1">
        <AppText variant="bodySemibold" numberOfLines={1} color={me ? 'brand' : undefined}>{name}</AppText>
        <Muted className="text-xs">{t('friends.ranking.line', { level: person.level, form: formName(t, animal, form) })}</Muted>
      </View>
      <AppText variant="caption" color="secondary" style={{ fontVariant: ['tabular-nums'] }}>
        {t('friends.ranking.xp', { xp: formatNumber(person.xp, { decimals: 0, grouped: true }) })}
      </AppText>
      {me ? <View style={{ width: 16 }} /> : <ChevronRight size={16} color={colors.txMuted} />}
    </View>
  )
  if (me) return row
  const href = `/friends/${person.id}`
  return (
    <Pressable
      testID="friend-row"
      {...linkProps(href, () => router.push(href as Href))}
      accessibilityLabel={t('friends.ranking.open', { name })}
      className={`rounded-lg active:opacity-70 ${interactive('hover:bg-surface-muted', { inset: true })}`}
    >
      {row}
    </Pressable>
  )
}

function ProgramForYou({ program, busy, onSave, onDismiss }: { program: SharedProgram; busy: boolean; onSave: () => void; onDismiss: () => void }) {
  const { t } = useTranslation()
  return (
    <View className="gap-2 border-t border-surface-border pt-3">
      <View>
        <AppText variant="bodySemibold">{program.name}</AppText>
        <Muted className="text-xs">{t('friends.programs.from', { name: friendName(t, program.from) })}</Muted>
      </View>
      {(program.days ?? []).map((d, i) => (
        <View key={i}>
          <AppText variant="subheading">{d.name || t('friends.programs.day', { number: i + 1 })}</AppText>
          <AppText variant="caption" color="secondary">{d.is_rest_day ? t('friends.programs.rest') : (d.exercises ?? []).join(', ')}</AppText>
        </View>
      ))}
      <View className="flex-row gap-3">
        <Button className="flex-1" variant="secondary" title={t('friends.programs.dismiss')} accessibilityLabel={t('friends.programs.dismissLabel', { name: program.name })} disabled={busy} onPress={onDismiss} />
        <Button className="flex-1" title={t('friends.programs.save')} accessibilityLabel={t('friends.programs.saveLabel', { name: program.name })} disabled={busy} onPress={onSave} />
      </View>
    </View>
  )
}

export default function FriendsScreen() {
  const { t } = useTranslation()
  const { data, error, reload } = useFriends()
  // One per card, so a failure is said on the card it came from.
  const failure = t('friends.actionFailed')
  const perform = (run: () => Promise<unknown>) => run()
  const answer = useAsyncAction(perform, failure)
  const program = useAsyncAction(perform, failure)
  const cancel = useAsyncAction(perform, failure)
  const failed = (error: string) => (error ? <Alert variant="error" size="compact">{error}</Alert> : null)
  const thenReload = (run: () => Promise<unknown>) => async () => {
    // Also after a failure: what was answered or taken back elsewhere has to leave the list.
    try { await run() } finally { await reload() }
  }

  const back = { onPress: () => (router.canGoBack() ? router.back() : router.navigate('/')), label: t('common.goBack') }
  const header = <PageHeader back={back} title={t('friends.title')} subtitle={t('friends.subtitle')} />
  if (!data) {
    return (
      <Screen maxWidth="medium">
        <View className="py-4">{header}</View>
        {error ? <ErrorState title={t('friends.loadFailed')} message={uiMessage({ key: 'errors.unknown', cause: error })} onRetry={() => { void reload() }} /> : <Loading />}
      </Screen>
    )
  }

  const everyone = [data.me, ...data.friends].sort((a, b) => b.xp - a.xp)
  const add = <Button icon={UserPlus} title={t('friends.add.open')} link={linkProps('/friends/add', () => router.push(addHref))} />
  return (
    <Screen maxWidth="medium">
      <ScrollView style={scrollBleed} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View className="gap-5 py-4">
          {header}

          {data.incoming.length > 0 && (
            <Card className="gap-3">
              <AppText variant="heading">{t('friends.requests.title')}</AppText>
              <Muted className="text-xs">{t('friends.requests.hint')}</Muted>
              {data.incoming.map((r) => {
                const name = friendName(t, r.name)
                return (
                  <View key={r.id} className="gap-2 border-t border-surface-border pt-3">
                    <AppText variant="bodySemibold">{name}</AppText>
                    <View className="flex-row gap-3">
                      <Button className="flex-1" variant="secondary" title={t('friends.requests.decline')} accessibilityLabel={t('friends.requests.declineLabel', { name })} disabled={answer.busy} onPress={() => { void answer.run(thenReload(() => client.friendAPI.remove(r.id))) }} />
                      <Button className="flex-1" title={t('friends.requests.accept')} accessibilityLabel={t('friends.requests.acceptLabel', { name })} disabled={answer.busy} onPress={() => { void answer.run(thenReload(() => client.friendAPI.accept(r.id))) }} />
                    </View>
                  </View>
                )
              })}
              {failed(answer.error)}
            </Card>
          )}

          {data.programs.length > 0 && (
            <Card className="gap-3">
              <AppText variant="heading">{t('friends.programs.title')}</AppText>
              {data.programs.map((p) => (
                <ProgramForYou
                  key={p.id}
                  program={p}
                  busy={program.busy}
                  onSave={() => {
                    void program.run(thenReload(async () => {
                      const { program_id } = await client.friendAPI.saveProgram(p.id)
                      router.navigate(`/programs/${program_id}`)
                    }))
                  }}
                  onDismiss={() => { void program.run(thenReload(() => client.friendAPI.dismissProgram(p.id))) }}
                />
              ))}
              {failed(program.error)}
            </Card>
          )}

          {data.friends.length === 0 ? (
            <Card><EmptyState icon={Users} title={t('friends.ranking.empty')} subtitle={t('friends.ranking.emptyHint')} action={add} /></Card>
          ) : (
            <>
              <Card className="gap-1">
                <AppText variant="heading">{t('friends.ranking.title')}</AppText>
                {everyone.map((p, i) => <PersonRow key={p.id} person={p} place={i + 1} me={p.id === 0} />)}
              </Card>
              {add}
            </>
          )}

          {data.outgoing.length > 0 && (
            <Card className="gap-1">
              <AppText variant="heading">{t('friends.requests.sent')}</AppText>
              {data.outgoing.map((r) => {
                const name = friendName(t, r.name)
                return (
                  <View key={r.id} className="flex-row items-center gap-3 py-1">
                    <View className="min-w-0 flex-1">
                      <AppText variant="bodySemibold" numberOfLines={1}>{name}</AppText>
                      <Muted className="text-xs">{t('friends.requests.waiting')}</Muted>
                    </View>
                    <Button size="sm" variant="ghost" title={t('friends.requests.cancel')} accessibilityLabel={t('friends.requests.cancelLabel', { name })} disabled={cancel.busy} onPress={() => { void cancel.run(thenReload(() => client.friendAPI.remove(r.id))) }} />
                  </View>
                )
              })}
              {failed(cancel.error)}
            </Card>
          )}
        </View>
      </ScrollView>
    </Screen>
  )
}
