import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { Icon, Mark } from './components'

const links = [
  ['/', 'Overview', 'compass'],
  ['/matches', 'Matches', 'briefcase'],
  ['/skills', 'Skills', 'chart'],
  ['/plan', 'Plan', 'route'],
]

export function useTitle(title) {
  useEffect(() => {
    document.title = `${title} · Career Compass`
  }, [title])
}

function Item({ to, label, icon, className }) {
  return (
    <NavLink to={to} end={to === '/'} className={className} lang="en">
      <Icon name={icon} />
      <span>{label}</span>
    </NavLink>
  )
}

export function Shell({ children }) {
  return (
    <div className="app">
      <a href="#content" className="skip">דילוג לתוכן</a>
      <div className="frame">
        <header className="sidebar">
          <NavLink to="/" className="brand" aria-label="Career Compass">
            <span className="brand-mark"><Mark /></span>
            <span>
              <span className="brand-name" lang="en">
                <span>Career</span>
                <span>Compass</span>
              </span>
              <span className="brand-note">המצפן האישי לקריירה</span>
            </span>
          </NavLink>
          <nav className="nav-list" aria-label="ניווט ראשי">
            {links.map(([to, label, icon]) => (
              <Item key={to} to={to} label={label} icon={icon} className="nav-link" />
            ))}
          </nav>
        </header>
        <main id="content" className="main">
          <div className="content">{children}</div>
        </main>
      </div>
      <nav className="tabbar" aria-label="ניווט ראשי">
        {links.map(([to, label, icon]) => (
          <Item key={to} to={to} label={label} icon={icon} className="tab-link" />
        ))}
      </nav>
    </div>
  )
}

export function ScreenState({ title, children }) {
  return (
    <section className="state">
      <p className="kicker" lang="en">Career Compass</p>
      <h1 className="display-he">{title}</h1>
      <div className="lede">{children}</div>
    </section>
  )
}
