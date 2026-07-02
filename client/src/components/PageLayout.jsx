import { Link } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'

const WIDTH_CLASS = {
  narrow: 'max-w-xl',
  wide: 'max-w-4xl',
}

export function PageLayout({ width = 'narrow', center = false, className = '', children }) {
  const widthClass = WIDTH_CLASS[width] || WIDTH_CLASS.narrow

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Header />
      <main className={`flex-1 ${center ? 'flex items-center' : ''}`}>
        <div
          className={`mx-auto w-full ${widthClass} px-margin-mobile py-section-gap ${
            center ? 'text-center' : ''
          } ${className}`.trim()}
        >
          {children}
        </div>
      </main>
      <Footer />
    </div>
  )
}

export function PageHeader({ title, breadcrumbs = [], bordered = false, spacious = false, extra }) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-4 ${
        spacious ? 'mb-10' : 'mb-8'
      } ${bordered ? 'border-b border-outline-variant/60 pb-4' : ''}`}
    >
      <div>
        <h1 className="font-headline-lg text-headline-lg text-on-surface">{title}</h1>
        {breadcrumbs.length > 0 && (
          <p className="mt-2 font-label-sm text-label-sm text-on-surface-variant">
            {breadcrumbs.map((item, index) => (
              <span key={`${item.label}-${index}`}>
                {index > 0 && ' > '}
                {item.to ? (
                  <Link to={item.to} className="hover:text-primary">
                    {item.label}
                  </Link>
                ) : (
                  item.label
                )}
              </span>
            ))}
          </p>
        )}
      </div>
      {extra}
    </div>
  )
}
