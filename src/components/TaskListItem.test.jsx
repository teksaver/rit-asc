import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TaskListItem } from './TaskListItem'

describe('TaskListItem', () => {
  it("affiche le titre de la tâche dans un élément de liste dédié", () => {
    render(
      <ul>
        <TaskListItem task={{ id: '1', title: 'Rédiger le rapport' }} />
      </ul>,
    )

    const item = screen.getByText('Rédiger le rapport')
    expect(item.tagName).toBe('LI')
    expect(item).toHaveClass('week-view__block-task')
  })
})
