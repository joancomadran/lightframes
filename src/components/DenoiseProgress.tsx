/** A progress bar: filled to `fraction`, or sweeping while it is null. */
export function DenoiseMeter({ fraction }: { fraction: number | null }) {
  return (
    <span className={fraction === null ? 'denoise-meter denoise-meter--sweep' : 'denoise-meter'} aria-hidden="true">
      <span
        className="denoise-meter__fill"
        style={fraction === null ? undefined : { width: `${Math.round(fraction * 100)}%` }}
      />
    </span>
  )
}
