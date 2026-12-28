import { useOutletContext } from 'react-router-dom'
import { LayoutGrid, RefreshCw } from 'lucide-react'
import { SegmentedControl, ToggleSwitch } from '../components/ui/Fields'
import AccountPage from './AccountPage'
import AccountActions from './AccountActions'
import Appearance from './Appearance'
import './settings.css'
const views = [
  { value: 'grid', label: 'Grid' },
  { value: 'list', label: 'List' },
]
export default function Settings() {
  const { mode, setMode, autoSave, setAutoSave } = useOutletContext()
  return (
    <AccountPage title="Settings">
      <h2>Appearance</h2>
      <Appearance />
      <section className="preferences">
        <h2>Notes</h2>
        <div className="setting">
          <LayoutGrid />
          Default view
          <SegmentedControl
            label="Default view"
            options={views}
            value={mode}
            onChange={setMode}
          />
        </div>
        <div className="setting">
          <RefreshCw />
          <label htmlFor="autosave">Auto-save</label>
          <ToggleSwitch
            id="autosave"
            checked={autoSave}
            onChange={(e) => setAutoSave(e.target.checked)}
          />
        </div>
      </section>
      <AccountActions />
    </AccountPage>
  )
}
