import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { env } from '@/config/env'
import { siteConfig as fallbackConfig } from '@/config/site'
import { faqCategories as fallbackFaqs } from '@/modules/landing-page/data/faqs'
import * as fallbackDirectory from '@/modules/landing-page/data/hospitals'
import {
  membershipBenefits as fallbackBenefits,
  membershipPlans as fallbackPlans,
} from '@/modules/landing-page/data/membership'

/**
 * Website content managed in the admin panel: contact details, social links,
 * service on/off switches, notices, FAQs and membership plans (loaded once),
 * plus the Ayushman hospital directory (loaded by the page that needs it).
 *
 * The built-in values (config/site.js, data/faqs.js) render first and stay as
 * the fallback, so the site is never blank — before the API answers, during
 * pre-rendering, or if the backend is down.
 */

const SERVICE_KEY_BY_SLUG = {
  ambulance: 'ambulance',
  'nursing-caretaker': 'nursing',
  medicine: 'medicine',
  laboratory: 'lab',
  'blood-bank': 'blood',
  'ayushman-hospitals': 'ayushman',
  membership: 'membership',
}

const SOCIAL_NETWORKS = [
  { id: 'facebook', label: 'Facebook', brandColor: '#1877F2' },
  { id: 'instagram', label: 'Instagram', brandColor: '#E4405F' },
  { id: 'x', label: 'X', brandColor: '#000000' },
  { id: 'youtube', label: 'YouTube', brandColor: '#FF0000' },
  { id: 'linkedin', label: 'LinkedIn', brandColor: '#0A66C2' },
]

const telHref = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`

/** Turns bootstrap settings into the siteConfig shape the components already use. */
function toSiteConfig(s) {
  const pick = (key, fallback) => (s[key] ? s[key] : fallback)
  const phone = pick('contact.phone', fallbackConfig.contact.phone)
  const email = pick('contact.email', fallbackConfig.contact.email)
  const partnerEmail = pick('contact.partnerEmail', fallbackConfig.contact.partnerEmail)
  return {
    ...fallbackConfig,
    name: pick('brand.name', fallbackConfig.name),
    tagline: pick('brand.tagline', fallbackConfig.tagline),
    contact: {
      phone,
      phoneHref: telHref(phone),
      email,
      emailHref: `mailto:${email}`,
      partnerEmail,
      partnerEmailHref: `mailto:${partnerEmail}`,
      address: pick('contact.address', fallbackConfig.contact.address),
    },
    emergencyNumber: pick('emergency.number', fallbackConfig.emergencyNumber),
    socials: SOCIAL_NETWORKS.filter((n) => s[`social.${n.id}`]).map((n) => ({
      ...n,
      href: s[`social.${n.id}`],
    })),
  }
}

const DEFAULT = {
  siteConfig: fallbackConfig,
  services: {},
  faqCategories: fallbackFaqs,
  membershipPlans: fallbackPlans,
  membershipBenefits: fallbackBenefits,
  flags: { sampleDirectory: fallbackDirectory.isSampleDirectory, legalDraft: true },
}

const SiteDataContext = createContext(DEFAULT)

async function getJson(path) {
  const res = await fetch(`${env.apiUrl}${path}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`${path} → ${res.status}`)
  return (await res.json()).data
}

export function SiteDataProvider({ children }) {
  const [state, setState] = useState(DEFAULT)

  useEffect(() => {
    let active = true
    Promise.allSettled([
      getJson('/public/bootstrap?app=web'),
      getJson('/public/faqs?app=web'),
      getJson('/public/catalog/membership-plans'),
      getJson('/public/catalog/membership-benefits'),
    ]).then(([boot, faqs, plans, benefits]) => {
      if (!active) return
      setState((prev) => ({
        ...prev,
        ...(boot.status === 'fulfilled'
          ? {
              siteConfig: toSiteConfig(boot.value.settings),
              services: boot.value.services,
              flags: {
                sampleDirectory: boot.value.settings['web.ayushmanSample'] !== false,
                legalDraft: boot.value.settings['web.legalDraftNotice'] !== false,
              },
            }
          : {}),
        ...(faqs.status === 'fulfilled' && faqs.value.categories.length
          ? { faqCategories: faqs.value.categories }
          : {}),
        ...(plans.status === 'fulfilled' && plans.value.length
          ? { membershipPlans: plans.value }
          : {}),
        ...(benefits.status === 'fulfilled' && benefits.value.length
          ? { membershipBenefits: benefits.value }
          : {}),
      }))
    })
    return () => {
      active = false
    }
  }, [])

  return <SiteDataContext.Provider value={state}>{children}</SiteDataContext.Provider>
}

export const useSiteConfig = () => useContext(SiteDataContext).siteConfig

/** True unless the admin switched this service off. Takes a website slug, e.g. 'nursing-caretaker'. */
export function useServiceEnabled(slug) {
  const { services } = useContext(SiteDataContext)
  const key = SERVICE_KEY_BY_SLUG[slug]
  return !key || services[key] !== false
}

/** FAQ categories plus the derived lists the pages need. */
export function useFaqs() {
  const { faqCategories } = useContext(SiteDataContext)
  return useMemo(() => {
    const all = faqCategories.flatMap((c) => c.items)
    return {
      faqCategories,
      featuredFaqs: all.filter((item) => item.featured),
      /** One category's questions (empty if an admin removed them all). */
      getFaqItems: (id) => faqCategories.find((c) => c.id === id)?.items ?? [],
      /** Questions for one service page: its own first, topped up with general ones. */
      getFaqsForService(slug, limit = 4) {
        const specific = all.filter((item) => item.services?.includes(slug))
        const general = (
          faqCategories.find((c) => c.id === 'general')?.items ?? []
        ).filter((item) => !specific.includes(item))
        return [...specific, ...general].slice(0, limit)
      },
    }
  }, [faqCategories])
}

/** A legal page from the admin panel, falling back to the built-in copy. */
export function useLegalPage(slug, fallback) {
  const [doc, setDoc] = useState(fallback)
  useEffect(() => {
    let active = true
    getJson(`/public/legal/${slug}`)
      .then((page) => active && setDoc(page))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [slug])
  return doc
}

/** Website notices switched in Admin → Settings → Website. */
export const useWebsiteFlags = () => useContext(SiteDataContext).flags

/** Membership plans and benefits from Admin → Membership. */
export function useMembership() {
  const { membershipPlans, membershipBenefits } = useContext(SiteDataContext)
  return { membershipPlans, membershipBenefits }
}

/** Builds the lookups the hospital finder needs from a list of cities. */
function directoryFrom(hospitals, cities) {
  const states = [...new Set(cities.map((c) => c.state))].sort()
  const firstState = states.includes(fallbackDirectory.DEFAULT_LOCATION.state)
    ? fallbackDirectory.DEFAULT_LOCATION
    : { state: states[0], city: cities.find((c) => c.state === states[0])?.city }
  return {
    hospitals,
    cities,
    states,
    defaultLocation: firstState,
    citiesInState: (state) => cities.filter((c) => c.state === state).map((c) => c.city),
    cityCentre: (city) => cities.find((c) => c.city === city)?.centre,
  }
}

const FALLBACK_DIRECTORY = directoryFrom(
  fallbackDirectory.hospitals,
  fallbackDirectory.cities
)

/**
 * Ayushman (PM-JAY) hospitals from Admin → Hospitals, with the built-in sample
 * list as the fallback. Only hospitals with a map position are listed, because
 * the finder sorts by distance.
 */
export function useAyushmanDirectory() {
  const [directory, setDirectory] = useState(FALLBACK_DIRECTORY)
  useEffect(() => {
    let active = true
    Promise.all([
      getJson('/public/catalog/hospitals?ayushman=true'),
      getJson('/public/hospital-cities?ayushman=true'),
    ])
      .then(([list, cityRows]) => {
        const hospitals = list
          .filter((h) => h.location?.lat != null && h.location?.lng != null)
          .map((h) => ({
            id: h.id,
            name: h.name,
            state: h.state,
            city: h.city,
            area: h.area,
            coords: [h.location.lat, h.location.lng],
            phone: h.phone || '',
            beds: h.beds,
            specialities: h.specialities || [],
            emergency24x7: h.emergency24x7,
            bloodBank: h.bloodBank,
          }))
        const cities = cityRows.filter(
          (c) => c.centre && hospitals.some((h) => h.city === c.city)
        )
        if (active && hospitals.length && cities.length)
          setDirectory(directoryFrom(hospitals, cities))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  return directory
}
