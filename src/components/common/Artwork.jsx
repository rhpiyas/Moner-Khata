import './art.css'
export function DecorativeIllustration({
  src,
  alt = '',
  className = '',
  mask = false,
}) {
  return mask ? (
    <span
      aria-hidden="true"
      className={'etched ' + className}
      style={{ maskImage: 'url("' + src + '")' }}
    />
  ) : (
    <img alt={alt} src={src} className={'art ' + className} />
  )
}
export function EmptyState({ illustration, heading, description, action }) {
  return (
    <div className="empty stack">
      <DecorativeIllustration src={illustration} />
      <h3>{heading}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}
