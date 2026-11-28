import { useState } from 'react'
import { PageHeader, Tabs } from '../../components/common/ui'
import ResourceManager from '../../components/catalog/ResourceManager'
import { CATALOG_CONFIG } from '../../components/catalog/catalogConfig'

/** A page of catalogue lists shown as tabs. tabs: [{ key: resource, label }] */
export default function CatalogTabsPage({ title, description, tabs }) {
  const [tab, setTab] = useState(tabs[0].key)
  const config = CATALOG_CONFIG[tab]
  return (
    <>
      <PageHeader title={title} description={description} />
      {tabs.length > 1 ? <Tabs value={tab} onChange={setTab} tabs={tabs} /> : null}
      <ResourceManager key={tab} resource={tab} {...config} />
    </>
  )
}

export const CatalogPage = () => (
  <CatalogTabsPage
    title="Catalogue"
    description="Everything people can book or buy in the User app. Switch an item off to hide it without deleting it."
    tabs={[
      { key: 'doctors', label: 'Doctors' },
      { key: 'specialties', label: 'Specialties' },
      { key: 'medicines', label: 'Medicines' },
      { key: 'medicine-categories', label: 'Medicine categories' },
      { key: 'lab-tests', label: 'Lab tests & packages' },
      { key: 'lab-slots', label: 'Collection slots' },
      { key: 'nursing-services', label: 'Nursing services' },
      { key: 'ambulance-types', label: 'Ambulance types' },
    ]}
  />
)

export const HospitalsPage = () => (
  <CatalogTabsPage
    title="Hospitals & blood banks"
    description="Hospitals for ambulance destinations and the website’s Ayushman finder, and blood banks with their stock."
    tabs={[
      { key: 'hospitals', label: 'Hospitals' },
      { key: 'blood-banks', label: 'Blood banks' },
    ]}
  />
)

export const MembershipPage = () => (
  <CatalogTabsPage
    title="Membership"
    description="Plans and benefits shown on the website and in the User app. Members and renewals arrive with payments (Phase 6)."
    tabs={[
      { key: 'membership-plans', label: 'Plans' },
      { key: 'membership-benefits', label: 'Benefits' },
    ]}
  />
)
