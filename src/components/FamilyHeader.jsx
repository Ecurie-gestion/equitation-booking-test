// En-tête des pages familles : barre blanche arrondie, comme sur le site vitrine.
// `children` = les boutons à afficher à droite.
export default function FamilyHeader({ onLogoClick, children }) {
  return (
    <header className="edg-fh">
      <div className="edg-fh-bar">
        <img
          src="/logo.png"
          alt="Écurie de Groynne"
          className="edg-fh-logo"
          onClick={onLogoClick}
          style={{ cursor: onLogoClick ? 'pointer' : 'default' }}
        />
        <nav className="edg-fh-nav">{children}</nav>
      </div>
    </header>
  )
}
