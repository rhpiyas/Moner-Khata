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
