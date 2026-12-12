import { FIELDS } from '../../shared/site.js'
import Field from './Field'

const GROUPS = [
  { section: 'home', title: 'Página inicial' },
  { section: 'info', title: 'Fim da página' },
]

export default function TextForm({ site, edit, onFocusSection }) {
  return (
    <section>
      <h1>Textos</h1>
      {GROUPS.map(({ section, title }) => (
        <div key={section}>
          <h2>{title}</h2>
          {Object.entries(FIELDS[section]).map(([name, field]) => (
            <Field
              key={name}
              field={field}
              value={site[section][name]}
              onChange={(value) => edit(section, { [name]: value })}
              onFocus={() => onFocusSection(section)}
            />
          ))}
        </div>
      ))}
    </section>
  )
}
