import type { DataSourceInfo } from '@/features/popup/types'

type OrderState = {
  dataSources: DataSourceInfo[]
  draggedId: string | null
}

type OrderActions = {
  dragStart: (id: string) => void
  dragEnd: () => void
  dragOver: (targetId: string, targetIndex: number) => void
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
          <li
            key={source.id}
            className="order-item"
            draggable
            onDragStart={() => actions.dragStart(source.id)}
            onDragEnd={actions.dragEnd}
            onDrop={actions.dragEnd}
            onDragOver={(event) => {
              event.preventDefault()
              actions.dragOver(source.id, index)
            }}
            style={{ opacity: state.draggedId === source.id ? 0.5 : 1 }}
          >
            <span className="order-item-name">{source.name}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
