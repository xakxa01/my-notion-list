import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import type { DataSourceInfo } from '../types'

type OrderState = {
  dataSources: DataSourceInfo[]
}

type OrderActions = {
  moveUp: (id: string) => void
  moveDown: (id: string) => void
}

type DataSourceOrderPanelProps = {
  state: OrderState
  actions: OrderActions
}

export function DataSourceOrderPanel({ state, actions }: DataSourceOrderPanelProps) {
  return (
    <div className="ds-order-panel">
      <ul className="plain-list">
        {state.dataSources.map((source, index) => (
          <li key={source.id} className="order-item">
            <span className="order-item-name">{source.name}</span>
            <span className="order-item-actions">
              <button
                type="button"
                className="order-move-btn"
                onClick={() => actions.moveUp(source.id)}
                disabled={index === 0}
                aria-label="Move up"
              >
                <IconChevronUp size={16} stroke={2} />
              </button>
              <button
                type="button"
                className="order-move-btn"
                onClick={() => actions.moveDown(source.id)}
                disabled={index === state.dataSources.length - 1}
                aria-label="Move down"
              >
                <IconChevronDown size={16} stroke={2} />
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
