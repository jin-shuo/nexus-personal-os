import type { UserProfile } from '@/types'
import { cn } from '@/lib/utils'

/**
 * 用户头像：有图片显示图片，否则回退到文字缩写。
 * 顶栏与设置页共用，避免两处样式漂移。
 */
export function Avatar({
  profile,
  className,
}: {
  profile: Pick<UserProfile, 'avatarUrl' | 'avatarInitials'>
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-accent/80 to-accent text-xs font-semibold text-white shadow-sm',
        className,
      )}
    >
      {profile.avatarUrl ? (
        <img src={profile.avatarUrl} alt="头像" className="h-full w-full object-cover" />
      ) : (
        (profile.avatarInitials || 'U').slice(0, 2).toUpperCase()
      )}
    </span>
  )
}
