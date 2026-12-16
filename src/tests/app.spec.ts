import { beforeEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import TripFilterBar from '../components/TripFilterBar.vue'
import CrowdReportForm from '../components/CrowdReportForm.vue'
import SpotDetailDrawer from '../components/SpotDetailDrawer.vue'
import { useReadSpotStore } from '../stores/useReadSpotStore'

describe('Vue component flows & XSS integration', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
  })

  it('shows inline validation error when intendedHours is out of range and recovers on valid input', async () => {
    const store = useReadSpotStore()
    await store.toggleSimulateFailure(true)

    const wrapper = mount(TripFilterBar, {
      props: {
        filter: store.tripFilter,
        validation: store.filterValidation,
        districts: store.districts,
        resultCount: store.filteredSpots.length,
      },
    })

    // Trigger invalid hours
    store.applyFilter({ intendedHours: 12 })
    await wrapper.setProps({
      filter: store.tripFilter,
      validation: store.filterValidation,
    })
    expect(wrapper.text()).toContain('預計停留時間須介於 0.5 至 8 小時之間')

    // Recover with valid hours
    store.applyFilter({ intendedHours: 2 })
    await wrapper.setProps({
      filter: store.tripFilter,
      validation: store.filterValidation,
    })
    expect(wrapper.text()).not.toContain('預計停留時間須介於 0.5 至 8 小時之間')
  })

  it('validates CrowdReportForm and renders submitted XSS payload as inert plain text inside SpotDetailDrawer', async () => {
    const store = useReadSpotStore()
    await store.toggleSimulateFailure(true)

    const target = store.enrichedSpots[0]
    expect(target).toBeDefined()

    // 1. Form validation error when crowd level is omitted
    const formWrapper = mount(CrowdReportForm, {
      props: {
        spotId: target.spot.id,
        spotName: target.spot.name,
        onSubmitReport: store.submitCrowdReport,
      },
    })
    await formWrapper.find('form').trigger('submit')
    expect(formWrapper.text()).toContain('請先選擇目前的現場擁擠程度')

    // 2. Submit valid crowd level + malicious XSS note payload
    const xssPayload = '<img src=x onerror="alert(1)"><script>alert(2)</script> 9F插座滿了'
    const moderateBtn = formWrapper
      .findAll('button[type="button"]')
      .find((b) => b.text().includes('適中微忙'))
    expect(moderateBtn).toBeDefined()
    await moderateBtn!.trigger('click')
    await formWrapper.find('textarea').setValue(xssPayload)
    await formWrapper.find('form').trigger('submit')

    expect(formWrapper.text()).toContain('已更新至目前畫面')

    // 3. Verify SpotDetailDrawer renders the note strictly as text with zero injected img/script nodes
    const updated = store.enrichedSpots.find((e) => e.spot.id === target.spot.id)!
    const drawerWrapper = mount(SpotDetailDrawer, {
      props: {
        item: updated,
        onSubmitReport: store.submitCrowdReport,
      },
    })

    expect(drawerWrapper.find('img').exists()).toBe(false)
    expect(drawerWrapper.find('script').exists()).toBe(false)
    expect(drawerWrapper.text()).toContain(xssPayload)
  })

  it('links each note label to its own textarea and exposes the chosen crowd level', async () => {
    const store = useReadSpotStore()
    const props = { spotId: 'tpml-main', spotName: '總館', onSubmitReport: store.submitCrowdReport }
    const wrapper = mount(() => [h(CrowdReportForm, props), h(CrowdReportForm, props)], {
      attachTo: document.body,
    })

    for (const form of wrapper.findAll('form')) {
      const label = form.find('label').element as HTMLLabelElement
      expect(label.control).toBe(form.find('textarea').element)
    }

    const options = wrapper.findAll('form')[0].findAll('button[type="button"]')
    await options[1].trigger('click')
    expect(options.map((b) => b.attributes('aria-pressed'))).toEqual(['false', 'true', 'false'])
    wrapper.unmount()
  })

  it('exposes the active sort and scope filters to screen readers', async () => {
    const store = useReadSpotStore()
    store.applyFilter({ transitPreference: 'mrt', spotScope: 'official-library' })
    const wrapper = mount(TripFilterBar, {
      props: {
        filter: store.tripFilter,
        validation: store.filterValidation,
        districts: store.districts,
        resultCount: 0,
      },
    })
    const pressed = wrapper.findAll('[aria-pressed="true"]').map((b) => b.text())
    expect(pressed).toEqual(['捷運最近優先', '北市圖官方'])
  })
})
