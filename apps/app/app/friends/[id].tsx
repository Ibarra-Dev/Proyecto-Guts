import { useCallback, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { displayVolume, displayWeight, formatNumber, uiMessage, useAsyncAction, useTranslation, weightShort, type FriendComparison, type FriendLift, type FriendPerson } from '@lyftr/shared'
import { AppText, Button, Card, ConfirmSheet, EmptyState, ErrorState, Loading, Muted, PageHeader, Screen, scrollBleed } from '../../src/components/ui'
import { Dumbbell, Trash2 } from '../../src/components/ui/icons'
import { animalOf, formName, stageIndex } from '../../src/components/character/art'
import { CharacterFigure } from '../../src/components/character/CharacterFigure'
import { friendName } from '../../src/components/friends/useFriends'
import { client, useSettingsStore } from '../../src/lib/lyftr'
import { useDisplayUnit } from '../../src/lib/useUnitKnown'

const FIGURE_H = 150
const whole = (n: number) => formatNumber(n, { decimals: 0, grouped: true })
const heavier = (a: FriendLift, b: FriendLift) => a.weight - b.weight || a.reps - b.reps

function Side({ person, name }: { person: FriendPerson; name: string }) {
  const { t } = useTranslation()
  const animal = animalOf(person.animal)
  const form = stageIndex(person.stage)
  return (
    <View className="min-w-0 flex-1 items-center">
      <CharacterFigure animal={animal} form={form} height={FIGURE_H} />
      <AppText variant="heading" numberOfLines={1}>{name}</AppText>
      <Muted className="text-center text-xs">{t('friends.ranking.line', { level: person.level, form: formName(t, animal, form) })}</Muted>
    </View>
  )
}

// One figure of both, mine on the left as the figures above are. `ahead` is above 0 when it is mine that leads.
function Versus({ label, name, mine, theirs, ahead }: { label: string; name: string; mine: string; theirs: string; ahead: number }) {
  const { t } = useTranslation()
  const figure = (value: string, leads: boolean, align: string) => (
    <AppText variant={leads ? 'subheading' : 'body'} color={leads ? 'brand' : 'secondary'} className={`w-[34%] ${align}`} style={{ fontVariant: ['tabular-nums'] }}>{value}</AppText>
  )
  return (
    <View accessible accessibilityLabel={t('friends.compare.row', { label, name, mine, theirs })} className="min-h-10 flex-row items-center border-t border-surface-border py-2">
      {figure(mine, ahead > 0, 'text-left')}
      <AppText variant="caption" color="primary" className="flex-1 text-center">{label}</AppText>
      {figure(theirs, ahead < 0, 'text-right')}
    </View>
  )
}

export default function CompareScreen() {
  const { t } = useTranslation()
  const { id } = useLocalSearchParams<{ id: string }>()
  const unit = useDisplayUnit()
  const fetchSettings = useSettingsStore((s) => s.fetch)
  const [data, setData] = useState<FriendComparison | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [confirming, setConfirming] = useState(false)
  const asked = useRef(0)
  const load = useCallback(async () => {
    const mine = ++asked.current
    try {
      const c = await client.friendAPI.compare(Number(id))
      if (mine !== asked.current) return
      if (!c?.me || !c.friend) throw new Error('unreadable')
      setData(c)
      setError(null)
    } catch (err) {
      if (mine === asked.current) setError(err)
    }
  }, [id])
  useFocusEffect(useCallback(() => { void fetchSettings(); void load() }, [fetchSettings, load]))

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/friends'))
  const remove = useAsyncAction(async () => {
    await client.friendAPI.remove(Number(id))
    leave()
  }, t('friends.compare.removeFailed'))
  const back = { onPress: leave, label: t('common.goBack') }

  if (!data) {
    return (
      <Screen maxWidth="medium">
        <View className="py-4"><PageHeader back={back} title={t('friends.title')} /></View>
        {error ? <ErrorState title={t('friends.compare.loadFailed')} message={uiMessage({ key: 'errors.unknown', cause: error })} onRetry={() => { void load() }} /> : <Loading />}
      </Screen>
    )
  }

  const { me, friend } = data
  const name = friendName(t, friend.name)
  const stat = (label: string, of: (p: FriendPerson) => number, show = whole) => (
    <Versus label={label} name={name} mine={show(of(me))} theirs={show(of(friend))} ahead={of(me) - of(friend)} />
  )
  const lift = (l: FriendLift) => (unit ? t('friends.compare.lift', { weight: formatNumber(displayWeight(l.weight, unit)), unit: weightShort(unit), reps: l.reps }) : '–')
  const records = data.records ?? []
  return (
    <Screen maxWidth="medium">
      <ScrollView style={scrollBleed} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View className="gap-5 py-4">
          <PageHeader back={back} title={t('friends.compare.title', { name })} titleLines={2} />
          <Card className="flex-row gap-3">
            <Side person={me} name={t('friends.you')} />
            <Side person={friend} name={name} />
          </Card>
          <Card>
            <AppText variant="heading" className="pb-2">{t('friends.compare.now')}</AppText>
            {stat(t('friends.compare.level'), (p) => p.level)}
            {stat(t('friends.compare.xp'), (p) => p.xp)}
            {stat(t('friends.compare.streak'), (p) => p.week_streak)}
            {stat(t('friends.compare.weekDays'), (p) => p.week_days)}
          </Card>
          <Card>
            <AppText variant="heading" className="pb-2">{t('friends.compare.last30')}</AppText>
            {stat(t('friends.compare.days'), (p) => p.days)}
            {stat(t('friends.compare.sets'), (p) => p.sets)}
            {stat(t('friends.compare.volume'), (p) => p.volume, (v) => (unit ? t('friends.compare.weight', { weight: whole(displayVolume(v, unit)), unit: weightShort(unit) }) : '–'))}
          </Card>
          <Card>
            <AppText variant="heading">{t('friends.compare.records')}</AppText>
            {records.length === 0 ? (
              <EmptyState compact icon={Dumbbell} title={t('friends.compare.noRecords')} subtitle={t('friends.compare.noRecordsHint')} />
            ) : (
              <>
                <Muted className="pb-2 text-xs">{t('friends.compare.recordsHint')}</Muted>
                {records.map((r) => <Versus key={r.exercise_id} label={r.name} name={name} mine={lift(r.mine)} theirs={lift(r.theirs)} ahead={heavier(r.mine, r.theirs)} />)}
              </>
            )}
          </Card>
          <Button variant="danger" title={t('friends.compare.remove')} onPress={() => { remove.reset(); setConfirming(true) }} />
        </View>
      </ScrollView>
      <ConfirmSheet
        open={confirming}
        icon={Trash2}
        destructive
        title={t('friends.compare.removeTitle', { name })}
        message={t('friends.compare.removeMessage')}
        confirmLabel={t('friends.compare.removeConfirm')}
        busy={remove.busy}
        error={remove.error}
        onConfirm={() => { void remove.run() }}
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  )
}
