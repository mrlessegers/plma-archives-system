// Staff accounts: who may use the forms, with which Google account. Only admins can open it, and the script checks that too.
import { h, Component } from '../public/preact.js';
import { button, head, note, panel, pill, table } from '../public/parts.js';
import { ask, toast } from '../public/ui.js';

const ROLES = { admin: 'Admin', staff: 'Staff' };
export const PAGE = { fontFamily: "'IBM Plex Sans', system-ui, sans-serif", color: '#1D2125', maxWidth: '900px', margin: '0 auto', padding: '32px 24px 64px', boxSizing: 'border-box' };
const EMPTY = { name: '', email: '', role: 'staff' };

export class StaffAccounts extends Component {
  constructor(props) { super(props); this.state = { form: EMPTY, busy: false }; }
  componentDidMount() { if (this.props.user.role === 'admin') this.run('listStaff'); }
  async run(name, arg, done) {
    this.setState({ busy: true, problem: '' });
    try { this.setState({ list: await this.props.store[name](arg), ...(done ? { form: EMPTY, editing: '' } : {}) }); if (done) toast(done); }
    catch (e) { this.setState({ problem: e.message }); }
    this.setState({ busy: false });
  }
  render({ user }, { list, form, editing, busy, problem }) {
    const title = head({ title: 'Staff accounts', lead: 'Staff and admins on this list sign in with their Google account. Volunteers are not added here: open Volunteer program > Volunteers and set "May sign in" to Yes. A change here takes effect the next time they open or save anything.' });
    if (user.role !== 'admin') return h('main', { class: 'mainp', style: PAGE }, title, note('Only admins can open this page.'));
    const set = (k) => (e) => this.setState({ form: { ...form, [k]: e.currentTarget.value } });
    const field = (k, label, type, more) => h('label', { class: 'fld' }, h('span', null, label), h('input', { type, value: form[k], onInput: set(k), required: true, maxLength: 120, ...more }));
    return h('main', { class: 'mainp stack', style: PAGE }, title,
      problem && h('p', { class: 'err', role: 'alert' }, problem),
      panel(editing ? 'Change an account' : 'Add someone',
        h('form', { class: 'stack', onSubmit: (e) => { e.preventDefault(); this.run('saveStaff', form, form.name + ' can sign in.'); } },
          field('name', 'Name, as it should appear in the history', 'text'),
          field('email', 'Google account email', 'email', { readOnly: !!editing }),
          h('label', { class: 'fld' }, h('span', null, 'Role'), h('select', { value: form.role, onChange: set('role') }, Object.entries(ROLES).map(([v, l]) => h('option', { value: v }, l)))),
          note('Admins can do everything. Staff fill in the inventory, processing and description forms. They cannot approve descriptions or plans, and cannot manage volunteers, researchers, requests, job orders, locations, guides, the home page or this list.'),
          h('div', { class: 'save-bar' }, h('button', { class: 'btn main', disabled: busy }, editing ? 'Save' : 'Add'), editing && button('Cancel', () => this.setState({ form: EMPTY, editing: '' }))))),
      panel('On the list', !list ? note(problem ? '' : 'Opening the list…') : table(['Name', 'Google account', 'Role', ''], list.map((p) => [p.name, p.email, pill(ROLES[p.role], p.role === 'admin' ? 'teal' : 'grey'),
        h('div', { class: 'save-bar' }, button('Change', () => this.setState({ form: { name: p.name, email: p.email, role: p.role }, editing: p.email, problem: '' })),
          button('Remove', async () => { if (await ask({ title: `Remove ${p.name}? They will not be able to open the forms any more.`, ok: 'Remove' })) this.run('removeStaff', p.email, p.name + ' was removed.'); }))]))));
  }
}
