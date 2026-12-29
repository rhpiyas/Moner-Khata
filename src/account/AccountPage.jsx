import { BookmarkRibbon } from '../components/layout/Paper'
import './account.css'
export default function AccountPage({ title, children }) {
  return (
    <section className="account-page page-entry">
      <BookmarkRibbon />
      <h1>{title}</h1>
      {children}
    </section>
  )
}
