import { useEffect } from 'react'
import { View } from 'react-native'
import { testServerConnection, useTranslation } from '@lyftr/shared'
import { onForeground } from '../../lib/outboxTriggers'
import { useShowingKept } from '../../lib/offlineState'
import { flushOutbox, useServerStore } from '../../lib/lyftr'
import { useTheme } from '../../theme/useTheme'
import { AppText } from '../ui/Typography'
import { CloudOff } from '../ui/icons'

const RECHECK_MS = 20000

// A strip above the app while it shows what the phone kept: figures from yesterday must not pass for
// today's. It asks for the server itself, since a screen left open asks for nothing.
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

  if (!kept) return null
  return (
    <View role="status" testID="offline-notice" className="flex-row items-center justify-center gap-2 border-b border-surface-border bg-surface-overlay px-4 py-2">
      <CloudOff size={14} color={colors.txMuted} />
      <AppText variant="caption" color="secondary" className="shrink">{t('shell.offline')}</AppText>
    </View>
  )
}
