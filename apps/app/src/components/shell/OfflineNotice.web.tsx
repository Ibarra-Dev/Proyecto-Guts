import { useEffect } from 'react'
import { View } from 'react-native'
import { testServerConnection, useTranslation } from '@lyftr/shared'
import { onForeground } from '../../lib/outboxTriggers'
import { useSavingApp, useShowingKept } from '../../lib/offlineState'
import { flushOutbox, useServerStore } from '../../lib/lyftr'
import { useTheme } from '../../theme/useTheme'
import { AppText } from '../ui/Typography'
import { CheckCircle2, CloudOff, Download } from '../ui/icons'

const RECHECK_MS = 20000
// iOS fades and blurs what is under the status bar of an app opened from its icon, which is where this
// strip sits. Only Safari has `standalone`; the padding puts the words below the fade.
const UNDER_FADE = typeof navigator !== 'undefined' && (navigator as { standalone?: boolean }).standalone ? { paddingTop: 30 } : undefined

// A strip above the app while it is first saved on this phone, and while it shows what the phone kept:
// figures from yesterday must not pass for today's. For the second it asks for the server itself, since a
// screen left open asks for nothing.
export function OfflineNotice() {
  const { t } = useTranslation()
  const { colors } = useTheme()
  const kept = useShowingKept((s) => s.kept)
  const serverUrl = useServerStore((s) => s.serverUrl)
  useEffect(() => {
    if (!kept) return
    let live = true
    const check = async () => {
      const { ok } = await testServerConnection(serverUrl)
      if (!ok || !live) return
      useShowingKept.getState().set(false)
      void flushOutbox()
    }
    const timer = setInterval(() => { void check() }, RECHECK_MS)
    const off = onForeground(() => { void check() })
    return () => { live = false; clearInterval(timer); off() }
  }, [kept, serverUrl])

  const saving = useSavingApp((s) => s.saving)
  if (!kept && !saving) return null
  const Icon = kept || saving === 'failed' ? CloudOff : saving === 'saved' ? CheckCircle2 : Download
  const text = kept ? t('shell.offline') : saving === 'saved' ? t('shell.saved') : saving === 'failed' ? t('shell.saveFailed') : t('shell.saving')
  return (
    <View role="status" testID={kept ? 'offline-notice' : 'saving-notice'} className="flex-row items-center justify-center gap-2 border-b border-surface-border bg-surface-overlay px-4 py-2" style={UNDER_FADE}>
      <Icon size={14} color={colors.txMuted} />
      <AppText variant="caption" color="secondary" className="shrink">{text}</AppText>
    </View>
  )
}
