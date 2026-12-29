import { FIELDS } from '../../shared/site.js'
import Field from './Field'

const GROUPS = [
  { section: 'home', title: 'Página inicial' },
  {
    section: 'info',
    title: 'Fim da página',
    note: 'Loja na internet é obrigada por lei a mostrar o nome da empresa, o CNPJ, o endereço e o e-mail. Preencha antes de começar a vender.',
  },
]

export default function TextForm({ site, edit, onFocusSection }) {
  return (
    <section>
      <h1>Textos</h1>
      {GROUPS.map(({ section, title, note }) => (
        <div key={section}>
          <h2>{title}</h2>
          {note && <p>{note}</p>}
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
