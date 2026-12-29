import './actions.css'
export function LoadingSpinner() {
  return <span className="spinner" role="status" aria-label="Loading" />
}
export function Button({
  variant = 'primary',
  className = '',
  loading = false,
  disabled,
  children,
  ...props
}) {
  return (
    <button
      type="button"
      className={'button ' + variant + ' ' + className}
      disabled={disabled || loading}
      aria-busy={loading}
      {...props}
    >
      {loading && <LoadingSpinner />}
      {loading ? <span className="busy-label">{children}</span> : children}
    </button>
  )
}
export function IconButton({ label, variant = 'ghost', ...props }) {
  return (
    <Button
      className="icon-button"
      aria-label={label}
      title={label}
      variant={variant}
      {...props}
    />
  )
}
