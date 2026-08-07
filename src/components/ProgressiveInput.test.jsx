import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ProgressiveInput } from './ProgressiveInput'
import { db } from '../db'

describe('ProgressiveInput', () => {
  beforeEach(async () => {
    await db.tasks.clear()
  })

  it('saves the task to Dexie on Enter and clears the field, keeping focus', async () => {
    render(<ProgressiveInput />)
    const input = screen.getByLabelText('Nouvelle tâche')

    fireEvent.change(input, { target: { value: 'Appeler le dentiste' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    // The field must clear and keep focus instantly (optimistic UI), synchronously
    // right after the keyDown event — before the Dexie write promise resolves.
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()

    await waitFor(async () => {
      const tasks = await db.tasks.toArray()
      expect(tasks).toHaveLength(1)
      expect(tasks[0]).toMatchObject({
        title: 'Appeler le dentiste',
        status: 'inbox',
      })
    })
  })

  it('does not save an empty or whitespace-only task', async () => {
    render(<ProgressiveInput />)
    const input = screen.getByLabelText('Nouvelle tâche')

    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    const tasks = await db.tasks.toArray()
    expect(tasks).toHaveLength(0)
  })

  it('ignores a "mitraillette" of repeated Enter keydowns fired before the write resolves', async () => {
    // db.tasks.add() is held pending so we can fire several keydowns while the
    // first write is still in flight — this is what OS key-repeat on Enter does.
    const addSpy = vi.spyOn(db.tasks, 'add')
    let resolveAdd
    addSpy.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAdd = resolve
        }),
    )

    render(<ProgressiveInput />)
    const input = screen.getByLabelText('Nouvelle tâche')

    fireEvent.change(input, { target: { value: 'Appeler le dentiste' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(input).toBeDisabled()

    // Repeated Enter presses while busy must not queue additional writes.
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(addSpy).toHaveBeenCalledTimes(1)

    resolveAdd()
    await waitFor(() => expect(input).not.toBeDisabled())
    expect(addSpy).toHaveBeenCalledTimes(1)
  })
})
