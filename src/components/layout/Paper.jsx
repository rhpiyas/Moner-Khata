import './paper.css'
export function BookmarkRibbon() {
  return <span className="ribbon" aria-hidden="true" />
}
export function Divider({ children }) {
  return children ? (
    <div className="divider">{children}</div>
  ) : (
    <hr className="divider" />
  )
}
export function PaperSurface({ surface = 'app', className = '', ...props }) {
  return <div className={['paper', surface, className].join(' ')} {...props} />
}
export function PaperCard({
  padding = 'var(--s5)',
  lined = false,
  ribbon = false,
  children,
  className = '',
  ...props
}) {
  return (
    <PaperSurface
      surface="card"
      className={'panel ' + className}
      style={{ padding }}
      {...props}
    >
      {ribbon && <BookmarkRibbon />}
      {lined ? <div className="ruled">{children}</div> : children}
    </PaperSurface>
  )
}
