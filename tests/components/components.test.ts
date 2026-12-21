import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ChangeBadge from '~/components/ui/ChangeBadge.vue'
import SparklineChart from '~/components/charts/SparklineChart.vue'
import SegmentedControl from '~/components/ui/SegmentedControl.vue'
import LivePrice from '~/components/market/LivePrice.vue'

describe('LivePrice', () => {
  it('flashes green on a rise and red on a drop, then settles', async () => {
    vi.useFakeTimers()
    const wrapper = mount(LivePrice, { props: { value: 100 } })
    expect(wrapper.text()).toBe('$100.00')
    expect(wrapper.find('span').attributes('data-flash')).toBeUndefined()

    await wrapper.setProps({ value: 101 })
    expect(wrapper.find('span').attributes('data-flash')).toBe('up')
    expect(wrapper.text()).toBe('$101.00')

    await wrapper.setProps({ value: 99 })
    expect(wrapper.find('span').attributes('data-flash')).toBe('down')

    vi.advanceTimersByTime(1000)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('span').attributes('data-flash')).toBeUndefined()
    vi.useRealTimers()
  })
})

describe('ChangeBadge', () => {
  it('shows a green up state for gains', () => {
    const wrapper = mount(ChangeBadge, { props: { value: 3.456 } })
    expect(wrapper.classes()).toContain('change--up')
    expect(wrapper.text()).toContain('3.46%')
    expect(wrapper.text()).toContain('up')
    expect(wrapper.find('svg').exists()).toBe(true)
  })

  it('shows a red down state for losses without a minus sign (the arrow carries it)', () => {
    const wrapper = mount(ChangeBadge, { props: { value: -1.2 } })
    expect(wrapper.classes()).toContain('change--down')
    expect(wrapper.text()).toContain('1.20%')
    expect(wrapper.text()).not.toContain('-1.20%')
  })

  it('treats null and tiny values as flat', () => {
    expect(mount(ChangeBadge, { props: { value: null } }).classes()).toContain('change--flat')
    const tiny = mount(ChangeBadge, { props: { value: 0.001 } })
    expect(tiny.classes()).toContain('change--flat')
    expect(tiny.find('svg').exists()).toBe(false)
  })

  it('supports a pill variant', () => {
    expect(mount(ChangeBadge, { props: { value: 1, pill: true } }).classes()).toContain('change--pill')
  })
})

describe('SparklineChart', () => {
  it('draws a line and colours it by trend', () => {
    const up = mount(SparklineChart, { props: { data: [1, 2, 3, 4] } })
    expect(up.find('svg').classes()).toContain('spark--up')
    expect(up.find('.spark__line').attributes('d')).toMatch(/^M[\d.]+,[\d.]+( L[\d.]+,[\d.]+){3}$/)

    const down = mount(SparklineChart, { props: { data: [4, 3, 2, 1] } })
    expect(down.find('svg').classes()).toContain('spark--down')
  })

  it('respects an explicit trend prop', () => {
    const wrapper = mount(SparklineChart, { props: { data: [1, 2], trend: 'down' } })
    expect(wrapper.find('svg').classes()).toContain('spark--down')
  })

  it('renders a placeholder when there is not enough data', () => {
    const wrapper = mount(SparklineChart, { props: { data: [1] } })
    expect(wrapper.find('svg').exists()).toBe(false)
    expect(wrapper.text()).toBe('—')
  })
})

describe('SegmentedControl', () => {
  const options = [
    { value: '1', label: '24H' },
    { value: '7', label: '7D' },
    { value: '30', label: '30D' },
  ]

  it('marks the selected option and emits on click', async () => {
    const wrapper = mount(SegmentedControl, { props: { options, label: 'Range', modelValue: '7' } })
    const buttons = wrapper.findAll('button')
    expect(buttons[1]!.attributes('aria-checked')).toBe('true')
    expect(buttons[1]!.attributes('tabindex')).toBe('0')
    expect(buttons[0]!.attributes('tabindex')).toBe('-1')

    await buttons[2]!.trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['30'])
  })

  it('moves the selection with arrow keys and wraps around', async () => {
    const wrapper = mount(SegmentedControl, { props: { options, label: 'Range', modelValue: '1' } })
    await wrapper.findAll('button')[0]!.trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['30'])
  })
})
