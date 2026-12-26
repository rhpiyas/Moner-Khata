import { useState } from 'react'
import {
  Mail,
  Lock,
  Plus,
  Star,
  Sun,
  Moon,
  Monitor,
  Grid2x2,
  List,
  Trash2,
  Check,
} from 'lucide-react'
import { useTheme } from '../../hooks/useTheme'
import { Button, IconButton } from '../../components/ui/Actions'
import {
  TextInput,
  TextArea,
  PasswordInput,
  Checkbox,
  ToggleSwitch,
  SegmentedControl,
} from '../../components/ui/Fields'
import { Avatar, Badge, Skeleton } from '../../components/ui/Indicators'
import Modal from '../../components/ui/Modal'
import { PaperCard } from '../../components/layout/Paper'
import { DecorativeIllustration } from '../../components/common/Artwork'
import windowArt from '../../assets/demo/rainy-window.svg'
import mountain from '../../assets/demo/mountain.svg'

export function Themes({ label = 'Appearance' }) {
  const { theme, setTheme } = useTheme()
  return (
    <SegmentedControl
      label={label}
      value={theme}
      onChange={setTheme}
      options={[
        { value: 'paper', icon: <Sun />, label: 'Paper' },
        { value: 'dark', icon: <Moon />, label: 'Dark' },
        { value: 'system', icon: <Monitor />, label: 'System' },
      ]}
    />
  )
}
export function Buttons() {
  const [message, set] = useState('')
  const [star, toggle] = useState(false)
  return (
    <div className="stack">
      <div className="row">
        {['primary', 'secondary', 'outline', 'ghost', 'danger'].map(
          (variant) => (
            <Button
              key={variant}
              variant={variant}
              onClick={() => set('Selected the ' + variant + ' button.')}
            >
              {variant === 'primary' && <Plus />}
              {variant === 'danger' && <Trash2 />}
              {variant[0].toUpperCase() + variant.slice(1)}
            </Button>
          ),
        )}
      </div>
      <div className="row">
        <Button disabled>Disabled</Button>
        <Button loading>Saving</Button>
        <IconButton
          variant="outline"
          label="Favorite"
          aria-pressed={star}
          onClick={() => toggle(!star)}
        >
          <Star fill={star ? 'var(--star)' : 'none'} />
        </IconButton>
        <Skeleton />
      </div>
      <output>{message}</output>
    </div>
  )
}
export function Forms() {
  const [email, set] = useState('reader@')
  return (
    <div className="columns">
      <div className="stack">
        <TextInput
          label="Full name"
          placeholder="Your full name"
          helper="Use the name you prefer."
        />
        <TextInput
          label="Email address"
          type="email"
          leading={<Mail />}
          value={email}
          onChange={(e) => set(e.target.value)}
          error={
            !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
              ? 'Enter a complete email address.'
              : ''
          }
        />
        <PasswordInput
          label="Password"
          autoComplete="new-password"
          placeholder="Try showing the password"
          leading={<Lock />}
        />
      </div>
      <div className="stack">
        <TextArea label="Journal entry" placeholder="আজ বিকেলে বৃষ্টি হলো।" />
        <Checkbox label="Remember me" />
        <ToggleSwitch label="Auto-save" />
      </div>
    </div>
  )
}
export function Controls() {
  const [auth, set] = useState('Login'),
    [open, show] = useState(false)
  return (
    <div className="columns">
      <div className="stack">
        <SegmentedControl
          label="Account mode"
          value={auth}
          onChange={set}
          options={['Login', 'Sign Up'].map((value) => ({
            value,
            label: value,
          }))}
        />
        <div className="row">
          <Avatar name="Rakib Hasan Piyas" size={60} />
          <Avatar name="MonerKhata" src="/app-icon.png" />
          <Avatar name="Rakib Hasan Piyas" size={32} />
          <Badge>
            <Check size={16} /> Verified
          </Badge>
          <Badge>Draft</Badge>
        </div>
      </div>
      <div className="stack">
        <Themes label="Choose theme" />
        <Button variant="outline" onClick={() => show(true)}>
          Open modal
        </Button>
      </div>
      <Modal
        open={open}
        onClose={() => show(false)}
        title="Paper preview"
        description="This dialog returns focus to the button when closed."
      >
        <Button onClick={() => show(false)}>Done</Button>
      </Modal>
    </div>
  )
}
export function Cards() {
  const [view, set] = useState('grid')
  return (
    <div className="stack">
      <div className="view">
        <SegmentedControl
          label="Card layout"
          value={view}
          onChange={set}
          options={[
            { label: 'Grid', icon: <Grid2x2 />, value: 'grid' },
            { label: 'List', icon: <List />, value: 'list' },
          ]}
        />
      </div>
      <div className={view === 'grid' ? 'columns' : 'stack'}>
        <PaperCard ribbon>
          <h3 lang="bn">মনের কথা</h3>
          <p className="ruled" lang="bn">
            আজ বিকেলে বৃষ্টি হলো।
            <br />
            জানালার পাশে বসে চা খেলাম।
          </p>
          <DecorativeIllustration src={windowArt} />
        </PaperCard>
        <PaperCard ribbon>
          <h3>DIU360 ideas</h3>
          <p className="ruled">
            A campus book exchange platform for DIU students.
          </p>
          <DecorativeIllustration src={mountain} />
        </PaperCard>
      </div>
    </div>
  )
}
