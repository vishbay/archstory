// A design's scale and headline estimates, as short tables. The full calculator is in EstimateDialog.
import type { Cloud } from '../model/kinds'
import type { Design } from '../model/schema'
import { cost, designShape, money } from '../practice/cost'
import { estimate } from '../practice/estimate'
import { loadCost, loadInputs } from './estimateState'

const HEADLINES = ['write-qps', 'read-qps', 'storage-total', 'bw-out', 'cache', 'instances']

export function ScaleTable({ design }: { design: Design }) {
  const scale = design.requirements.scale
  return scale.length
    ? <table className="kv"><tbody>{scale.map(s => <tr key={s.label}><th>{s.label}</th><td>{s.value}</td></tr>)}</tbody></table>
    : <p className="muted small">This design lists no scale numbers.</p>
}

export function EstimateTable({ design, cloud }: { design: Design; cloud: Cloud }) {
  // read on every render, so edits made in the calculator show as soon as it closes
  const inputs = loadInputs(design), lines = estimate(inputs).filter(l => HEADLINES.includes(l.id))
  const bill = cost(inputs, loadCost(design), cloud, designShape(design))
  return (
    <>
      {!design.requirements.estimate && <p className="muted small">Generic starting numbers: this design has none of its own. Set them in the calculator.</p>}
      <table className="kv numbers-est"><tbody>
        {lines.map(l => <tr key={l.id} title={l.formula}><th>{l.label}</th><td>{l.value}</td></tr>)}
        <tr title="Approximate list prices; the calculator shows each line"><th>Monthly cost</th><td>about {money(bill.total)}, {money(bill.grand)} with often-missed items</td></tr>
      </tbody></table>
    </>
  )
}
